-- ============================================================================
-- Aetheris Tarot - 後台營運 P0 升級腳本
-- 涵蓋：
--   1. payment_records 擴充退款與核單欄位（refund_amount / refund_reason / refunded_at 等）
--   2. user_profiles 擴充客服備註欄位（admin_note）與新舊 VIP 欄位一次性對齊
--   3. 建立 admin_audit_logs（管理員帳務／權限操作稽核日誌）
--   4. 補齊管理員對 payment_records / readings / user_card_styles 等表的 RLS 權限
--   5. 建立 5 個受 is_admin_user() 保護的原子操作 RPC：
--      - admin_set_user_vip（新舊 VIP 欄位同步更新）
--      - admin_adjust_user_credits（安全增減點數）
--      - admin_grant_card_style（手動贈送／回收牌面風格）
--      - admin_approve_pending_payment（人工核單補發 VIP／點數／牌面）
--      - admin_refund_payment（辦理全額／部分退款並自動回收權益）
--
-- 執行方式：登入 Supabase Dashboard → SQL Editor → 貼上全文執行（具冪等性）
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. 擴充資料表欄位
-- ----------------------------------------------------------------------------
ALTER TABLE public.payment_records ADD COLUMN IF NOT EXISTS refund_amount NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE public.payment_records ADD COLUMN IF NOT EXISTS refund_reason TEXT;
ALTER TABLE public.payment_records ADD COLUMN IF NOT EXISTS refund_transaction_id TEXT;
ALTER TABLE public.payment_records ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;
ALTER TABLE public.payment_records ADD COLUMN IF NOT EXISTS refunded_by TEXT;
ALTER TABLE public.payment_records ADD COLUMN IF NOT EXISTS admin_note TEXT;
ALTER TABLE public.payment_records ADD COLUMN IF NOT EXISTS item_ref_id TEXT;

-- 全球雙商店多幣別與內購欄位（Google Play / Apple App Store / RevenueCat）
ALTER TABLE public.payment_records ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'TWD';
ALTER TABLE public.payment_records ADD COLUMN IF NOT EXISTS amount_usd NUMERIC(10, 2);
ALTER TABLE public.payment_records ADD COLUMN IF NOT EXISTS store_product_id TEXT;
ALTER TABLE public.payment_records ADD COLUMN IF NOT EXISTS store_environment TEXT DEFAULT 'PRODUCTION';

-- 確保舊資料有預設幣別，並為 provider_transaction_id 建索引供 Webhook 冪等查詢
UPDATE public.payment_records SET currency = 'TWD' WHERE currency IS NULL;
CREATE INDEX IF NOT EXISTS idx_payment_records_provider_tx ON public.payment_records (provider_transaction_id);
CREATE INDEX IF NOT EXISTS idx_payment_records_currency ON public.payment_records (currency);
CREATE INDEX IF NOT EXISTS idx_payment_records_provider ON public.payment_records (payment_provider);

ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS admin_note TEXT;

-- 確保 is_admin_user() 進行不分大小寫比對
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_email TEXT;
  admins TEXT[];
BEGIN
  caller_email := LOWER(TRIM(COALESCE(auth.jwt() ->> 'email', '')));
  IF caller_email = '' THEN
    RETURN FALSE;
  END IF;

  SELECT admin_emails INTO admins
  FROM public.app_settings
  WHERE id = 'global'
  LIMIT 1;

  IF admins IS NULL OR array_length(admins, 1) IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM unnest(admins) AS a
    WHERE LOWER(TRIM(a)) = caller_email
  );
END;
$$;

-- 一次性對齊既有資料的新舊 VIP 欄位（避免資料不一致）
UPDATE public.user_profiles
SET
  is_vip = (
    subscription_type IN ('monthly', 'yearly', 'lifetime')
    AND (subscription_expires_at IS NULL OR subscription_expires_at > NOW())
  ),
  vip_expires_at = subscription_expires_at
WHERE subscription_type IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. 建立管理員操作稽核日誌表 (admin_audit_logs)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,           -- e.g. set_vip, adjust_credits, approve_payment, refund_payment, grant_style, toggle_active
  target_user_id UUID,
  target_ref_id TEXT,             -- payment_id / style_id 等
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target_user ON public.admin_audit_logs (target_user_id);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_audit_logs_admin_select" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_admin_select"
  ON public.admin_audit_logs FOR SELECT
  USING (public.is_admin_user());

DROP POLICY IF EXISTS "admin_audit_logs_admin_insert" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_admin_insert"
  ON public.admin_audit_logs FOR INSERT
  WITH CHECK (public.is_admin_user());

-- ----------------------------------------------------------------------------
-- 3. 補齊管理員對各營運表的 RLS Policy（讓登入後的管理員在後台讀得到真實資料）
-- ----------------------------------------------------------------------------
-- payment_records
DROP POLICY IF EXISTS "payment_records_admin_all" ON public.payment_records;
CREATE POLICY "payment_records_admin_all"
  ON public.payment_records FOR ALL
  USING (public.is_admin_user() OR auth.uid() = user_id)
  WITH CHECK (public.is_admin_user());

-- readings
DROP POLICY IF EXISTS "readings_admin_select" ON public.readings;
CREATE POLICY "readings_admin_select"
  ON public.readings FOR SELECT
  USING (public.is_admin_user() OR auth.uid() = user_id);

-- user_card_styles
DROP POLICY IF EXISTS "user_card_styles_admin_all" ON public.user_card_styles;
CREATE POLICY "user_card_styles_admin_all"
  ON public.user_card_styles FOR ALL
  USING (public.is_admin_user() OR auth.uid() = user_id)
  WITH CHECK (public.is_admin_user());

-- style_purchases
DROP POLICY IF EXISTS "style_purchases_admin_all" ON public.style_purchases;
CREATE POLICY "style_purchases_admin_all"
  ON public.style_purchases FOR ALL
  USING (public.is_admin_user() OR auth.uid() = user_id)
  WITH CHECK (public.is_admin_user());

-- email_logs
DROP POLICY IF EXISTS "email_logs_admin_all" ON public.email_logs;
CREATE POLICY "email_logs_admin_all"
  ON public.email_logs FOR ALL
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

-- ----------------------------------------------------------------------------
-- 4. RPC：管理員設定用戶 VIP（同步更新新舊兩套欄位＋寫入稽核日誌）
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_user_vip(
  p_user_id UUID,
  p_subscription_type TEXT,          -- 'free' | 'credits' | 'monthly' | 'yearly' | 'lifetime'
  p_expires_at TIMESTAMPTZ DEFAULT NULL,
  p_reason TEXT DEFAULT ''
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT := COALESCE(auth.jwt() ->> 'email', 'system');
  v_is_vip BOOLEAN;
BEGIN
  IF NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'Forbidden: admin only';
  END IF;

  IF p_subscription_type NOT IN ('free', 'credits', 'monthly', 'yearly', 'lifetime') THEN
    RAISE EXCEPTION 'Invalid subscription_type: %', p_subscription_type;
  END IF;

  v_is_vip := p_subscription_type IN ('monthly', 'yearly', 'lifetime');

  UPDATE public.user_profiles
  SET
    subscription_type = p_subscription_type,
    subscription_expires_at = CASE WHEN p_subscription_type IN ('monthly', 'yearly') THEN p_expires_at ELSE NULL END,
    is_vip = v_is_vip,
    vip_expires_at = CASE WHEN p_subscription_type IN ('monthly', 'yearly') THEN p_expires_at ELSE NULL END,
    updated_at = NOW()
  WHERE id = p_user_id OR user_id = p_user_id;

  INSERT INTO public.admin_audit_logs (admin_email, action, target_user_id, details)
  VALUES (
    v_admin,
    'set_vip',
    p_user_id,
    jsonb_build_object(
      'subscription_type', p_subscription_type,
      'expires_at', p_expires_at,
      'reason', p_reason
    )
  );

  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_set_user_vip(UUID, TEXT, TIMESTAMPTZ, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. RPC：管理員手動調整用戶點數（客訴補償／測試／扣回）
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_adjust_user_credits(
  p_user_id UUID,
  p_delta INTEGER,
  p_reason TEXT DEFAULT ''
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT := COALESCE(auth.jwt() ->> 'email', 'system');
  v_new_balance INTEGER;
BEGIN
  IF NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'Forbidden: admin only';
  END IF;

  UPDATE public.user_profiles
  SET
    credits_balance = GREATEST(0, COALESCE(credits_balance, 0) + p_delta),
    updated_at = NOW()
  WHERE id = p_user_id OR user_id = p_user_id
  RETURNING credits_balance INTO v_new_balance;

  INSERT INTO public.admin_audit_logs (admin_email, action, target_user_id, details)
  VALUES (
    v_admin,
    'adjust_credits',
    p_user_id,
    jsonb_build_object('delta', p_delta, 'new_balance', v_new_balance, 'reason', p_reason)
  );

  RETURN COALESCE(v_new_balance, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_adjust_user_credits(UUID, INTEGER, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. RPC：管理員手動贈送／回收牌面風格
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_grant_card_style(
  p_user_id UUID,
  p_style_id UUID,
  p_grant BOOLEAN,
  p_reason TEXT DEFAULT ''
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT := COALESCE(auth.jwt() ->> 'email', 'system');
BEGIN
  IF NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'Forbidden: admin only';
  END IF;

  IF p_grant THEN
    INSERT INTO public.user_card_styles (user_id, style_id, purchased_at)
    VALUES (p_user_id, p_style_id, NOW())
    ON CONFLICT (user_id, style_id) DO NOTHING;
  ELSE
    DELETE FROM public.user_card_styles
    WHERE user_id = p_user_id AND style_id = p_style_id;
  END IF;

  INSERT INTO public.admin_audit_logs (admin_email, action, target_user_id, target_ref_id, details)
  VALUES (
    v_admin,
    CASE WHEN p_grant THEN 'grant_style' ELSE 'revoke_style' END,
    p_user_id,
    p_style_id::TEXT,
    jsonb_build_object('reason', p_reason)
  );

  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_grant_card_style(UUID, UUID, BOOLEAN, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. RPC：人工核單補發（處理掉單卡在 pending 的訂單）
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_approve_pending_payment(
  p_payment_id UUID,
  p_note TEXT DEFAULT ''
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT := COALESCE(auth.jwt() ->> 'email', 'system');
  v_pay RECORD;
  v_sub_type TEXT;
  v_expires TIMESTAMPTZ;
BEGIN
  IF NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'Forbidden: admin only';
  END IF;

  SELECT * INTO v_pay
  FROM public.payment_records
  WHERE id = p_payment_id AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found or not pending';
  END IF;

  UPDATE public.payment_records
  SET
    status = 'completed',
    completed_at = NOW(),
    admin_note = COALESCE(NULLIF(p_note, ''), admin_note)
  WHERE id = p_payment_id;

  -- 發放對應權益
  IF COALESCE(v_pay.credits_purchased, 0) > 0 THEN
    UPDATE public.user_profiles
    SET
      credits_balance = COALESCE(credits_balance, 0) + v_pay.credits_purchased,
      updated_at = NOW()
    WHERE id = v_pay.user_id OR user_id = v_pay.user_id;
  ELSIF COALESCE(v_pay.subscription_months, 0) > 0 THEN
    IF v_pay.subscription_months >= 9999 THEN
      v_sub_type := 'lifetime';
      v_expires := NULL;
    ELSIF v_pay.subscription_months >= 12 THEN
      v_sub_type := 'yearly';
      v_expires := NOW() + make_interval(months => v_pay.subscription_months);
    ELSE
      v_sub_type := 'monthly';
      v_expires := NOW() + make_interval(months => v_pay.subscription_months);
    END IF;

    UPDATE public.user_profiles
    SET
      subscription_type = v_sub_type,
      subscription_expires_at = v_expires,
      is_vip = TRUE,
      vip_expires_at = v_expires,
      updated_at = NOW()
    WHERE id = v_pay.user_id OR user_id = v_pay.user_id;
  ELSIF v_pay.payment_type = 'card_style' AND v_pay.item_ref_id IS NOT NULL THEN
    INSERT INTO public.user_card_styles (user_id, style_id, purchased_at)
    VALUES (v_pay.user_id, v_pay.item_ref_id::UUID, NOW())
    ON CONFLICT (user_id, style_id) DO NOTHING;
  END IF;

  INSERT INTO public.admin_audit_logs (admin_email, action, target_user_id, target_ref_id, details)
  VALUES (
    v_admin,
    'approve_payment',
    v_pay.user_id,
    p_payment_id::TEXT,
    jsonb_build_object('amount', v_pay.amount, 'payment_type', v_pay.payment_type, 'note', p_note)
  );

  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_approve_pending_payment(UUID, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 8. RPC：辦理退款並自動回收對應權益（VIP／點數／牌面風格）
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_refund_payment(
  p_payment_id UUID,
  p_refund_amount NUMERIC,
  p_reason TEXT,
  p_refund_tx_id TEXT DEFAULT NULL,
  p_revoke_entitlement BOOLEAN DEFAULT TRUE
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT := COALESCE(auth.jwt() ->> 'email', 'system');
  v_pay RECORD;
  v_new_status TEXT;
BEGIN
  IF NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'Forbidden: admin only';
  END IF;

  SELECT * INTO v_pay
  FROM public.payment_records
  WHERE id = p_payment_id AND status IN ('completed', 'partially_refunded')
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not eligible for refund';
  END IF;

  IF p_refund_amount IS NULL OR p_refund_amount <= 0 OR p_refund_amount > v_pay.amount THEN
    RAISE EXCEPTION 'Invalid refund amount';
  END IF;

  v_new_status := CASE
    WHEN p_refund_amount >= v_pay.amount THEN 'refunded'
    ELSE 'partially_refunded'
  END;

  UPDATE public.payment_records
  SET
    status = v_new_status,
    refund_amount = p_refund_amount,
    refund_reason = p_reason,
    refund_transaction_id = NULLIF(TRIM(COALESCE(p_refund_tx_id, '')), ''),
    refunded_at = NOW(),
    refunded_by = v_admin
  WHERE id = p_payment_id;

  -- 自動回收權益
  IF p_revoke_entitlement THEN
    IF COALESCE(v_pay.credits_purchased, 0) > 0 THEN
      UPDATE public.user_profiles
      SET
        credits_balance = GREATEST(0, COALESCE(credits_balance, 0) - v_pay.credits_purchased),
        updated_at = NOW()
      WHERE id = v_pay.user_id OR user_id = v_pay.user_id;
    ELSIF COALESCE(v_pay.subscription_months, 0) > 0 THEN
      UPDATE public.user_profiles
      SET
        subscription_type = 'free',
        subscription_expires_at = NULL,
        is_vip = FALSE,
        vip_expires_at = NULL,
        updated_at = NOW()
      WHERE id = v_pay.user_id OR user_id = v_pay.user_id;
    ELSIF v_pay.payment_type = 'card_style' AND v_pay.item_ref_id IS NOT NULL THEN
      DELETE FROM public.user_card_styles
      WHERE user_id = v_pay.user_id AND style_id = v_pay.item_ref_id::UUID;
    END IF;
  END IF;

  INSERT INTO public.admin_audit_logs (admin_email, action, target_user_id, target_ref_id, details)
  VALUES (
    v_admin,
    'refund_payment',
    v_pay.user_id,
    p_payment_id::TEXT,
    jsonb_build_object(
      'original_amount', v_pay.amount,
      'refund_amount', p_refund_amount,
      'new_status', v_new_status,
      'reason', p_reason,
      'refund_tx_id', p_refund_tx_id,
      'revoked_entitlement', p_revoke_entitlement
    )
  );

  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_refund_payment(UUID, NUMERIC, TEXT, TEXT, BOOLEAN) TO authenticated;
