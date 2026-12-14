-- ============================================================================
-- Aetheris Tarot - 牌面風格商店與用戶自由切換機制 資料庫升級腳本
-- 執行方式：登入 Supabase Dashboard → SQL Editor → 貼上全文執行
-- 特色：完全冪等（可安全重複執行），不影響既有購買紀錄
-- ============================================================================

-- 1. 確保 card_styles 必要欄位完整
ALTER TABLE public.card_styles ADD COLUMN IF NOT EXISTS primary_color VARCHAR(20) DEFAULT '#d4af37';
ALTER TABLE public.card_styles ADD COLUMN IF NOT EXISTS cards_uploaded INTEGER DEFAULT 0;
ALTER TABLE public.card_styles ADD COLUMN IF NOT EXISTS is_complete BOOLEAN DEFAULT false;
ALTER TABLE public.card_styles ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 100;
ALTER TABLE public.card_styles ADD COLUMN IF NOT EXISTS purchase_count INTEGER DEFAULT 0;

-- 確保 user_profiles 有 active_card_style 欄位
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS active_card_style VARCHAR(50) DEFAULT 'classic';

-- 2. 確保系統內建經典風格存在且為免費完整上架狀態
INSERT INTO public.card_styles (
    style_key, name_zh, name_en, description_zh, description_en,
    preview_image_url, sample_cards_urls, primary_color,
    category, price, is_free, is_active, is_complete, cards_uploaded, is_featured, sort_order
) VALUES (
    'classic',
    '經典萊德',
    'Classic Rider-Waite',
    '經典神秘巴洛克金邊塔羅牌組，系統內建永久免費。',
    'Timeless baroque gold-trimmed tarot deck included free with every account.',
    '/card01/17.webp',
    ARRAY['/card01/0.webp', '/card01/1.webp', '/card01/2.webp', '/card01/17.webp', '/card01/19.webp', '/card01/21.webp'],
    '#d4af37',
    'classic',
    0,
    true,
    true,
    true,
    23,
    false,
    1
)
ON CONFLICT (style_key) DO UPDATE SET
    is_free = true,
    is_active = true,
    is_complete = true,
    cards_uploaded = 23,
    preview_image_url = COALESCE(NULLIF(public.card_styles.preview_image_url, ''), '/card01/17.webp'),
    sample_cards_urls = COALESCE(public.card_styles.sample_cards_urls, ARRAY['/card01/0.webp', '/card01/1.webp', '/card01/2.webp', '/card01/17.webp', '/card01/19.webp', '/card01/21.webp']),
    updated_at = NOW();

-- 3. 強化 user_owns_style RPC（classic 與免費風格永遠回傳 TRUE）
CREATE OR REPLACE FUNCTION public.user_owns_style(
    p_user_id UUID,
    p_style_key VARCHAR
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_style_id UUID;
    v_is_free BOOLEAN;
    v_price DECIMAL;
BEGIN
    IF p_style_key = 'classic' THEN
        RETURN TRUE;
    END IF;

    SELECT id, is_free, price
    INTO v_style_id, v_is_free, v_price
    FROM public.card_styles
    WHERE style_key = p_style_key
      AND is_active = true
    LIMIT 1;

    IF v_style_id IS NULL THEN
        RETURN FALSE;
    END IF;

    IF v_is_free = true OR COALESCE(v_price, 0) <= 0 THEN
        RETURN TRUE;
    END IF;

    RETURN EXISTS(
        SELECT 1
        FROM public.user_card_styles
        WHERE user_id = p_user_id
          AND style_id = v_style_id
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.user_owns_style(UUID, VARCHAR) TO authenticated;

-- 4. 新增安全原子切換 RPC：switch_my_card_style(p_style_key)
--    僅允許當前登入用戶切換至自己已擁有（或免費）的牌面風格
CREATE OR REPLACE FUNCTION public.switch_my_card_style(
    p_style_key VARCHAR
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_owns BOOLEAN;
BEGIN
    IF v_uid IS NULL THEN
        RETURN FALSE;
    END IF;

    v_owns := public.user_owns_style(v_uid, p_style_key);
    IF NOT v_owns THEN
        RETURN FALSE;
    END IF;

    UPDATE public.user_profiles
    SET
        active_card_style = p_style_key,
        updated_at = NOW()
    WHERE user_id = v_uid OR id = v_uid;

    RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.switch_my_card_style(VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.switch_my_card_style(VARCHAR) TO authenticated;

-- 5. 收緊 card_styles 與 user_card_styles 的 RLS（移除舊版 auth.role()='authenticated' 過寬權限）
ALTER TABLE public.card_styles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins can manage card styles" ON public.card_styles;
DROP POLICY IF EXISTS "Card styles are readable by everyone" ON public.card_styles;
DROP POLICY IF EXISTS "card_styles_public_read" ON public.card_styles;
DROP POLICY IF EXISTS "card_styles_admin_all" ON public.card_styles;

CREATE POLICY "card_styles_public_read"
    ON public.card_styles FOR SELECT
    USING (true);

CREATE POLICY "card_styles_admin_all"
    ON public.card_styles FOR ALL
    USING (public.is_admin_user())
    WITH CHECK (public.is_admin_user());

ALTER TABLE public.user_card_styles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins can manage user styles" ON public.user_card_styles;
DROP POLICY IF EXISTS "Users can view their own purchased styles" ON public.user_card_styles;
DROP POLICY IF EXISTS "user_card_styles_select_own" ON public.user_card_styles;
DROP POLICY IF EXISTS "user_card_styles_admin_all" ON public.user_card_styles;

CREATE POLICY "user_card_styles_select_own"
    ON public.user_card_styles FOR SELECT
    USING (auth.uid() = user_id OR public.is_admin_user());

CREATE POLICY "user_card_styles_admin_all"
    ON public.user_card_styles FOR ALL
    USING (public.is_admin_user())
    WITH CHECK (public.is_admin_user());

-- 6. 確認 Supabase Storage 'card-images' 公開讀取 + 管理員寫入政策（冪等）
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'card-images') THEN
        DROP POLICY IF EXISTS "card_images_public_read" ON storage.objects;
        DROP POLICY IF EXISTS "card_images_admin_insert" ON storage.objects;
        DROP POLICY IF EXISTS "card_images_admin_update" ON storage.objects;
        DROP POLICY IF EXISTS "card_images_admin_delete" ON storage.objects;

        CREATE POLICY "card_images_public_read"
            ON storage.objects FOR SELECT
            USING (bucket_id = 'card-images');

        CREATE POLICY "card_images_admin_insert"
            ON storage.objects FOR INSERT
            WITH CHECK (bucket_id = 'card-images' AND public.is_admin_user());

        CREATE POLICY "card_images_admin_update"
            ON storage.objects FOR UPDATE
            USING (bucket_id = 'card-images' AND public.is_admin_user());

        CREATE POLICY "card_images_admin_delete"
            ON storage.objects FOR DELETE
            USING (bucket_id = 'card-images' AND public.is_admin_user());
    END IF;
END $$;
