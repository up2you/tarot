/**
 * Vercel Serverless Function - 綠界付款結果回調
 * POST /api/ecpay-return
 *
 * 流程：
 * 1. 用 SDK 驗證 CheckMacValue 簽章（防偽造）
 * 2. 確認付款成功（RtnCode == 1）
 * 3. 依 provider_transaction_id 找到 pending 訂單並驗證金額
 * 4. 原子更新狀態 pending → completed（防重試併發重複發放）
 * 5. 依商品類型啟用 VIP / 加點數 / 解鎖牌面風格
 * 6. 回傳 "1|OK" 給綠界
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { isValidReceivedCheckMacValue } from 'node-ecpay-aio';

const getMerchantConfig = () => ({
  MerchantID: process.env.ECPAY_MERCHANT_ID || '',
  HashKey: process.env.ECPAY_HASH_KEY || '',
  HashIV: process.env.ECPAY_HASH_IV || '',
});

const isEcpayConfigured = () => Boolean(
  process.env.ECPAY_MERCHANT_ID && process.env.ECPAY_HASH_KEY && process.env.ECPAY_HASH_IV
);

const getAdminClient = () => {
  const url = process.env.VITE_SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey);
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).send('Method Not Allowed');
  }

  if (!isEcpayConfigured()) {
    return res.status(500).send('0|ECPay not configured');
  }

  try {
    const supabase = getAdminClient();
    if (!supabase) {
      return res.status(500).send('0|Supabase not configured');
    }

    const params = req.body || {};

    // 1. 驗證簽章
    const config = getMerchantConfig();
    if (!isValidReceivedCheckMacValue(params, config.HashKey, config.HashIV)) {
      console.error('[ecpay-return] CheckMacValue verification failed');
      return res.status(400).send('0|CheckMacValue error');
    }

    // 2. 檢查付款結果
    const rtnCode = params['RtnCode'];
    const tradeNo = params['MerchantTradeNo'] || '';
    const amount = params['TradeAmt'] ? parseInt(params['TradeAmt'], 10) : null;
    const itemCategory = params['CustomField2'] || '';
    const styleId = params['CustomField3'] || '';

    if (rtnCode !== '1' && rtnCode !== 1) {
      console.log('[ecpay-return] payment not success, RtnCode:', rtnCode);
      return res.status(200).send(`0|${rtnCode}`);
    }

    if (!tradeNo) {
      return res.status(400).send('0|Missing MerchantTradeNo');
    }

    // 3. 找對應付款記錄
    const { data: payment, error: fetchError } = await supabase
      .from('payment_records')
      .select('*')
      .eq('provider_transaction_id', tradeNo)
      .maybeSingle();

    if (fetchError || !payment) {
      console.error('[ecpay-return] payment record not found for tradeNo:', tradeNo, fetchError);
      return res.status(200).send('0|Payment record not found');
    }

    // 若已處理過，直接回傳 1|OK（冪等）
    if (payment.status === 'completed') {
      return res.status(200).send('1|OK');
    }

    // 4. 金額核對（防竄改）
    if (amount !== null && amount !== Math.round(Number(payment.amount))) {
      console.error('[ecpay-return] amount mismatch:', amount, payment.amount);
      return res.status(200).send('0|Amount mismatch');
    }

    // 5. 原子狀態鎖定 pending → completed（防止綠界同時重複回調造成雙重入帳）
    const { data: locked, error: updateError } = await supabase
      .from('payment_records')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', payment.id)
      .eq('status', 'pending')
      .select('id')
      .maybeSingle();

    if (updateError) {
      console.error('[ecpay-return] update payment failed:', updateError);
      return res.status(500).send('0|Update failed');
    }
    if (!locked) {
      return res.status(200).send('1|OK');
    }

    // 6. 依商品類型發放權限
    if (payment.payment_type === 'card_style' || itemCategory === 'card_style') {
      if (!styleId) {
        console.error('[ecpay-return] missing styleId for card_style payment:', payment.id);
        return res.status(200).send('0|Missing styleId');
      }
      const { error: styleErr } = await supabase.rpc('purchase_card_style', {
        p_user_id: payment.user_id,
        p_style_id: styleId,
        p_amount: payment.amount,
        p_transaction_id: tradeNo,
      });
      if (styleErr) {
        console.error('[ecpay-return] purchase_card_style failed:', styleErr);
        return res.status(200).send('0|Style unlock failed');
      }
    } else if (payment.credits_purchased) {
      const { error: creditError } = await supabase.rpc('purchase_credits', {
        p_user_id: payment.user_id,
        p_credits: payment.credits_purchased,
        p_payment_id: payment.id,
      });
      if (creditError) {
        console.error('[ecpay-return] purchase_credits failed:', creditError);
        return res.status(200).send('0|Credit grant failed');
      }
    } else if (payment.subscription_months) {
      const subType = payment.subscription_months >= 9999 ? 'lifetime'
        : payment.subscription_months >= 12 ? 'yearly' : 'monthly';
      const { error: subError } = await supabase.rpc('activate_subscription', {
        p_user_id: payment.user_id,
        p_subscription_type: subType,
        p_months: payment.subscription_months,
      });
      if (subError) {
        console.error('[ecpay-return] activate_subscription failed:', subError);
        return res.status(200).send('0|Subscription activation failed');
      }
      // 📊 寫入每日 VIP 轉化統計（台北時區，失敗不影響金流回調）
      try {
        const taipeiDate = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
        await supabase.rpc('increment_daily_vip_conversions', { target_date: taipeiDate });
      } catch (analyticsErr) {
        console.warn('[ecpay-return] increment_daily_vip_conversions skipped:', analyticsErr);
      }
    }

    return res.status(200).send('1|OK');
  } catch (err) {
    console.error('[ecpay-return] error:', err);
    return res.status(500).send('0|Internal error');
  }
}
