/**
 * 牌面風格全局 Hook
 * - 優先讀取「登入用戶個人選擇的牌面」（user_profiles.active_card_style）
 * - 自動驗證擁有權，未擁有則安全回退至經典牌面（classic）
 * - 支援訪客切換免費牌面（持久化於 localStorage）
 * - 內建圖片快取與背景預載，在 App 任何地方切換牌面皆立即生效無閃爍
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../services/supabaseClient';
import { getStyleCardImages } from '../services/cardStorageService';
import { getSettings } from '../services/settingsService';
import {
    ACTIVE_STYLE_STORAGE_KEY,
    CARD_STYLE_CHANGED_EVENT,
    CARD_STYLE_OWNERSHIP_CHANGED_EVENT,
    CLASSIC_FALLBACK_STYLE,
    CardStyle,
    StyleWithOwnership,
    getActiveStyle,
    getStylesWithOwnership,
    setActiveStyle,
} from '../services/cardStyleService';

// 模組級記憶體快取：所有使用 useCardStyle 的元件共用圖片清單，避免重複查詢 Storage
const styleImagesCache = new Map<string, Map<number, string>>();
const inflightStyleLoads = new Map<string, Promise<Map<number, string>>>();

const loadStyleImagesCached = async (styleKey: string): Promise<Map<number, string>> => {
    if (styleKey === 'classic') {
        return new Map();
    }
    const cached = styleImagesCache.get(styleKey);
    if (cached && cached.size > 0) {
        return cached;
    }

    const inflight = inflightStyleLoads.get(styleKey);
    if (inflight) return inflight;

    const promise = getStyleCardImages(styleKey)
        .then((images) => {
            if (images.size > 0) {
                styleImagesCache.set(styleKey, images);
            }
            inflightStyleLoads.delete(styleKey);
            return images;
        })
        .catch((err) => {
            console.error('[useCardStyle] Failed to load images for', styleKey, err);
            inflightStyleLoads.delete(styleKey);
            return new Map<number, string>();
        });

    inflightStyleLoads.set(styleKey, promise);
    return promise;
};

/**
 * 在背景預載牌背與前幾張牌，減少翻牌延遲
 */
const preloadKeyImages = (images: Map<number, string>): void => {
    if (typeof window === 'undefined') return;
    const priorityIndices = [-1, 0, 1, 2, 17, 19, 21];
    for (const idx of priorityIndices) {
        const url = images.get(idx);
        if (url) {
            const img = new Image();
            img.src = url;
        }
    }
};

export interface CardStyleState {
    currentStyleId: string;
    currentStyle: CardStyle;
    allStyles: StyleWithOwnership[];
    ownedStyles: StyleWithOwnership[];
    switchStyle: (styleKey: string) => Promise<boolean>;
    refreshStyles: () => Promise<void>;
    getCardImageUrl: (cardIndex: number) => string | null;
    getBackImageUrl: () => string | null;
    styleImages: Map<number, string>;
    isLoading: boolean;
    isSwitching: boolean;
}

export function useCardStyle(): CardStyleState {
    const [currentStyleId, setCurrentStyleId] = useState<string>(() => {
        try {
            return localStorage.getItem(ACTIVE_STYLE_STORAGE_KEY) || 'classic';
        } catch {
            return 'classic';
        }
    });
    const [allStyles, setAllStyles] = useState<StyleWithOwnership[]>([CLASSIC_FALLBACK_STYLE]);
    const [styleImages, setStyleImages] = useState<Map<number, string>>(() => {
        try {
            const initialKey = localStorage.getItem(ACTIVE_STYLE_STORAGE_KEY) || 'classic';
            return styleImagesCache.get(initialKey) || new Map();
        } catch {
            return new Map();
        }
    });
    const [userId, setUserId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSwitching, setIsSwitching] = useState(false);

    // 載入用戶擁有清單與目前啟用風格
    const refreshStyles = useCallback(async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            const uid = user?.id || null;
            setUserId(uid);

            const stylesWithOwnership = await getStylesWithOwnership(uid);
            setAllStyles(stylesWithOwnership);

            let desiredStyleKey = 'classic';
            if (uid) {
                desiredStyleKey = await getActiveStyle(uid);
            } else {
                // 訪客優先用本機選擇，其次採用全站預設（若為免費）
                let localChoice: string | null = null;
                try {
                    localChoice = localStorage.getItem(ACTIVE_STYLE_STORAGE_KEY);
                } catch { /* ignore */ }

                if (localChoice) {
                    desiredStyleKey = localChoice;
                } else {
                    try {
                        const settings = await getSettings();
                        if (settings.active_card_style) {
                            desiredStyleKey = settings.active_card_style;
                        }
                    } catch { /* ignore */ }
                }
            }

            // 驗證目標風格確實為已擁有（防止退款回收或下架後卡在無權限風格）
            const matched = stylesWithOwnership.find((s) => s.style_key === desiredStyleKey);
            const verifiedKey = matched && matched.is_owned ? desiredStyleKey : 'classic';

            setCurrentStyleId(verifiedKey);
            try {
                localStorage.setItem(ACTIVE_STYLE_STORAGE_KEY, verifiedKey);
            } catch { /* ignore */ }
        } catch (err) {
            console.error('[useCardStyle] refreshStyles error:', err);
        }
    }, []);

    // 初始載入 + 監聽登入狀態與全域切換／購買事件
    useEffect(() => {
        refreshStyles();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            const uid = session?.user?.id || null;
            setUserId(uid);
            refreshStyles();
        });

        const handleStyleChanged = (e: Event) => {
            const customEvent = e as CustomEvent<{ styleKey?: string }>;
            const nextKey = customEvent.detail?.styleKey;
            if (nextKey) {
                setCurrentStyleId(nextKey);
            }
        };

        const handleOwnershipChanged = () => {
            refreshStyles();
        };

        window.addEventListener(CARD_STYLE_CHANGED_EVENT, handleStyleChanged);
        window.addEventListener(CARD_STYLE_OWNERSHIP_CHANGED_EVENT, handleOwnershipChanged);

        return () => {
            subscription.unsubscribe();
            window.removeEventListener(CARD_STYLE_CHANGED_EVENT, handleStyleChanged);
            window.removeEventListener(CARD_STYLE_OWNERSHIP_CHANGED_EVENT, handleOwnershipChanged);
        };
    }, [refreshStyles]);

    // 當 currentStyleId 變化時載入對應風格圖片
    useEffect(() => {
        let active = true;

        const loadImages = async () => {
            if (currentStyleId === 'classic') {
                if (active) {
                    setStyleImages(new Map());
                    setIsLoading(false);
                }
                return;
            }

            const cached = styleImagesCache.get(currentStyleId);
            if (cached && cached.size > 0) {
                if (active) {
                    setStyleImages(cached);
                    setIsLoading(false);
                }
                return;
            }

            setIsLoading(true);
            const images = await loadStyleImagesCached(currentStyleId);
            if (active) {
                setStyleImages(images);
                setIsLoading(false);
                preloadKeyImages(images);
            }
        };

        loadImages();
        return () => { active = false; };
    }, [currentStyleId]);

    // 切換牌面（驗證擁有權 → 預載圖片 → 寫入 DB + localStorage → 通知所有元件）
    const switchStyle = useCallback(async (styleKey: string): Promise<boolean> => {
        if (!styleKey) return false;
        if (styleKey === currentStyleId) return true;

        setIsSwitching(true);
        try {
            // 先在背景拉取圖片清單，切換畫面時幾乎零延遲
            if (styleKey !== 'classic') {
                const imgs = await loadStyleImagesCached(styleKey);
                preloadKeyImages(imgs);
            }

            const ok = await setActiveStyle(userId, styleKey);
            if (ok) {
                setCurrentStyleId(styleKey);
            }
            return ok;
        } finally {
            setIsSwitching(false);
        }
    }, [currentStyleId, userId]);

    // 取得牌面圖片 URL（經典風格回傳 null，讓元件使用預設本地 /card01/*.webp）
    const getCardImageUrl = useCallback((cardIndex: number): string | null => {
        if (currentStyleId === 'classic') {
            return null;
        }
        return styleImages.get(cardIndex) || null;
    }, [currentStyleId, styleImages]);

    // 取得牌背圖片 URL
    const getBackImageUrl = useCallback((): string | null => {
        if (currentStyleId === 'classic') {
            return null;
        }
        return styleImages.get(-1) || null;
    }, [currentStyleId, styleImages]);

    const ownedStyles = useMemo(
        () => allStyles.filter((s) => s.is_owned),
        [allStyles]
    );

    const currentStyle = useMemo(
        () => allStyles.find((s) => s.style_key === currentStyleId) || CLASSIC_FALLBACK_STYLE,
        [allStyles, currentStyleId]
    );

    return {
        currentStyleId,
        currentStyle,
        allStyles,
        ownedStyles,
        switchStyle,
        refreshStyles,
        getCardImageUrl,
        getBackImageUrl,
        styleImages,
        isLoading,
        isSwitching,
    };
}
