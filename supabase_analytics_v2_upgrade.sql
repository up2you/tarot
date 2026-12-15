-- ============================================
-- Aetheris Tarot 流量分析 V2 升級腳本
-- 用途：
--   1. 修復 reading_logs.user_id 錯誤外鍵（原本誤指向 user_profiles.id，導致傳入 Auth UUID 寫入失敗）
--   2. 收緊 reading_logs RLS（僅管理員可讀，避免一般會員跨帳號查閱占卜紀錄）
--   3. 新增原子化 record_reading_analytics RPC 與安全的訪客／轉化計數 RPC
--   4. 建立 user_profiles 新增觸發器，自動記錄每日真實新註冊人數（UTC+8 台北時區）
--   5. 清除舊版範例假資料，並以真實 user_profiles / payment_records 回補歷史數據
-- ============================================

-- 1. 確保資料表存在
CREATE TABLE IF NOT EXISTS public.daily_analytics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    date DATE NOT NULL UNIQUE,
    visitors INTEGER DEFAULT 0,
    readings INTEGER DEFAULT 0,
    new_users INTEGER DEFAULT 0,
    vip_conversions INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reading_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    spread_type VARCHAR(50),
    question_category VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_daily_analytics_date ON public.daily_analytics(date DESC);
CREATE INDEX IF NOT EXISTS idx_reading_logs_created_at ON public.reading_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reading_logs_spread_type ON public.reading_logs(spread_type);
CREATE INDEX IF NOT EXISTS idx_reading_logs_user_id ON public.reading_logs(user_id);

-- 確保 daily_analytics 開啟 RLS（管理員可讀寫，一般訪客透過 SECURITY DEFINER RPC 安全寫入）
ALTER TABLE public.daily_analytics ENABLE ROW LEVEL SECURITY;

-- 確保 payment_records 具備 store_environment 欄位（相容尚未執行雙商店 P0 腳本的環境）
ALTER TABLE public.payment_records
    ADD COLUMN IF NOT EXISTS store_environment VARCHAR(32) DEFAULT 'PRODUCTION';

-- 2. 修復 reading_logs.user_id 錯誤外鍵（移除誤指向 user_profiles(id) 的 constraint）
ALTER TABLE public.reading_logs
    DROP CONSTRAINT IF EXISTS reading_logs_user_id_fkey;

-- 3. 收緊 reading_logs RLS（僅管理員可查詢全站紀錄；登入用戶僅能寫入自己的紀錄）
ALTER TABLE public.reading_logs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'reading_logs'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.reading_logs', pol.policyname);
    END LOOP;
END $$;

CREATE POLICY "reading_logs_admin_select"
    ON public.reading_logs
    FOR SELECT
    USING (public.is_admin_user());

CREATE POLICY "reading_logs_authenticated_insert"
    ON public.reading_logs
    FOR INSERT
    WITH CHECK (
        auth.uid() IS NOT NULL
        AND (user_id IS NULL OR user_id = auth.uid())
    );

-- 4. 升級每日訪客累加 RPC（允許匿名與登入訪客呼叫，但限制日期僅限台北當日 ±1 日防竄改歷史）
CREATE OR REPLACE FUNCTION public.increment_daily_visitors(target_date DATE DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Taipei')::DATE;
    v_date  DATE := COALESCE(target_date, v_today);
BEGIN
    IF v_date < (v_today - INTERVAL '1 day')::DATE OR v_date > (v_today + INTERVAL '1 day')::DATE THEN
        v_date := v_today;
    END IF;

    INSERT INTO public.daily_analytics (date, visitors, created_at, updated_at)
    VALUES (v_date, 1, NOW(), NOW())
    ON CONFLICT (date)
    DO UPDATE SET
        visitors = public.daily_analytics.visitors + 1,
        updated_at = NOW();
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_daily_visitors(DATE) TO anon, authenticated, service_role;

-- 5. 升級每日占卜累加 RPC（保留向下相容）
CREATE OR REPLACE FUNCTION public.increment_daily_readings(target_date DATE DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Taipei')::DATE;
    v_date  DATE := COALESCE(target_date, v_today);
BEGIN
    IF auth.uid() IS NULL AND current_setting('role', true) <> 'service_role' THEN
        RETURN;
    END IF;

    IF v_date < (v_today - INTERVAL '1 day')::DATE OR v_date > (v_today + INTERVAL '1 day')::DATE THEN
        v_date := v_today;
    END IF;

    INSERT INTO public.daily_analytics (date, readings, created_at, updated_at)
    VALUES (v_date, 1, NOW(), NOW())
    ON CONFLICT (date)
    DO UPDATE SET
        readings = public.daily_analytics.readings + 1,
        updated_at = NOW();
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_daily_readings(DATE) TO authenticated, service_role;

-- 6. 新增原子化占卜分析記錄 RPC（單次呼叫同時寫入 reading_logs + daily_analytics.readings）
CREATE OR REPLACE FUNCTION public.record_reading_analytics(
    p_spread_type TEXT,
    p_question_category TEXT DEFAULT NULL,
    p_target_date DATE DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid   UUID := auth.uid();
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Taipei')::DATE;
    v_date  DATE := COALESCE(p_target_date, v_today);
    v_spread TEXT := LEFT(COALESCE(NULLIF(TRIM(p_spread_type), ''), 'three_card'), 50);
    v_cat    TEXT := LEFT(COALESCE(NULLIF(TRIM(p_question_category), ''), 'general'), 50);
BEGIN
    IF v_uid IS NULL THEN
        RETURN;
    END IF;

    IF v_date < (v_today - INTERVAL '1 day')::DATE OR v_date > (v_today + INTERVAL '1 day')::DATE THEN
        v_date := v_today;
    END IF;

    INSERT INTO public.reading_logs (user_id, spread_type, question_category, created_at)
    VALUES (v_uid, v_spread, v_cat, NOW());

    INSERT INTO public.daily_analytics (date, readings, created_at, updated_at)
    VALUES (v_date, 1, NOW(), NOW())
    ON CONFLICT (date)
    DO UPDATE SET
        readings = public.daily_analytics.readings + 1,
        updated_at = NOW();
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_reading_analytics(TEXT, TEXT, DATE) TO authenticated;

-- 7. 每日新註冊與 VIP 轉化累加 RPC（由資料庫 Trigger 與後端 Webhook 呼叫）
CREATE OR REPLACE FUNCTION public.increment_daily_new_users(target_date DATE DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_date DATE := COALESCE(target_date, (NOW() AT TIME ZONE 'Asia/Taipei')::DATE);
BEGIN
    INSERT INTO public.daily_analytics (date, new_users, created_at, updated_at)
    VALUES (v_date, 1, NOW(), NOW())
    ON CONFLICT (date)
    DO UPDATE SET
        new_users = public.daily_analytics.new_users + 1,
        updated_at = NOW();
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_daily_vip_conversions(target_date DATE DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_date DATE := COALESCE(target_date, (NOW() AT TIME ZONE 'Asia/Taipei')::DATE);
BEGIN
    INSERT INTO public.daily_analytics (date, vip_conversions, created_at, updated_at)
    VALUES (v_date, 1, NOW(), NOW())
    ON CONFLICT (date)
    DO UPDATE SET
        vip_conversions = public.daily_analytics.vip_conversions + 1,
        updated_at = NOW();
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_daily_new_users(DATE) TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_daily_vip_conversions(DATE) TO service_role;

-- 8. 建立 user_profiles 新增觸發器：每有新用戶註冊自動累加 daily_analytics.new_users
CREATE OR REPLACE FUNCTION public.trg_log_daily_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public.increment_daily_new_users(
        (COALESCE(NEW.created_at, NOW()) AT TIME ZONE 'Asia/Taipei')::DATE
    );
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_profiles_daily_analytics ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_daily_analytics
    AFTER INSERT ON public.user_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.trg_log_daily_new_user();

-- 9. 清除舊版 migration 塞入的範例假資料（僅刪除精確符合假資料特徵的紀錄，不影響真實數據）
DELETE FROM public.reading_logs
WHERE user_id IS NULL
  AND spread_type IN ('single', 'three-card', 'celtic-cross', 'love', 'career');

DELETE FROM public.daily_analytics
WHERE (visitors = 65  AND readings = 23 AND new_users = 5  AND vip_conversions = 1)
   OR (visitors = 78  AND readings = 31 AND new_users = 8  AND vip_conversions = 2)
   OR (visitors = 92  AND readings = 42 AND new_users = 6  AND vip_conversions = 1)
   OR (visitors = 88  AND readings = 38 AND new_users = 7  AND vip_conversions = 0)
   OR (visitors = 110 AND readings = 45 AND new_users = 9  AND vip_conversions = 2)
   OR (visitors = 128 AND readings = 52 AND new_users = 11 AND vip_conversions = 3)
   OR (visitors = 45  AND readings = 18 AND new_users = 4  AND vip_conversions = 1);

-- 10. 以現有真實 user_profiles 與 payment_records 回補歷史每日新註冊與 VIP 轉化
INSERT INTO public.daily_analytics (date, new_users, created_at, updated_at)
SELECT
    (created_at AT TIME ZONE 'Asia/Taipei')::DATE AS d,
    COUNT(*)::INTEGER AS cnt,
    NOW(),
    NOW()
FROM public.user_profiles
WHERE created_at IS NOT NULL
GROUP BY 1
ON CONFLICT (date)
DO UPDATE SET
    new_users = GREATEST(public.daily_analytics.new_users, EXCLUDED.new_users),
    updated_at = NOW();

INSERT INTO public.daily_analytics (date, vip_conversions, created_at, updated_at)
SELECT
    (COALESCE(completed_at, created_at) AT TIME ZONE 'Asia/Taipei')::DATE AS d,
    COUNT(*)::INTEGER AS cnt,
    NOW(),
    NOW()
FROM public.payment_records
WHERE status = 'completed'
  AND payment_type IN ('monthly', 'yearly', 'lifetime')
  AND COALESCE(store_environment, 'PRODUCTION') <> 'SANDBOX'
GROUP BY 1
ON CONFLICT (date)
DO UPDATE SET
    vip_conversions = GREATEST(public.daily_analytics.vip_conversions, EXCLUDED.vip_conversions),
    updated_at = NOW();
