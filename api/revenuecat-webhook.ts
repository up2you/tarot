/**
 * Vercel Serverless Function - RevenueCat Webhook 接收端點
 * POST /api/revenuecat-webhook
 *
 * 用途：
 *   自動接收 Google Play 與 Apple App Store（透過 RevenueCat）的內購、續訂、過期與退款事件，
 *   並同步寫入 Supabase 的 payment_records、user_profiles、user_card_styles 與 admin_audit_logs。
 *
 * 環境變數：
 *   - REVENUECAT_WEBHOOK_AUTH_KEY（在 RevenueCat Dashboard → Integrations → Webhooks 設定的 Authorization Header）
 *   - VITE_SUPABASE_URL
 *   - SUPABASE_SERVICE_ROLE_KEY
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import crypto from 'crypto';

interface RevenueCatEvent {
  id?: string;
  type: string;
  app_user_id?: string;
  original_app_user_id?: string;
  aliases?: string[];
  product_id?: string;
  entitlement_ids?: string[] | null;
  store?: string;                // 'PLAY_STORE' | 'APP_STORE' | 'MAC_APP_STORE' | 'STRIPE' | 'PROMOTIONAL'
  environment?: string;          // 'PRODUCTION' | 'SANDBOX'
  currency?: string;             // 'USD' | 'TWD' | 'EUR' ...
  price?: number | null;         // RevenueCat 換算後的 USD 金額（退款時可能為負數）
  price_in_purchased_currency?: number | null;
  transaction_id?: string;
  original_transaction_id?: string;
  purchased_at_ms?: number;
  expiration_at_ms?: number | null;
  cancel_reason?: string;        // 'CUSTOMER_SUPPORT' 代表商店退款
  period_type?: string;          // 'TRIAL' | 'INTRO' | 'NORMAL'
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function timingSafeMatch(expected: string, actual: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function verifyAuthHeader(req: VercelRequest): boolean {
  const expected = (process.env.REVENUECAT_WEBHOOK_AUTH_KEY || '').trim();
  if (!expected) return false;
  const header = String(req.headers.authorization || '').trim();
  if (!header) return false;
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : header;
  return timingSafeMatch(expected, token) || timingSafeMatch(`Bearer ${expected}`, header);
}

function getAdminClient(): SupabaseClient | null {
  const url = process.env.VITE_SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey);
}

function resolveUserUuid(event: RevenueCatEvent): string | null {
  const candidates = [
    event.app_user_id,
    event.original_app_user_id,
    ...(event.aliases || []),
  ].filter(Boolean) as string[];

  for (const id of candidates) {
    if (UUID_REGEX.test(id)) return id;
  }
  return null;
}

function mapStoreProvider(store?: string): string {
  switch ((store || '').toUpperCase()) {
    case 'PLAY_STORE':
      return 'google_play';
    case 'APP_STORE':
    case 'MAC_APP_STORE':
      return 'apple_iap';
    case 'STRIPE':
      return 'stripe';
    default:
      return 'revenuecat';
  }
}

interface ParsedProduct {
  paymentType: 'monthly' | 'yearly' | 'lifetime' | 'credits' | 'card_style';
  creditsPurchased: number | null;
  subscriptionMonths: number | null;
  styleKey: string | null;
}

/**
 * 依據標準商店 Product ID 解析商品類型：
 *   - aetheris_vip_monthly   → VIP 月費
 *   - aetheris_vip_yearly    → VIP 年費
 *   - aetheris_vip_lifetime  → 終身 VIP
 *   - aetheris_credits_5 / 10 / 20 → 點數包
 *   - aetheris_style_<style_key>   → 付費牌面風格
 */
function parseProductId(productId: string): ParsedProduct {
  const pid = (productId || '').toLowerCase();

  const styleMatch = pid.match(/^aetheris_style_(.+)$/);
  if (styleMatch) {
    return { paymentType: 'card_style', creditsPurchased: null, subscriptionMonths: null, styleKey: styleMatch[1] };
  }

  const creditsMatch = pid.match(/credits[_-]?(\d+)/);
  if (creditsMatch) {
    return { paymentType: 'credits', creditsPurchased: parseInt(creditsMatch[1], 10), subscriptionMonths: null, styleKey: null };
  }

  if (pid.includes('lifetime')) {
    return { paymentType: 'lifetime', creditsPurchased: null, subscriptionMonths: 9999, styleKey: null };
  }
  if (pid.includes('year') || pid.includes('annual')) {
    return { paymentType: 'yearly', creditsPurchased: null, subscriptionMonths: 12, styleKey: null };
  }

  return { paymentType: 'monthly', creditsPurchased: null, subscriptionMonths: 1, styleKey: null };
}

async function resolveStyleId(supabase: SupabaseClient, styleKey: string): Promise<string | null> {
  const { data } = await supabase
    .from('card_styles')
    .select('id')
    .eq('style_key', styleKey)
    .maybeSingle();
  return data?.id || null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  if (!verifyAuthHeader(req)) {
    return res.status(401).json({ error: 'Unauthorized webhook request' });
  }

  const supabase = getAdminClient();
  if (!supabase) {
    return res.status(500).json({ error: 'Supabase admin client not configured' });
  }

  const event: RevenueCatEvent | undefined = req.body?.event;
  if (!event || !event.type) {
    return res.status(400).json({ error: 'Missing RevenueCat event payload' });
  }

  // RevenueCat 後台「Send Test Event」
  if (event.type === 'TEST') {
    return res.status(200).json({ ok: true, message: 'Test event received' });
  }

  const userId = resolveUserUuid(event);
  if (!userId) {
    console.warn('[revenuecat-webhook] Non-UUID app_user_id ignored:', event.app_user_id);
    return res.status(200).json({ ok: true, ignored: 'non_uuid_user' });
  }

  const product = parseProductId(event.product_id || '');
  const provider = mapStoreProvider(event.store);
  const currency = (event.currency || 'USD').toUpperCase();
  const amountNative = Math.abs(Number(event.price_in_purchased_currency ?? event.price ?? 0));
  const amountUsd = Math.abs(Number(event.price ?? 0));
  const txId = event.transaction_id || event.id || `rc_${Date.now()}`;
  const env = (event.environment || 'PRODUCTION').toUpperCase();

  try {
    // ------------------------------------------------------------------
    // 1. 購買 / 續訂 / 恢復 / 變更方案 → 記帳並發放權益
    // ------------------------------------------------------------------
    if (
      event.type === 'INITIAL_PURCHASE' ||
      event.type === 'RENEWAL' ||
      event.type === 'NON_RENEWING_PURCHASE' ||
      event.type === 'UNCANCELLATION' ||
      event.type === 'PRODUCT_CHANGE'
    ) {
      // 冪等檢查：相同 transaction_id 已處理則略過，避免重複發放點數
      const { data: existing } = await supabase
        .from('payment_records')
        .select('id, status')
        .eq('provider_transaction_id', txId)
        .maybeSingle();

      if (existing && existing.status === 'completed') {
        return res.status(200).json({ ok: true, duplicate: true });
      }

      const styleId = product.styleKey ? await resolveStyleId(supabase, product.styleKey) : null;

      // 寫入訂單紀錄（UNCANCELLATION 為取消自動續訂後反悔，不一定產生新扣款，僅更新到期日）
      let paymentId = existing?.id || null;
      if (event.type !== 'UNCANCELLATION' && !existing) {
        const { data: inserted, error: insertErr } = await supabase
          .from('payment_records')
          .insert({
            user_id: userId,
            payment_type: product.paymentType,
            amount: amountNative,
            currency,
            amount_usd: amountUsd,
            credits_purchased: product.creditsPurchased,
            subscription_months: product.subscriptionMonths,
            status: 'completed',
            payment_provider: provider,
            provider_transaction_id: txId,
            store_product_id: event.product_id || null,
            store_environment: env,
            item_ref_id: styleId,
            completed_at: new Date(event.purchased_at_ms || Date.now()).toISOString(),
          })
          .select('id')
          .single();

        if (insertErr) {
          console.error('[revenuecat-webhook] insert payment_records failed:', insertErr);
          return res.status(500).json({ error: 'Failed to insert payment record' });
        }
        paymentId = inserted?.id || null;
      }

      // 發放對應權益
      if (product.paymentType === 'card_style' && styleId) {
        await supabase
          .from('user_card_styles')
          .upsert({ user_id: userId, style_id: styleId, purchased_at: new Date().toISOString() });
      } else if (product.paymentType === 'credits' && product.creditsPurchased) {
        const { error: creditErr } = await supabase.rpc('purchase_credits', {
          p_user_id: userId,
          p_credits: product.creditsPurchased,
          p_payment_id: paymentId,
        });
        if (creditErr) {
          // 備援直接更新
          const { data: prof } = await supabase
            .from('user_profiles')
            .select('credits_balance')
            .or(`user_id.eq.${userId},id.eq.${userId}`)
            .maybeSingle();
          await supabase
            .from('user_profiles')
            .update({
              credits_balance: Number(prof?.credits_balance || 0) + product.creditsPurchased,
              updated_at: new Date().toISOString(),
            })
            .or(`user_id.eq.${userId},id.eq.${userId}`);
        }
      } else if (product.subscriptionMonths) {
        const expiresIso = product.paymentType === 'lifetime'
          ? null
          : event.expiration_at_ms
            ? new Date(event.expiration_at_ms).toISOString()
            : new Date(Date.now() + product.subscriptionMonths * 30 * 86400 * 1000).toISOString();

        await supabase
          .from('user_profiles')
          .update({
            subscription_type: product.paymentType,
            subscription_expires_at: expiresIso,
            is_vip: true,
            vip_expires_at: expiresIso,
            updated_at: new Date().toISOString(),
          })
          .or(`user_id.eq.${userId},id.eq.${userId}`);

        // 📊 正式環境首次開通／終身買斷 VIP 時寫入每日轉化統計（排除 SANDBOX 與自動續訂）
        if (
          env !== 'SANDBOX' &&
          (event.type === 'INITIAL_PURCHASE' || event.type === 'NON_RENEWING_PURCHASE')
        ) {
          try {
            const taipeiDate = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
            await supabase.rpc('increment_daily_vip_conversions', { target_date: taipeiDate });
          } catch (analyticsErr) {
            console.warn('[revenuecat-webhook] increment_daily_vip_conversions skipped:', analyticsErr);
          }
        }
      }

      return res.status(200).json({ ok: true, handled: event.type, paymentId });
    }

    // ------------------------------------------------------------------
    // 2. 商店退款（Google Play / Apple 客服核准退款）→ 標記退款並回收權益
    // ------------------------------------------------------------------
    const isStoreRefund =
      event.type === 'REFUND' ||
      (event.type === 'CANCELLATION' &&
        (event.cancel_reason === 'CUSTOMER_SUPPORT' || Number(event.price ?? 0) < 0));

    if (isStoreRefund) {
      const lookupTxIds = [event.transaction_id, event.original_transaction_id].filter(Boolean) as string[];
      let matchedOrder: any = null;

      if (lookupTxIds.length > 0) {
        const { data } = await supabase
          .from('payment_records')
          .select('*')
          .in('provider_transaction_id', lookupTxIds)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        matchedOrder = data;
      }

      if (matchedOrder) {
        await supabase
          .from('payment_records')
          .update({
            status: 'refunded',
            refund_amount: amountNative || Number(matchedOrder.amount || 0),
            refund_reason: `商店自動退款 (${provider} / ${event.cancel_reason || event.type})`,
            refunded_at: new Date().toISOString(),
            refunded_by: 'revenuecat-webhook',
          })
          .eq('id', matchedOrder.id);
      }

      // 自動回收對應權益
      if (product.paymentType === 'credits' && product.creditsPurchased) {
        const { data: prof } = await supabase
          .from('user_profiles')
          .select('credits_balance')
          .or(`user_id.eq.${userId},id.eq.${userId}`)
          .maybeSingle();
        const nextBalance = Math.max(0, Number(prof?.credits_balance || 0) - product.creditsPurchased);
        await supabase
          .from('user_profiles')
          .update({ credits_balance: nextBalance, updated_at: new Date().toISOString() })
          .or(`user_id.eq.${userId},id.eq.${userId}`);
      } else if (product.paymentType === 'card_style' && product.styleKey) {
        const styleId = await resolveStyleId(supabase, product.styleKey);
        if (styleId) {
          await supabase
            .from('user_card_styles')
            .delete()
            .eq('user_id', userId)
            .eq('style_id', styleId);
        }
      } else if (product.subscriptionMonths) {
        await supabase
          .from('user_profiles')
          .update({
            subscription_type: 'free',
            subscription_expires_at: null,
            is_vip: false,
            vip_expires_at: null,
            updated_at: new Date().toISOString(),
          })
          .or(`user_id.eq.${userId},id.eq.${userId}`);
      }

      await supabase.from('admin_audit_logs').insert({
        admin_email: 'revenuecat-webhook',
        action: 'store_refund_webhook',
        target_user_id: userId,
        target_ref_id: matchedOrder?.id || txId,
        details: {
          provider,
          product_id: event.product_id,
          currency,
          refund_amount: amountNative,
          cancel_reason: event.cancel_reason || event.type,
        },
      });

      return res.status(200).json({ ok: true, handled: 'store_refund' });
    }

    // ------------------------------------------------------------------
    // 3. 訂閱自然到期（EXPIRATION）→ 關閉 VIP（保留 lifetime）
    // ------------------------------------------------------------------
    if (event.type === 'EXPIRATION') {
      const { data: prof } = await supabase
        .from('user_profiles')
        .select('subscription_type')
        .or(`user_id.eq.${userId},id.eq.${userId}`)
        .maybeSingle();

      if (prof && prof.subscription_type !== 'lifetime') {
        await supabase
          .from('user_profiles')
          .update({
            subscription_type: 'free',
            subscription_expires_at: null,
            is_vip: false,
            vip_expires_at: null,
            updated_at: new Date().toISOString(),
          })
          .or(`user_id.eq.${userId},id.eq.${userId}`);
      }

      return res.status(200).json({ ok: true, handled: 'expiration' });
    }

    // 其他資訊型事件（例如 CANCELLATION 僅關閉自動續訂但當期仍有效、BILLING_ISSUE）
    return res.status(200).json({ ok: true, ignored: event.type });
  } catch (err) {
    console.error('[revenuecat-webhook] unexpected error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
