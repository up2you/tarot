-- ============================================================================
-- Aetheris Tarot - auth.users ↔ user_profiles 自動同步修復與歷史回補腳本
-- 解決問題：
--   1. Google OAuth / Magic Link 登入帳號存在於 auth.users，但漏建 user_profiles，
--      導致後台「客戶管理」看不到該會員、VIP/點數無法寫入。
--   2. 建立 auth.users AFTER INSERT 觸發器，未來任何方式註冊都會 100% 自動建立會員資料列。
--   3. 一次回補所有歷史缺失的 auth.users 帳號至 public.user_profiles。
--   4. 順手為測試帳號 alexintab@gmail.com 開啟 VIP 權限（便於測試凱爾特十字）。
-- ============================================================================

-- 1. 確保必要欄位存在
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS user_id UUID;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS display_name TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS is_vip BOOLEAN DEFAULT FALSE;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS vip_expires_at TIMESTAMPTZ;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS subscription_type TEXT DEFAULT 'free';
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMPTZ;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS credits_balance INTEGER DEFAULT 0;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS free_readings_used INTEGER DEFAULT 0;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS total_readings INTEGER DEFAULT 0;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS total_readings_count INTEGER DEFAULT 0;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS active_card_style TEXT DEFAULT 'classic';
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

-- 2. 修復既有紀錄的 user_id 空值
UPDATE public.user_profiles
SET user_id = id
WHERE user_id IS NULL;

-- 3. 一次回補所有存在於 auth.users 但缺失於 public.user_profiles 的帳號
INSERT INTO public.user_profiles (
    id,
    user_id,
    email,
    display_name,
    avatar_url,
    is_vip,
    subscription_type,
    credits_balance,
    free_readings_used,
    total_readings,
    total_readings_count,
    active_card_style,
    is_active,
    created_at,
    updated_at
)
SELECT
    au.id,
    au.id,
    au.email,
    COALESCE(
        au.raw_user_meta_data ->> 'display_name',
        au.raw_user_meta_data ->> 'full_name',
        au.raw_user_meta_data ->> 'name',
        split_part(COALESCE(au.email, ''), '@', 1)
    ),
    COALESCE(
        au.raw_user_meta_data ->> 'avatar_url',
        au.raw_user_meta_data ->> 'picture'
    ),
    FALSE,
    'free',
    0,
    0,
    0,
    0,
    'classic',
    TRUE,
    COALESCE(au.created_at, NOW()),
    NOW()
FROM auth.users au
WHERE NOT EXISTS (
    SELECT 1 FROM public.user_profiles up
    WHERE up.id = au.id OR up.user_id = au.id
);

-- 4. 建立 auth.users 新帳號自動建立 user_profiles 的 Trigger（防未來再漏建）
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.user_profiles (
        id,
        user_id,
        email,
        display_name,
        avatar_url,
        is_vip,
        subscription_type,
        credits_balance,
        free_readings_used,
        total_readings,
        total_readings_count,
        active_card_style,
        is_active,
        created_at,
        updated_at
    )
    VALUES (
        NEW.id,
        NEW.id,
        NEW.email,
        COALESCE(
            NEW.raw_user_meta_data ->> 'display_name',
            NEW.raw_user_meta_data ->> 'full_name',
            NEW.raw_user_meta_data ->> 'name',
            split_part(COALESCE(NEW.email, ''), '@', 1)
        ),
        COALESCE(
            NEW.raw_user_meta_data ->> 'avatar_url',
            NEW.raw_user_meta_data ->> 'picture'
        ),
        FALSE,
        'free',
        0,
        0,
        0,
        0,
        'classic',
        TRUE,
        COALESCE(NEW.created_at, NOW()),
        NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
        user_id = EXCLUDED.user_id,
        email = COALESCE(public.user_profiles.email, EXCLUDED.email),
        updated_at = NOW();

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_auth_user();

-- 5. 為測試帳號 alexintab@gmail.com 開啟終身 VIP（供測試凱爾特十字與年度運勢）
UPDATE public.user_profiles
SET
    is_vip = TRUE,
    subscription_type = 'lifetime',
    subscription_expires_at = NULL,
    vip_expires_at = NULL,
    updated_at = NOW()
WHERE LOWER(email) = 'alexintab@gmail.com';

-- 6. 顯示確認結果
SELECT id, user_id, email, display_name, is_vip, subscription_type, credits_balance, created_at
FROM public.user_profiles
WHERE LOWER(email) = 'alexintab@gmail.com';
