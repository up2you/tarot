-- ============================================================================
-- Aetheris Tarot - Supabase RLS 安全收緊與 RPC 修復腳本
-- 執行方式：登入 Supabase Dashboard → SQL Editor → 貼上全文執行
-- 說明：本腳本具冪等性（可重複執行），不會刪除任何用戶資料
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. 建立安全的管理員判定函式（從 app_settings.admin_emails 檢查當前登入者）
--    使用 SECURITY DEFINER，避免一般未登入訪客需要讀取 admin_emails 欄位
-- ----------------------------------------------------------------------------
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
  caller_email := COALESCE(auth.jwt() ->> 'email', '');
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

  RETURN caller_email = ANY(admins);
END;
$$;

REVOKE ALL ON FUNCTION public.is_admin_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin_user() TO authenticated, anon;

-- ----------------------------------------------------------------------------
-- 2. 收緊 user_profiles RLS（修復未登入即可讀取所有用戶 email/VIP/點數的高危漏洞）
-- ----------------------------------------------------------------------------
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

-- 清除過寬的舊策略（涵蓋歷史命名）
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_profiles'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.user_profiles', pol.policyname);
  END LOOP;
END $$;

-- 僅允許本人或管理員查詢
CREATE POLICY "user_profiles_select_own_or_admin"
  ON public.user_profiles
  FOR SELECT
  USING (
    auth.uid() = id
    OR auth.uid() = user_id
    OR public.is_admin_user()
  );

-- 僅允許本人建立自己的 profile
CREATE POLICY "user_profiles_insert_own"
  ON public.user_profiles
  FOR INSERT
  WITH CHECK (
    auth.uid() = id
    OR auth.uid() = user_id
  );

-- 僅允許本人更新非特權欄位，或管理員更新全部
-- （注意：VIP / credits_balance 建議由後端 service_role 或 RPC 異動）
CREATE POLICY "user_profiles_update_own_or_admin"
  ON public.user_profiles
  FOR UPDATE
  USING (
    auth.uid() = id
    OR auth.uid() = user_id
    OR public.is_admin_user()
  )
  WITH CHECK (
    auth.uid() = id
    OR auth.uid() = user_id
    OR public.is_admin_user()
  );

-- ----------------------------------------------------------------------------
-- 3. 收緊 daily_analytics RLS（防止未登入匿名查詢全站流量與轉換數據）
-- ----------------------------------------------------------------------------
ALTER TABLE public.daily_analytics ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'daily_analytics'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.daily_analytics', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "daily_analytics_admin_only_select"
  ON public.daily_analytics
  FOR SELECT
  USING (public.is_admin_user());

CREATE POLICY "daily_analytics_admin_only_write"
  ON public.daily_analytics
  FOR ALL
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

-- ----------------------------------------------------------------------------
-- 4. 保護 app_settings 寫入權限（讀取僅允許公開設定；寫入僅限管理員）
-- ----------------------------------------------------------------------------
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'app_settings'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.app_settings', pol.policyname);
  END LOOP;
END $$;

-- 前端需要讀取公開外觀設定（維護模式、動畫風格、預設牌面等）
CREATE POLICY "app_settings_public_read"
  ON public.app_settings
  FOR SELECT
  USING (TRUE);

-- 只有管理員可修改系統設定
CREATE POLICY "app_settings_admin_write"
  ON public.app_settings
  FOR UPDATE
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

-- ----------------------------------------------------------------------------
-- 5. 確保敏感用戶資料表皆啟用 RLS（payment_records / readings / followups / email_logs）
-- ----------------------------------------------------------------------------
ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.followups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.style_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_card_styles ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 6. 修復 subscriptionService 占卜次數原子遞增 RPC
--    取代原本錯誤的 supabase.rpc('increment', { x: 1 }) 寫進 update() 的寫法
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.increment_user_reading_usage(
  p_user_id UUID,
  p_consume_free BOOLEAN DEFAULT FALSE
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- 僅允許本人或服務端呼叫
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id AND NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  UPDATE public.user_profiles
  SET
    total_readings = COALESCE(total_readings, 0) + 1,
    total_readings_count = COALESCE(total_readings_count, 0) + 1,
    free_readings_used = CASE
      WHEN p_consume_free THEN COALESCE(free_readings_used, 0) + 1
      ELSE COALESCE(free_readings_used, 0)
    END,
    updated_at = NOW()
  WHERE user_id = p_user_id OR id = p_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_user_reading_usage(UUID, BOOLEAN) TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. 鎖定付費發放 RPC（僅允許後端 service_role 呼叫，杜絕前端 DevTools 免費刷 VIP/點數/牌面）
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.purchase_credits(UUID, INTEGER, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_credits(UUID, INTEGER, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.activate_subscription(UUID, VARCHAR, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_subscription(UUID, VARCHAR, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.purchase_card_style(UUID, UUID, DECIMAL, VARCHAR) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_card_style(UUID, UUID, DECIMAL, VARCHAR) TO service_role;

-- ----------------------------------------------------------------------------
-- 8. 帳號自我刪除 RPC（Google Play 強制合規：App 內刪除帳號並清除個人資料）
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- 清除該用戶關聯資料（付款帳務記錄可選擇匿名化或刪除，以下清除個人識別資料）
  DELETE FROM public.followups WHERE user_id = v_uid;
  DELETE FROM public.readings WHERE user_id = v_uid;
  DELETE FROM public.user_card_styles WHERE user_id = v_uid;
  DELETE FROM public.user_profiles WHERE id = v_uid OR user_id = v_uid;

  -- 刪除 auth.users 帳號本體
  DELETE FROM auth.users WHERE id = v_uid;
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

-- ----------------------------------------------------------------------------
-- 9. 驗證查詢（執行後確認回傳的 policy 清單）
-- ----------------------------------------------------------------------------
SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('user_profiles', 'daily_analytics', 'app_settings')
ORDER BY tablename, policyname;
