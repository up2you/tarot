/**
 * 牌面風格服務 - 處理風格查詢、擁有權、即時切換與後台 CRUD
 */

import { supabase } from './supabaseClient';
import { CARD_BACK_IMAGE } from '../constants';

// ============================================
// 常數與類型定義
// ============================================

export const CARD_IMAGES_BUCKET = 'card-images';
export const ACTIVE_STYLE_STORAGE_KEY = 'aetheris_active_card_style';
export const CARD_STYLE_CHANGED_EVENT = 'card-style-changed';
export const CARD_STYLE_OWNERSHIP_CHANGED_EVENT = 'card-styles-ownership-changed';

export interface CardStyle {
    id: string;
    style_key: string;
    name_zh: string;
    name_en: string;
    description_zh: string | null;
    description_en: string | null;
    preview_image_url: string | null;
    sample_cards_urls: string[] | null;
    primary_color?: string | null;
    price: number;
    original_price: number | null;
    currency: string;
    is_free: boolean;
    is_active: boolean;
    is_featured: boolean;
    is_new: boolean;
    cards_uploaded?: number;
    is_complete?: boolean;
    category: string | null;
    tags: string[] | null;
    sort_order?: number;
    purchase_count: number;
    created_at?: string;
    updated_at?: string;
}

export interface UserOwnedStyle {
    style_id: string;
    style_key: string;
    name_zh: string;
    name_en: string;
    purchased_at: string;
}

export interface StyleWithOwnership extends CardStyle {
    is_owned: boolean;
    purchased_at?: string;
}

// 系統內建經典牌面（確保即使資料庫未初始化或離線時仍可正常使用）
export const CLASSIC_FALLBACK_STYLE: StyleWithOwnership = {
    id: 'builtin-classic',
    style_key: 'classic',
    name_zh: '經典萊德',
    name_en: 'Classic Rider-Waite',
    description_zh: '經典神秘巴洛克金邊塔羅牌組，系統內建永久免費。',
    description_en: 'Timeless baroque gold-trimmed tarot deck included free with every account.',
    preview_image_url: '/card01/17.webp',
    sample_cards_urls: [
        '/card01/0.webp',
        '/card01/1.webp',
        '/card01/2.webp',
        '/card01/17.webp',
        '/card01/19.webp',
        '/card01/21.webp',
    ],
    primary_color: '#d4af37',
    price: 0,
    original_price: null,
    currency: 'TWD',
    is_free: true,
    is_active: true,
    is_featured: false,
    is_new: false,
    cards_uploaded: 23,
    is_complete: true,
    category: 'classic',
    tags: ['classic', 'free'],
    sort_order: 1,
    purchase_count: 0,
    is_owned: true,
};

// 風格分類
export const STYLE_CATEGORIES = {
    classic: { name_zh: '經典類', name_en: 'Classic', icon: '🏛️' },
    modern: { name_zh: '現代類', name_en: 'Modern', icon: '🌆' },
    fantasy: { name_zh: '奇幻類', name_en: 'Fantasy', icon: '✨' },
    cultural: { name_zh: '文化類', name_en: 'Cultural', icon: '🌏' },
    artistic: { name_zh: '藝術類', name_en: 'Artistic', icon: '🎨' },
};

// 代表展示用大阿爾卡納牌編號（愚者、魔術師、女教皇、星星、太陽、世界）
export const SHOWCASE_CARD_INDICES = [0, 1, 2, 17, 19, 21];

// ============================================
// 全域同步事件
// ============================================

export const dispatchCardStyleChanged = (styleKey: string): void => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(CARD_STYLE_CHANGED_EVENT, { detail: { styleKey } }));
    }
};

export const dispatchCardStyleOwnershipChanged = (): void => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(CARD_STYLE_OWNERSHIP_CHANGED_EVENT));
    }
};

// ============================================
// 圖片 URL 解析輔助函數
// ============================================

/**
 * 取得 Supabase Storage 中指定風格的單張牌公開 URL
 */
export const getStorageCardPublicUrl = (styleKey: string, cardIndex: number): string => {
    if (styleKey === 'classic') {
        return cardIndex === -1 ? CARD_BACK_IMAGE : `/card01/${cardIndex}.webp`;
    }
    const fileName = cardIndex === -1 ? `${styleKey}/back.webp` : `${styleKey}/${cardIndex}.webp`;
    const { data } = supabase.storage.from(CARD_IMAGES_BUCKET).getPublicUrl(fileName);
    return data.publicUrl;
};

/**
 * 解析風格的主封面圖 URL（自動退回本地經典或 Storage 第 17/0 張牌）
 */
export const resolveStylePreviewUrl = (
    style: Pick<CardStyle, 'style_key' | 'preview_image_url'>
): string => {
    if (style.preview_image_url && style.preview_image_url.trim()) {
        return style.preview_image_url.trim();
    }
    if (style.style_key === 'classic') {
        return '/card01/17.webp';
    }
    return getStorageCardPublicUrl(style.style_key, 0);
};

/**
 * 解析風格的牌背圖 URL
 */
export const resolveStyleBackUrl = (styleKey: string): string => {
    return getStorageCardPublicUrl(styleKey, -1);
};

/**
 * 解析風格的展示樣本牌清單（供商店預覽與互動翻牌使用）
 */
export const resolveStyleSampleUrls = (
    style: Pick<CardStyle, 'style_key' | 'sample_cards_urls'>
): string[] => {
    if (style.sample_cards_urls && style.sample_cards_urls.length > 0) {
        return style.sample_cards_urls.filter((u) => typeof u === 'string' && u.trim().length > 0);
    }
    return SHOWCASE_CARD_INDICES.map((idx) => getStorageCardPublicUrl(style.style_key, idx));
};

/**
 * 取得風格的顯示名稱（依語系，非中文語系絕不洩漏中文字）
 */
export const getLocalizedStyleName = (
    style: Pick<CardStyle, 'name_zh' | 'name_en' | 'style_key'>,
    language: string
): string => {
    const lang = (language || 'zh-TW').toLowerCase();
    if (lang.startsWith('zh')) {
        return style.name_zh || style.name_en || style.style_key;
    }
    if (style.style_key === 'classic') {
        if (lang.startsWith('ja')) return 'クラシック・ライダー';
        if (lang.startsWith('ko')) return '클래식 라이더-웨이트';
    }
    if (style.name_en && style.name_en.trim()) {
        return style.name_en.trim();
    }
    // 備援：將 style_key 格式化為可讀英文標題（避免非中文語系洩漏 name_zh）
    return style.style_key
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
};

// ============================================
// 風格查詢
// ============================================

/**
 * 取得所有已上架且完成上傳（23張圖）的風格
 * 確保系統預設的 classic 永遠存在
 */
export const getAllStyles = async (): Promise<CardStyle[]> => {
    try {
        const { data, error } = await supabase
            .from('card_styles')
            .select('*')
            .eq('is_active', true)
            .eq('is_complete', true)
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: true });

        if (error) {
            console.error('[CardStyleService] getAllStyles failed:', error);
            return [CLASSIC_FALLBACK_STYLE];
        }

        const list = (data || []) as CardStyle[];
        const hasClassic = list.some((s) => s.style_key === 'classic');
        return hasClassic ? list : [CLASSIC_FALLBACK_STYLE, ...list];
    } catch (err) {
        console.error('[CardStyleService] getAllStyles error:', err);
        return [CLASSIC_FALLBACK_STYLE];
    }
};

/**
 * 按分類取得風格
 */
export const getStylesByCategory = async (category: string): Promise<CardStyle[]> => {
    try {
        const { data, error } = await supabase
            .from('card_styles')
            .select('*')
            .eq('is_active', true)
            .eq('is_complete', true)
            .eq('category', category)
            .order('sort_order', { ascending: true });

        if (error) {
            return [];
        }

        return (data || []) as CardStyle[];
    } catch {
        return [];
    }
};

/**
 * 取得免費且已完成的風格
 */
export const getFreeStyles = async (): Promise<CardStyle[]> => {
    try {
        const { data, error } = await supabase
            .from('card_styles')
            .select('*')
            .eq('is_active', true)
            .eq('is_complete', true)
            .eq('is_free', true)
            .order('sort_order', { ascending: true });

        if (error) {
            return [CLASSIC_FALLBACK_STYLE];
        }

        const list = (data || []) as CardStyle[];
        const hasClassic = list.some((s) => s.style_key === 'classic');
        return hasClassic ? list : [CLASSIC_FALLBACK_STYLE, ...list];
    } catch {
        return [CLASSIC_FALLBACK_STYLE];
    }
};

/**
 * 取得推薦風格
 */
export const getFeaturedStyles = async (): Promise<CardStyle[]> => {
    try {
        const { data, error } = await supabase
            .from('card_styles')
            .select('*')
            .eq('is_active', true)
            .eq('is_complete', true)
            .eq('is_featured', true)
            .order('sort_order', { ascending: true });

        if (error) {
            return [];
        }

        return (data || []) as CardStyle[];
    } catch {
        return [];
    }
};

/**
 * 根據 style_key 取得風格
 */
export const getStyleByKey = async (styleKey: string): Promise<CardStyle | null> => {
    try {
        const { data, error } = await supabase
            .from('card_styles')
            .select('*')
            .eq('style_key', styleKey)
            .maybeSingle();

        if (error || !data) {
            return styleKey === 'classic' ? CLASSIC_FALLBACK_STYLE : null;
        }

        return data as CardStyle;
    } catch {
        return styleKey === 'classic' ? CLASSIC_FALLBACK_STYLE : null;
    }
};

// ============================================
// 用戶擁有權
// ============================================

/**
 * 取得用戶購買的風格列表（優先走 RPC，失敗時自動改查 user_card_styles）
 */
export const getUserOwnedStyles = async (userId: string): Promise<UserOwnedStyle[]> => {
    try {
        const { data, error } = await supabase.rpc('get_user_owned_styles', {
            p_user_id: userId,
        });

        if (!error && Array.isArray(data)) {
            return data as UserOwnedStyle[];
        }

        // Fallback：直接查詢 user_card_styles（受 RLS 保護，僅能查本人）
        const { data: rows, error: fallbackErr } = await supabase
            .from('user_card_styles')
            .select('style_id, purchased_at, card_styles ( style_key, name_zh, name_en )')
            .eq('user_id', userId)
            .order('purchased_at', { ascending: false });

        if (fallbackErr || !rows) {
            console.error('[CardStyleService] getUserOwnedStyles failed:', error || fallbackErr);
            return [];
        }

        return rows.map((row: any) => ({
            style_id: row.style_id,
            style_key: row.card_styles?.style_key || '',
            name_zh: row.card_styles?.name_zh || '',
            name_en: row.card_styles?.name_en || '',
            purchased_at: row.purchased_at,
        }));
    } catch (err) {
        console.error('[CardStyleService] getUserOwnedStyles error:', err);
        return [];
    }
};

/**
 * 檢查用戶是否擁有特定風格（classic 與免費風格永遠回傳 true）
 */
export const userOwnsStyle = async (userId: string, styleKey: string): Promise<boolean> => {
    if (styleKey === 'classic') return true;

    try {
        const { data, error } = await supabase.rpc('user_owns_style', {
            p_user_id: userId,
            p_style_key: styleKey,
        });

        if (!error && typeof data === 'boolean') {
            return data;
        }

        // Fallback：直接檢查 card_styles 與 user_card_styles
        const { data: styleRow } = await supabase
            .from('card_styles')
            .select('id, is_free, price')
            .eq('style_key', styleKey)
            .maybeSingle();

        if (!styleRow) return false;
        if (styleRow.is_free || Number(styleRow.price) <= 0) return true;

        const { data: ownedRow } = await supabase
            .from('user_card_styles')
            .select('id')
            .eq('user_id', userId)
            .eq('style_id', styleRow.id)
            .maybeSingle();

        return !!ownedRow;
    } catch {
        return false;
    }
};

/**
 * 取得所有已上架風格並標記擁有狀態
 * 支援訪客（userId 為 null/undefined 時，僅免費與 classic 標記為已擁有，其餘仍可完整瀏覽與預覽）
 */
export const getStylesWithOwnership = async (userId?: string | null): Promise<StyleWithOwnership[]> => {
    try {
        const [styles, ownedStyles] = await Promise.all([
            getAllStyles(),
            userId ? getUserOwnedStyles(userId) : Promise.resolve([] as UserOwnedStyle[]),
        ]);

        const ownedById = new Map(ownedStyles.map((s) => [s.style_id, s.purchased_at]));
        const ownedByKey = new Map(ownedStyles.map((s) => [s.style_key, s.purchased_at]));

        return styles.map((style) => {
            const isFreeOrClassic = style.style_key === 'classic' || style.is_free || Number(style.price) <= 0;
            const purchasedAt = ownedById.get(style.id) || ownedByKey.get(style.style_key);
            return {
                ...style,
                is_owned: isFreeOrClassic || ownedById.has(style.id) || ownedByKey.has(style.style_key),
                purchased_at: purchasedAt,
            };
        });
    } catch (err) {
        console.error('[CardStyleService] getStylesWithOwnership error:', err);
        return [CLASSIC_FALLBACK_STYLE];
    }
};

// ============================================
// 購買風格（保留供後端/舊介面相容；前端付費請走 /api/ecpay-create 或 iapService）
// ============================================

export const purchaseStyle = async (
    userId: string,
    styleId: string,
    amount: number,
    transactionId?: string
): Promise<{ success: boolean; message: string }> => {
    try {
        const { data: owned, error: checkError } = await supabase
            .from('user_card_styles')
            .select('id')
            .eq('user_id', userId)
            .eq('style_id', styleId)
            .maybeSingle();

        if (!checkError && owned) {
            return { success: false, message: '您已擁有此風格' };
        }

        const { data, error } = await supabase.rpc('purchase_card_style', {
            p_user_id: userId,
            p_style_id: styleId,
            p_amount: amount,
            p_transaction_id: transactionId,
        });

        if (error) {
            console.error('[CardStyleService] purchaseStyle failed:', error);
            return { success: false, message: '購買失敗，請稍後再試' };
        }

        if (!data) {
            return { success: false, message: '購買失敗' };
        }

        dispatchCardStyleOwnershipChanged();
        return { success: true, message: '購買成功！風格已解鎖' };
    } catch (err) {
        console.error('[CardStyleService] purchaseStyle error:', err);
        return { success: false, message: '系統錯誤' };
    }
};

export const createStylePurchaseOrder = async (
    userId: string,
    styleId: string,
    amount: number,
    provider?: string
): Promise<string | null> => {
    try {
        const { data, error } = await supabase
            .from('style_purchases')
            .insert({
                user_id: userId,
                style_id: styleId,
                amount,
                status: 'pending',
                payment_provider: provider,
            })
            .select('id')
            .single();

        if (error) {
            console.error('[CardStyleService] createStylePurchaseOrder failed:', error);
            return null;
        }

        return data.id;
    } catch (err) {
        console.error('[CardStyleService] createStylePurchaseOrder error:', err);
        return null;
    }
};

export const completeStylePurchase = async (
    orderId: string,
    transactionId: string
): Promise<boolean> => {
    try {
        const { data: order, error: fetchError } = await supabase
            .from('style_purchases')
            .select('*')
            .eq('id', orderId)
            .single();

        if (fetchError || !order) {
            return false;
        }

        await supabase
            .from('style_purchases')
            .update({
                status: 'completed',
                provider_transaction_id: transactionId,
                completed_at: new Date().toISOString(),
            })
            .eq('id', orderId);

        const result = await purchaseStyle(
            order.user_id,
            order.style_id,
            order.amount,
            transactionId
        );

        return result.success;
    } catch (err) {
        console.error('[CardStyleService] completeStylePurchase error:', err);
        return false;
    }
};

// ============================================
// 用戶當前使用的風格（即時同步至 DB + localStorage + 全域事件）
// ============================================

/**
 * 設定用戶當前使用的風格
 * - 登入用戶：驗證擁有權 → 寫入 user_profiles.active_card_style → 同步 localStorage 與全域事件
 * - 訪客用戶：僅允許免費風格 → 寫入 localStorage 與全域事件
 */
export const setActiveStyle = async (userId: string | null, styleKey: string): Promise<boolean> => {
    const normalizedKey = (styleKey || 'classic').trim();

    try {
        if (!userId) {
            // 訪客模式：允許切換至 classic 或免費風格
            if (normalizedKey !== 'classic') {
                const style = await getStyleByKey(normalizedKey);
                if (!style || (!style.is_free && Number(style.price) > 0)) {
                    return false;
                }
            }
            try { localStorage.setItem(ACTIVE_STYLE_STORAGE_KEY, normalizedKey); } catch { /* ignore */ }
            dispatchCardStyleChanged(normalizedKey);
            return true;
        }

        // 登入用戶：驗證是否擁有（classic 與免費永遠允許）
        const owns = await userOwnsStyle(userId, normalizedKey);
        if (!owns) {
            return false;
        }

        // 優先呼叫原子 RPC（若已部署 supabase_card_styles_upgrade.sql）
        const { data: rpcOk, error: rpcErr } = await supabase.rpc('switch_my_card_style', {
            p_style_key: normalizedKey,
        });

        if (rpcErr || rpcOk !== true) {
            // 相容 fallback：直接更新 user_profiles（同時相容 user_id 與 id 兩種主鍵命名）
            const now = new Date().toISOString();
            const { data: updatedByUid, error: err1 } = await supabase
                .from('user_profiles')
                .update({
                    active_card_style: normalizedKey,
                    updated_at: now,
                })
                .eq('user_id', userId)
                .select('user_id');

            if (err1 || !updatedByUid || updatedByUid.length === 0) {
                const { error: err2 } = await supabase
                    .from('user_profiles')
                    .update({
                        active_card_style: normalizedKey,
                        updated_at: now,
                    })
                    .eq('id', userId);

                if (err2) {
                    console.error('[CardStyleService] setActiveStyle DB update failed:', err1 || err2);
                    return false;
                }
            }
        }

        try { localStorage.setItem(ACTIVE_STYLE_STORAGE_KEY, normalizedKey); } catch { /* ignore */ }
        dispatchCardStyleChanged(normalizedKey);
        return true;
    } catch (err) {
        console.error('[CardStyleService] setActiveStyle error:', err);
        return false;
    }
};

/**
 * 取得用戶當前使用的風格
 */
export const getActiveStyle = async (userId?: string | null): Promise<string> => {
    try {
        if (userId) {
            const { data, error } = await supabase
                .from('user_profiles')
                .select('active_card_style')
                .or(`user_id.eq.${userId},id.eq.${userId}`)
                .limit(1)
                .maybeSingle();

            if (!error && data?.active_card_style) {
                try { localStorage.setItem(ACTIVE_STYLE_STORAGE_KEY, data.active_card_style); } catch { /* ignore */ }
                return data.active_card_style;
            }
        }

        try {
            const cached = localStorage.getItem(ACTIVE_STYLE_STORAGE_KEY);
            if (cached) return cached;
        } catch { /* ignore */ }

        return 'classic';
    } catch {
        return 'classic';
    }
};

// ============================================
// 輔助函數
// ============================================

export const formatStylePrice = (style: Pick<CardStyle, 'is_free' | 'price'>): string => {
    if (style.is_free || Number(style.price) <= 0) {
        return '免費';
    }
    return `NT$ ${Number(style.price).toLocaleString()}`;
};

export const getCardImagePath = (styleKey: string, cardId: number): string => {
    return getStorageCardPublicUrl(styleKey, cardId);
};

// ============================================
// 管理員功能（後台牌面商店管理）
// ============================================

/**
 * 取得所有風格（包含未完成與下架的）- 僅供後台使用
 */
export const getAllStylesForAdmin = async (): Promise<CardStyle[]> => {
    try {
        const { data, error } = await supabase
            .from('card_styles')
            .select('*')
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: false });

        if (error) {
            console.error('[CardStyleService] getAllStylesForAdmin failed:', error);
            return [CLASSIC_FALLBACK_STYLE];
        }

        const list = (data || []) as CardStyle[];
        const hasClassic = list.some((s) => s.style_key === 'classic');
        return hasClassic ? list : [CLASSIC_FALLBACK_STYLE, ...list];
    } catch (err) {
        console.error('[CardStyleService] getAllStylesForAdmin error:', err);
        return [CLASSIC_FALLBACK_STYLE];
    }
};

/**
 * 新增牌面風格
 */
export const createCardStyle = async (styleData: {
    style_key: string;
    name_zh: string;
    name_en: string;
    description_zh?: string;
    description_en?: string;
    primary_color?: string;
    category?: string;
    price?: number;
    original_price?: number | null;
    is_free?: boolean;
    is_featured?: boolean;
    is_new?: boolean;
    is_active?: boolean;
    sort_order?: number;
}): Promise<{ success: boolean; message: string; style?: CardStyle }> => {
    try {
        const normalizedKey = styleData.style_key.trim().toLowerCase();

        // 檢查 style_key 是否已存在
        const { data: existing } = await supabase
            .from('card_styles')
            .select('id')
            .eq('style_key', normalizedKey)
            .maybeSingle();

        if (existing) {
            return { success: false, message: '此風格 ID 已存在' };
        }

        const isFree = Boolean(styleData.is_free);
        const price = isFree ? 0 : Math.max(0, Number(styleData.price ?? 99));

        const { data, error } = await supabase
            .from('card_styles')
            .insert({
                style_key: normalizedKey,
                name_zh: styleData.name_zh.trim(),
                name_en: styleData.name_en.trim(),
                description_zh: styleData.description_zh?.trim() || null,
                description_en: styleData.description_en?.trim() || null,
                primary_color: styleData.primary_color || '#d4af37',
                category: styleData.category || 'modern',
                price,
                original_price: isFree ? null : (styleData.original_price || null),
                is_free: isFree,
                is_featured: Boolean(styleData.is_featured),
                is_new: styleData.is_new ?? true,
                is_active: styleData.is_active ?? true,
                sort_order: Number(styleData.sort_order ?? 100),
                cards_uploaded: 0,
                is_complete: false,
            })
            .select()
            .single();

        if (error) {
            console.error('[CardStyleService] createCardStyle failed:', error);
            return { success: false, message: `新增風格失敗：${error.message}` };
        }

        return {
            success: true,
            message: '風格新增成功！請上傳 22 張大阿爾卡納與 1 張牌背即可自動上架。',
            style: data as CardStyle,
        };
    } catch (err) {
        console.error('[CardStyleService] createCardStyle error:', err);
        return { success: false, message: '系統錯誤' };
    }
};

/**
 * 更新牌面風格設定（定價、中英文文案、推薦/新品/上架狀態、封面圖等）
 */
export const updateCardStyle = async (
    styleId: string,
    updates: Partial<{
        name_zh: string;
        name_en: string;
        description_zh: string | null;
        description_en: string | null;
        primary_color: string;
        category: string;
        price: number;
        original_price: number | null;
        is_free: boolean;
        is_active: boolean;
        is_featured: boolean;
        is_new: boolean;
        sort_order: number;
        preview_image_url: string | null;
        sample_cards_urls: string[] | null;
    }>
): Promise<{ success: boolean; message: string; style?: CardStyle }> => {
    try {
        const payload: Record<string, unknown> = {
            ...updates,
            updated_at: new Date().toISOString(),
        };

        if (updates.is_free === true) {
            payload.price = 0;
            payload.original_price = null;
        }

        const { data, error } = await supabase
            .from('card_styles')
            .update(payload)
            .eq('id', styleId)
            .select()
            .single();

        if (error) {
            console.error('[CardStyleService] updateCardStyle failed:', error);
            return { success: false, message: `更新風格失敗：${error.message}` };
        }

        return {
            success: true,
            message: '風格設定已儲存！',
            style: data as CardStyle,
        };
    } catch (err) {
        console.error('[CardStyleService] updateCardStyle error:', err);
        return { success: false, message: '系統錯誤' };
    }
};

/**
 * 刪除牌面風格（系統內建 classic 不可刪除）
 */
export const deleteCardStyle = async (
    styleId: string,
    styleKey: string
): Promise<{ success: boolean; message: string }> => {
    if (styleKey === 'classic') {
        return { success: false, message: '系統內建經典牌面不可刪除' };
    }

    try {
        const { error } = await supabase
            .from('card_styles')
            .delete()
            .eq('id', styleId);

        if (error) {
            console.error('[CardStyleService] deleteCardStyle failed:', error);
            return { success: false, message: `刪除風格失敗：${error.message}` };
        }

        return { success: true, message: '風格已刪除' };
    } catch (err) {
        console.error('[CardStyleService] deleteCardStyle error:', err);
        return { success: false, message: '系統錯誤' };
    }
};

/**
 * 更新風格上傳進度與預覽／樣本圖
 */
export const updateStyleProgress = async (
    styleKey: string,
    uploadedCount: number,
    previewImageUrl?: string | null,
    sampleCardsUrls?: string[] | null
): Promise<boolean> => {
    try {
        const payload: Record<string, unknown> = {
            cards_uploaded: uploadedCount,
            is_complete: styleKey === 'classic' ? true : uploadedCount >= 23,
            updated_at: new Date().toISOString(),
        };

        if (previewImageUrl !== undefined) {
            payload.preview_image_url = previewImageUrl;
        }
        if (sampleCardsUrls !== undefined) {
            payload.sample_cards_urls = sampleCardsUrls;
        }

        const { error } = await supabase
            .from('card_styles')
            .update(payload)
            .eq('style_key', styleKey);

        if (error) {
            console.error('[CardStyleService] updateStyleProgress failed:', error);
            return false;
        }

        return true;
    } catch (err) {
        console.error('[CardStyleService] updateStyleProgress error:', err);
        return false;
    }
};
