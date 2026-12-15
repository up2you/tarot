-- ============================================================================
-- Aetheris Tarot - 收費方案 V2 商業優化升級腳本（精簡 4 方案 + 原子扣點防護）
-- 執行方式：登入 Supabase Dashboard → SQL Editor → 貼上全文執行
-- 特色：完全冪等，不影響任何歷史訂單與既有會員權益
-- ============================================================================

-- 1. 停用造成定價倒掛的中／大點數包（保留資料列以維持歷史訂單相容）
UPDATE public.pricing_plans
SET is_active = false, is_popular = false
WHERE plan_type IN ('credits_10', 'credits_20');

-- 2. 更新／建立 4 大主力方案（零定價倒掛、單一「最受歡迎」焦點壓在年費 VIP）
INSERT INTO public.pricing_plans (
    plan_type, name_zh, name_en, price, original_price, currency,
    credits_amount, subscription_months, is_active, is_popular, sort_order
) VALUES
    ('credits_5', '5 次 AI 解讀點數', '5 AI Deep Reading Credits', 79, NULL, 'TWD', 5, NULL, true, false, 1),
    ('monthly',   '月費 VIP 會員',   'Monthly VIP',               199, NULL, 'TWD', NULL, 1, true, false, 2),
    ('yearly',    '年費 VIP 會員',   'Yearly VIP',                1190, 2388, 'TWD', NULL, 12, true, true, 3),
    ('lifetime',  '終身 VIP 典藏版', 'Lifetime VIP Edition',      2990, NULL, 'TWD', NULL, 9999, true, false, 4)
ON CONFLICT (plan_type) DO UPDATE SET
    name_zh = EXCLUDED.name_zh,
    name_en = EXCLUDED.name_en,
    price = EXCLUDED.price,
    original_price = EXCLUDED.original_price,
    credits_amount = EXCLUDED.credits_amount,
    subscription_months = EXCLUDED.subscription_months,
    is_active = EXCLUDED.is_active,
    is_popular = EXCLUDED.is_popular,
    sort_order = EXCLUDED.sort_order;

-- 3. 確保 use_credits RPC 具原子性與本人身分驗證（防止併發負數與跨帳號操作）
CREATE OR REPLACE FUNCTION public.use_credits(
    p_user_id UUID,
    p_credits INTEGER DEFAULT 1,
    p_usage_type VARCHAR DEFAULT 'reading'
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_updated INTEGER;
BEGIN
    IF p_credits IS NULL OR p_credits <= 0 THEN
        RETURN FALSE;
    END IF;

    -- 若由前端登入用戶呼叫，僅允許扣除本人點數
    IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
        RAISE EXCEPTION 'Unauthorized credit usage';
    END IF;

    UPDATE public.user_profiles
    SET
        credits_balance = credits_balance - p_credits,
        total_readings = COALESCE(total_readings, 0) + 1,
        total_readings_count = COALESCE(total_readings_count, 0) + 1,
        updated_at = NOW()
    WHERE (user_id = p_user_id OR id = p_user_id)
      AND COALESCE(credits_balance, 0) >= p_credits;

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.use_credits(UUID, INTEGER, VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.use_credits(UUID, INTEGER, VARCHAR) TO authenticated, service_role;

-- 4. 驗證目前上架中的 4 個方案
SELECT plan_type, name_zh, price, original_price, credits_amount, subscription_months, is_popular, is_active
FROM public.pricing_plans
ORDER BY sort_order ASC;
