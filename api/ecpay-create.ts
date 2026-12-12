/**
 * Vercel Serverless Function - 建立綠界付款訂單
 * POST /api/ecpay-create
 *
 * 支援兩類商品：
 * 1. 訂閱／點數方案：{ planType: 'credits_5' | 'credits_10' | 'credits_20' | 'monthly' | 'yearly' | 'lifetime' }
 * 2. 付費牌面風格：{ itemType: 'card_style', styleId: '<uuid>' }
 *
 * 安全設計：所有金額皆從 Supabase 資料庫讀取，嚴禁信任前端傳入金額。
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { Merchant, ALLPayment, getCurrentTaipeiTimeString } from 'node-ecpay-aio';

const getEcpayMode = (): 'Production' | 'Test' =>
  (process.env.ECPAY_ENV || 'stage') === 'production' ? 'Production' : 'Test';

const getSiteUrl = () => (process.env.VITE_SITE_URL || 'https://www.majorarcana.app').replace(/\/$/, '');

const getMerchantConfig = (clientBackPath: string) => ({
  MerchantID: process.env.ECPAY_MERCHANT_ID || '',
  HashKey: process.env.ECPAY_HASH_KEY || '',
  HashIV: process.env.ECPAY_HASH_IV || '',
  ReturnURL: `${getSiteUrl()}/api/ecpay-return`,
  ClientBackURL: `${getSiteUrl()}${clientBackPath}`,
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

interface PlanInfo {
  name: string;
  credits: number | null;
  months: number | null;
}

const PLAN_INFO: Record<string, PlanInfo> = {
  credits_5: { name: 'AI 解讀點數 x5', credits: 5, months: null },
  credits_10: { name: 'AI 解讀點數 x10', credits: 10, months: null },
  credits_20: { name: 'AI 解讀點數 x20', credits: 20, months: null },
  monthly: { name: '月費 VIP', credits: null, months: 1 },
  yearly: { name: '年費 VIP', credits: null, months: 12 },
  lifetime: { name: '終身 VIP', credits: null, months: 9999 },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  if (!isEcpayConfigured()) {
    return res.status(500).json({ error: 'ECPay not configured' });
  }

  try {
    const supabase = getAdminClient();
    if (!supabase) {
      return res.status(500).json({ error: 'Supabase not configured' });
    }

    // 1. 驗證用戶 JWT
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (!token) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY || '';
    const authResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'apikey': anonKey,
      },
    });
    if (!authResp.ok) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    const authUser = await authResp.json();
    const userId: string = authUser?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    const { itemType, styleId, planType } = req.body || {};

    let amount = 0;
    let tradeDesc = 'Aetheris Tarot';
    let itemName = 'Aetheris Tarot x1';
    let paymentType = '';
    let creditsPurchased: number | null = null;
    let subscriptionMonths: number | null = null;
    let customField2 = 'plan';
    let customField3 = '';
    let clientBackPath = '/pricing?payment=success';

    if (itemType === 'card_style') {
      // 2A. 付費牌面風格結帳（防免費解鎖與金額竄改）
      if (!styleId || typeof styleId !== 'string') {
        return res.status(400).json({ error: 'Missing styleId' });
      }

      const { data: dbStyle, error: styleErr } = await supabase
        .from('card_styles')
        .select('id, style_key, name_zh, name_en, price, is_free, is_active')
        .eq('id', styleId)
        .eq('is_active', true)
        .maybeSingle();

      if (styleErr || !dbStyle) {
        return res.status(404).json({ error: 'Card style not found or inactive' });
      }
      if (dbStyle.is_free || Number(dbStyle.price) <= 0) {
        return res.status(400).json({ error: 'This card style is free' });
      }

      // 避免重複購買已擁有風格
      const { data: existingOwned } = await supabase
        .from('user_card_styles')
        .select('id')
        .eq('user_id', userId)
        .eq('style_id', styleId)
        .maybeSingle();

      if (existingOwned) {
        return res.status(409).json({ error: 'Style already owned' });
      }

      amount = Math.round(Number(dbStyle.price));
      tradeDesc = `Aetheris Card Style - ${dbStyle.name_en || dbStyle.style_key}`;
      itemName = `塔羅牌面風格：${dbStyle.name_zh || dbStyle.style_key} x1`;
      paymentType = 'card_style';
      customField2 = 'card_style';
      customField3 = dbStyle.id;
      clientBackPath = '/card-styles?payment=success';
    } else {
      // 2B. 訂閱／點數方案結帳
      const plan = PLAN_INFO[planType];
      if (!plan) {
        return res.status(400).json({ error: 'Invalid plan type' });
      }

      const { data: dbPlan, error: planError } = await supabase
        .from('pricing_plans')
        .select('*')
        .eq('plan_type', planType)
        .eq('is_active', true)
        .maybeSingle();

      if (planError || !dbPlan) {
        return res.status(400).json({ error: 'Plan not found or inactive' });
      }

      amount = Math.round(Number(dbPlan.price));
      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid plan price' });
      }

      tradeDesc = 'Aetheris Tarot - ' + (dbPlan.name_en || plan.name);
      itemName = `${dbPlan.name_zh || plan.name} x1`;
      paymentType = planType.startsWith('credits') ? 'credits' : planType;
      creditsPurchased = plan.credits;
      subscriptionMonths = plan.months;
      customField2 = 'plan';
      customField3 = planType;
    }

    // 3. 建立付款記錄（pending）
    const { data: payment, error: payError } = await supabase
      .from('payment_records')
      .insert({
        user_id: userId,
        payment_type: paymentType,
        amount,
        credits_purchased: creditsPurchased,
        subscription_months: subscriptionMonths,
        status: 'pending',
        payment_provider: 'ecpay',
      })
      .select('id')
      .single();

    if (payError || !payment) {
      console.error('[ecpay-create] create payment record failed:', payError);
      return res.status(500).json({ error: 'Failed to create payment record' });
    }

    // 4. 產生綠界唯一交易編號與簽章參數
    const serial = getCurrentTaipeiTimeString({ format: 'Serial' });
    const random = Math.random().toString(36).slice(2, 8).toUpperCase();
    const tradeNo = `${serial}${random}`.slice(0, 20);

    const merchant = new Merchant(getEcpayMode(), getMerchantConfig(clientBackPath));
    const baseParams = {
      MerchantTradeNo: tradeNo,
      MerchantTradeDate: getCurrentTaipeiTimeString({ format: 'Datetime' }),
      TotalAmount: amount,
      TradeDesc: tradeDesc,
      ItemName: itemName,
      CustomField1: userId,
      CustomField2: customField2,
      CustomField3: customField3,
    };

    const paymentOrder = merchant.createPayment(ALLPayment, baseParams, {});
    const order = paymentOrder._prepareOrder();

    await supabase
      .from('payment_records')
      .update({ provider_transaction_id: tradeNo })
      .eq('id', payment.id);

    return res.status(200).json({
      url: paymentOrder.apiUrl,
      params: order,
    });
  } catch (err) {
    console.error('[ecpay-create] error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
