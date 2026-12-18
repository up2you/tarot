import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
    StyleWithOwnership,
    STYLE_CATEGORIES,
    dispatchCardStyleOwnershipChanged,
    getStylesWithOwnership,
    setActiveStyle,
    getActiveStyle,
    formatStylePrice,
    getLocalizedStyleName,
    resolveStyleBackUrl,
    resolveStylePreviewUrl,
    resolveStyleSampleUrls,
} from '../services/cardStyleService';
import { supabase } from '../services/supabaseClient';
import { isNativePlatform } from '../services/mobileService';
import {
    getStyleStoreProductId,
    StoreProductInfo,
    fetchNativeStoreProducts,
    purchaseNativeProduct,
    restoreNativePurchases,
} from '../services/iapService';

interface CardStyleShopProps {
    onStyleChange?: (styleKey: string) => void;
    onRequireLogin?: () => void;
    onClose?: () => void;
}

const CardStyleShop: React.FC<CardStyleShopProps> = ({
    onStyleChange,
    onRequireLogin,
    onClose,
}) => {
    const { t, i18n } = useTranslation();
    const [styles, setStyles] = useState<StyleWithOwnership[]>([]);
    const [activeStyleKey, setActiveStyleKey] = useState('classic');
    const [selectedFilter, setSelectedFilter] = useState<string>('all'); // 'all' | 'owned' | category
    const [previewStyle, setPreviewStyle] = useState<StyleWithOwnership | null>(null);
    const [previewSampleIndex, setPreviewSampleIndex] = useState<number>(0);
    const [previewShowBack, setPreviewShowBack] = useState<boolean>(false);
    const [isLoading, setIsLoading] = useState(true);
    const [switchingKey, setSwitchingKey] = useState<string | null>(null);
    const [purchasingKey, setPurchasingKey] = useState<string | null>(null);
    const [isRestoring, setIsRestoring] = useState(false);
    const [storeProducts, setStoreProducts] = useState<Record<string, StoreProductInfo>>({});
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [userId, setUserId] = useState<string | null>(null);

    const isChinese = i18n.language === 'zh-TW' || i18n.language === 'zh-CN';
    const isJa = i18n.language?.startsWith('ja');
    const isKo = i18n.language?.startsWith('ko');
    const isZhCN = i18n.language === 'zh-CN';
    const isNative = isNativePlatform();

    // 5 語系商店輔助文案（消除非中文語系中的硬編碼中文字與日韓語系殘留英文）
    const L = useMemo(() => {
        if (isZhCN) {
            return {
                activeDeckLabel: '当前使用中牌组',
                activeDeckHint: '点击下方已拥有的牌组即可立即套用至所有占卜与每日卡',
                switchFailed: '切换失败，请确认已拥有此牌组',
                restoring: '正在恢复购买...',
                restoreBtn: '🔄 恢复购买',
                emptyCategory: '此分类目前尚无已上架的牌面风格，敬请期待！',
                cardBackTitle: '牌背设计',
                tapToPreview: '点击翻牌试阅',
                previewBuy: '试阅 / 购买',
                flipHint: '点击翻面预览牌背／牌面',
                flipToFront: '翻看牌面图案',
                flipToBack: '翻看专属牌背',
                closePreview: '关闭预览',
                featArcana: '22 张大阿尔卡纳全套',
                featBack: '专属主题牌背',
                featSwitch: '随时自由切换',
                cardBackShort: '牌背',
                processing: '处理中...',
            };
        }
        if (isChinese) {
            return {
                activeDeckLabel: '目前使用中牌組',
                activeDeckHint: '點擊下方已擁有的牌組即可立即套用至所有占卜與每日卡',
                switchFailed: '切換失敗，請確認已擁有此牌組',
                restoring: '正在恢復購買...',
                restoreBtn: '🔄 恢復購買',
                emptyCategory: '此分類目前尚無已上架的牌面風格，敬請期待！',
                cardBackTitle: '牌背設計',
                tapToPreview: '點擊翻牌試閱',
                previewBuy: '試閱 / 購買',
                flipHint: '點擊翻面預覽牌背／牌面',
                flipToFront: '翻看牌面圖案',
                flipToBack: '翻看專屬牌背',
                closePreview: '關閉預覽',
                featArcana: '22 張大阿爾卡納全套',
                featBack: '專屬主題牌背',
                featSwitch: '隨時自由切換',
                cardBackShort: '牌背',
                processing: '處理中...',
            };
        }
        if (isJa) {
            return {
                activeDeckLabel: '使用中のデッキ',
                activeDeckHint: '所有済みデッキをタップするとすべての占いに即時適用されます',
                switchFailed: '切り替えに失敗しました。所有状態をご確認ください',
                restoring: '購入を復元中...',
                restoreBtn: '🔄 購入を復元',
                emptyCategory: 'このカテゴリーのデッキはまだありません。お楽しみに！',
                cardBackTitle: 'カード裏面デザイン',
                tapToPreview: 'タップしてプレビュー',
                previewBuy: 'プレビュー / 購入',
                flipHint: 'タップして表裏を切り替え',
                flipToFront: '表面を見る',
                flipToBack: '専用裏面を見る',
                closePreview: '閉じる',
                featArcana: '大アルカナ全 22 枚セット',
                featBack: '専用テーマ裏面',
                featSwitch: 'いつでも自由に切替',
                cardBackShort: '裏面',
                processing: '処理中...',
            };
        }
        if (isKo) {
            return {
                activeDeckLabel: '현재 사용 중인 덱',
                activeDeckHint: '보유한 덱을 탭하면 모든 스프레드에 즉시 적용됩니다',
                switchFailed: '전환에 실패했습니다. 보유 여부를 확인해 주세요',
                restoring: '구매 복원 중...',
                restoreBtn: '🔄 구매 복원',
                emptyCategory: '이 카테고리에 등록된 덱이 아직 없습니다.',
                cardBackTitle: '카드 뒷면 디자인',
                tapToPreview: '탭하여 미리보기',
                previewBuy: '미리보기 / 구매',
                flipHint: '탭하여 앞면/뒷면 전환',
                flipToFront: '앞면 보기',
                flipToBack: '전용 뒷면 보기',
                closePreview: '닫기',
                featArcana: '메이저 아르카나 22장 전체',
                featBack: '전용 테마 카드 뒷면',
                featSwitch: '언제든 자유롭게 전환',
                cardBackShort: '뒷면',
                processing: '처리 중...',
            };
        }
        return {
            activeDeckLabel: 'ACTIVE TAROT DECK',
            activeDeckHint: 'Tap any owned deck below to switch instantly across all spreads',
            switchFailed: 'Unable to switch to this deck',
            restoring: 'Restoring...',
            restoreBtn: '🔄 Restore Purchases',
            emptyCategory: 'No decks available in this category yet.',
            cardBackTitle: 'Card Back',
            tapToPreview: 'Tap to preview',
            previewBuy: 'Preview',
            flipHint: 'Click to flip front/back',
            flipToFront: 'Flip to Card Front',
            flipToBack: 'Flip to Card Back',
            closePreview: 'Close preview',
            featArcana: 'All 22 Major Arcana',
            featBack: 'Custom Card Back',
            featSwitch: 'Switch Anytime',
            cardBackShort: 'Card Back',
            processing: 'Processing...',
        };
    }, [isChinese, isZhCN, isJa, isKo]);

    useEffect(() => {
        loadData();
    }, []);

    // 開啟新風格預覽時重置試閱牌與翻面狀態
    useEffect(() => {
        if (previewStyle) {
            setPreviewSampleIndex(0);
            setPreviewShowBack(false);
        }
    }, [previewStyle?.id]);

    const loadData = async () => {
        setIsLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            const uid = user?.id || null;
            setUserId(uid);

            // 登入與訪客皆載入所有已上架風格（讓訪客也能完整瀏覽並試閱所有商品）
            const stylesData = await getStylesWithOwnership(uid);
            setStyles(stylesData);

            // 若預覽 Modal 開著，同步更新其擁有狀態
            setPreviewStyle((prev) => {
                if (!prev) return null;
                return stylesData.find((s) => s.id === prev.id) || prev;
            });

            // 原生 App：向 Google Play / App Store 查詢付費牌面當地幣別實價
            if (isNativePlatform()) {
                const paidItems = stylesData
                    .filter((s) => !s.is_free && Number(s.price) > 0)
                    .map((s) => ({ productId: getStyleStoreProductId(s.style_key), isSubscription: false }));
                if (paidItems.length > 0) {
                    const fetched = await fetchNativeStoreProducts(paidItems);
                    setStoreProducts(fetched);
                }
            }

            const active = await getActiveStyle(uid);
            setActiveStyleKey(active || 'classic');
        } catch (e) {
            console.warn('[CardStyleShop] loadData failed:', e);
        } finally {
            setIsLoading(false);
        }
    };

    const handlePurchase = async (style: StyleWithOwnership) => {
        if (purchasingKey) return;

        // 免費風格直接切換使用
        if (style.is_free || Number(style.price) <= 0 || style.is_owned) {
            await handleSetActive(style);
            return;
        }

        if (!userId) {
            setMessage({ type: 'error', text: t('card_style_shop.please_login') });
            if (onRequireLogin) {
                setTimeout(() => onRequireLogin(), 900);
            }
            return;
        }

        setPurchasingKey(style.style_key);
        try {
            // 📱 原生 App（Google Play / App Store）：走官方內購（RevenueCat）
            if (isNativePlatform()) {
                const productId = getStyleStoreProductId(style.style_key);
                const res = await purchaseNativeProduct(productId, false, userId);
                if (res.success) {
                    setMessage({ type: 'success', text: res.message });
                    dispatchCardStyleOwnershipChanged();
                    setTimeout(() => { loadData(); }, 1800);
                } else if (!res.cancelled) {
                    setMessage({ type: 'error', text: res.message });
                }
                return;
            }

            // Web 版：一律透過伺服器端 /api/ecpay-create 建立簽章訂單（禁止前端直接解鎖）
            const { data: sessionData } = await supabase.auth.getSession();
            const accessToken = sessionData?.session?.access_token;
            if (!accessToken) {
                setMessage({ type: 'error', text: t('card_style_shop.please_login') });
                return;
            }

            const response = await fetch('/api/ecpay-create', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${accessToken}`,
                },
                body: JSON.stringify({
                    itemType: 'card_style',
                    styleId: style.id,
                }),
            });

            const data = await response.json();
            if (!response.ok) {
                setMessage({
                    type: 'error',
                    text: data?.error === 'ECPay not configured'
                        ? t('pricing.payment_not_ready')
                        : (data?.error || t('pricing.purchase_failed')),
                });
                return;
            }

            const form = document.createElement('form');
            form.method = 'POST';
            form.action = data.url;
            form.target = '_blank';
            form.style.display = 'none';

            for (const [key, value] of Object.entries(data.params)) {
                const input = document.createElement('input');
                input.type = 'hidden';
                input.name = key;
                input.value = String(value);
                form.appendChild(input);
            }

            document.body.appendChild(form);
            form.submit();
            document.body.removeChild(form);

            setMessage({ type: 'success', text: t('pricing.redirecting') });
        } catch (err) {
            console.error('[CardStyleShop] checkout error:', err);
            setMessage({ type: 'error', text: t('pricing.purchase_failed') });
        } finally {
            setPurchasingKey(null);
        }
    };

    const handleSetActive = async (style: StyleWithOwnership) => {
        if (switchingKey) return;
        if (style.style_key === activeStyleKey) return;

        setSwitchingKey(style.style_key);
        try {
            const success = await setActiveStyle(userId, style.style_key);
            if (success) {
                setActiveStyleKey(style.style_key);
                if (onStyleChange) {
                    onStyleChange(style.style_key);
                }
                const name = getLocalizedStyleName(style, i18n.language);
                setMessage({
                    type: 'success',
                    text: t('card_style_shop.switched_to', {
                        name,
                        defaultValue: isChinese ? `✓ 已切換至「${name}」牌組` : `✓ Switched to "${name}" deck`,
                    }),
                });
            } else {
                setMessage({
                    type: 'error',
                    text: L.switchFailed,
                });
            }
        } finally {
            setSwitchingKey(null);
        }
    };

    const ownedStyles = useMemo(() => styles.filter((s) => s.is_owned), [styles]);
    const activeStyleObj = useMemo(
        () => styles.find((s) => s.style_key === activeStyleKey) || styles[0] || null,
        [styles, activeStyleKey]
    );

    const filteredStyles = useMemo(() => {
        if (selectedFilter === 'all') return styles;
        if (selectedFilter === 'owned') return ownedStyles;
        return styles.filter((s) => s.category === selectedFilter);
    }, [styles, ownedStyles, selectedFilter]);

    // 計算各分類的風格數量
    const categoryCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        for (const s of styles) {
            if (s.category) counts[s.category] = (counts[s.category] || 0) + 1;
        }
        return counts;
    }, [styles]);

    useEffect(() => {
        if (message) {
            const timer = setTimeout(() => setMessage(null), 3200);
            return () => clearTimeout(timer);
        }
    }, [message]);

    const handleRestore = async () => {
        if (!userId) {
            setMessage({ type: 'error', text: t('card_style_shop.please_login') });
            return;
        }
        setIsRestoring(true);
        try {
            const res = await restoreNativePurchases(userId);
            setMessage({
                type: res.success && res.hasActiveEntitlement ? 'success' : 'error',
                text: res.message,
            });
            if (res.success) {
                dispatchCardStyleOwnershipChanged();
                setTimeout(() => { loadData(); }, 1500);
            }
        } finally {
            setIsRestoring(false);
        }
    };

    const displayStylePrice = (style: StyleWithOwnership): string => {
        if (style.is_free || Number(style.price) <= 0) return t('card_style_shop.free');
        const pid = getStyleStoreProductId(style.style_key);
        if (isNative && storeProducts[pid]) {
            return storeProducts[pid].priceString;
        }
        return formatStylePrice(style);
    };

    const getCategoryName = (key: string, cat: { name_zh: string; name_en: string }) => {
        const i18nKey = `card_style_shop.cat_${key}`;
        const translated = t(i18nKey);
        if (translated !== i18nKey) return translated;
        return isChinese ? cat.name_zh : cat.name_en;
    };

    // 預覽 Modal 中的樣本圖清單
    const previewSamples = useMemo(
        () => (previewStyle ? resolveStyleSampleUrls(previewStyle) : []),
        [previewStyle]
    );

    return (
        <div className="min-h-screen w-full bg-gradient-to-b from-[#08060c] via-purple-950/20 to-[#08060c] py-8 px-4 pt-20 sm:pt-10">
            {/* 浮動提示訊息 */}
            {message && (
                <div
                    className={`fixed top-5 right-5 px-5 py-3 rounded-xl shadow-2xl z-[150] border text-sm font-medium animate-fade-up ${
                        message.type === 'success'
                            ? 'bg-emerald-900/95 border-emerald-400/50 text-emerald-100'
                            : 'bg-red-900/95 border-red-400/50 text-red-100'
                    }`}
                >
                    {message.text}
                </div>
            )}

            <div className="max-w-7xl mx-auto">
                {/* 返回按鈕 */}
                {onClose && (
                    <button
                        onClick={onClose}
                        className="mb-6 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:border-[#d4af37]/50 transition-all text-sm"
                    >
                        <span>←</span> {t('pricing.back')}
                    </button>
                )}

                {/* 標題區塊 */}
                <div className="text-center mb-8">
                    <h1 className="text-3xl sm:text-4xl font-cinzel font-bold text-[#f3e5ab] mb-2">
                        {t('card_style_shop.title')}
                    </h1>
                    <p className="text-gray-400 text-sm sm:text-base">
                        {t('card_style_shop.subtitle', { count: styles.length })}
                    </p>
                    <div className="mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-sm">
                        <span>✨</span>
                        <span>{t('card_style_shop.owned_count', { owned: ownedStyles.length, total: styles.length })}</span>
                    </div>

                    {isNative && (
                        <div className="mt-3">
                            <button
                                type="button"
                                onClick={handleRestore}
                                disabled={isRestoring}
                                className="px-4 py-1.5 rounded-full bg-gray-800/80 border border-gray-600 text-gray-300 hover:text-white text-xs disabled:opacity-50"
                            >
                                {isRestoring ? L.restoring : L.restoreBtn}
                            </button>
                        </div>
                    )}
                </div>

                {/* 我的牌組快速切換列（隨時一鍵切換已擁有的牌組） */}
                {!isLoading && ownedStyles.length > 0 && (
                    <div className="mb-8 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#d4af37]/10 via-gray-900/90 to-purple-900/15 border border-[#d4af37]/30">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                            <div className="flex items-center gap-3">
                                {activeStyleObj && (
                                    <img
                                        src={resolveStylePreviewUrl(activeStyleObj)}
                                        alt={getLocalizedStyleName(activeStyleObj, i18n.language)}
                                        className="w-10 h-14 rounded-lg object-cover border border-[#d4af37]/60 shadow"
                                    />
                                )}
                                <div>
                                    <p className="text-[11px] uppercase tracking-widest text-[#d4af37]/70 font-cinzel">
                                        {L.activeDeckLabel}
                                    </p>
                                    <p className="text-white font-bold text-base sm:text-lg">
                                        {activeStyleObj ? getLocalizedStyleName(activeStyleObj, i18n.language) : 'Classic'}
                                    </p>
                                </div>
                            </div>
                            <p className="text-xs text-gray-400">
                                {L.activeDeckHint}
                            </p>
                        </div>

                        <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar">
                            {ownedStyles.map((style) => {
                                const isActive = style.style_key === activeStyleKey;
                                const isBusy = switchingKey === style.style_key;
                                return (
                                    <button
                                        key={style.style_key}
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleSetActive(style)}
                                        className={`shrink-0 flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full border transition-all text-xs sm:text-sm ${
                                            isActive
                                                ? 'bg-[#d4af37] text-black border-[#d4af37] font-bold shadow-md'
                                                : 'bg-gray-900/80 text-gray-200 border-gray-700 hover:border-[#d4af37]/60'
                                        }`}
                                    >
                                        <img
                                            src={resolveStylePreviewUrl(style)}
                                            alt=""
                                            className="w-6 h-8 rounded-md object-cover"
                                        />
                                        <span>{getLocalizedStyleName(style, i18n.language)}</span>
                                        {isActive && <span>✓</span>}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* 分類篩選列 */}
                <div className="flex flex-wrap justify-center gap-2 mb-8">
                    <button
                        onClick={() => setSelectedFilter('all')}
                        className={`px-4 py-2 rounded-full text-sm transition-all ${
                            selectedFilter === 'all'
                                ? 'bg-[#d4af37] text-black font-bold shadow'
                                : 'bg-gray-800/90 text-gray-300 hover:bg-gray-700 border border-gray-700'
                        }`}
                    >
                        {t('card_style_shop.all')} ({styles.length})
                    </button>

                    <button
                        onClick={() => setSelectedFilter('owned')}
                        className={`px-4 py-2 rounded-full text-sm transition-all ${
                            selectedFilter === 'owned'
                                ? 'bg-emerald-500 text-black font-bold shadow'
                                : 'bg-gray-800/90 text-emerald-300 hover:bg-gray-700 border border-emerald-500/30'
                        }`}
                    >
                        ✨ {t('card_style_shop.my_decks', { defaultValue: isChinese ? '我的牌組' : 'My Decks' })} ({ownedStyles.length})
                    </button>

                    {Object.entries(STYLE_CATEGORIES).map(([key, cat]) => {
                        const count = categoryCounts[key] || 0;
                        if (count === 0) return null;
                        return (
                            <button
                                key={key}
                                onClick={() => setSelectedFilter(key)}
                                className={`px-4 py-2 rounded-full text-sm transition-all ${
                                    selectedFilter === key
                                        ? 'bg-[#d4af37] text-black font-bold shadow'
                                        : 'bg-gray-800/90 text-gray-300 hover:bg-gray-700 border border-gray-700'
                                }`}
                            >
                                {cat.icon} {getCategoryName(key, cat)} ({count})
                            </button>
                        );
                    })}
                </div>

                {/* 風格網格列表 */}
                {isLoading ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                        {[...Array(8)].map((_, i) => (
                            <div key={i} className="bg-gray-800/70 rounded-2xl aspect-[2/3] animate-pulse" />
                        ))}
                    </div>
                ) : filteredStyles.length === 0 ? (
                    <div className="text-center py-16 bg-gray-900/50 rounded-2xl border border-gray-800">
                        <div className="text-5xl mb-3">🎴</div>
                        <p className="text-gray-400">
                            {L.emptyCategory}
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                        {filteredStyles.map((style) => {
                            const displayName = getLocalizedStyleName(style, i18n.language);
                            // 僅在中文模式下附帶英文副標；英文／日文／韓文模式絕不顯示中文副標
                            const subName = isChinese && style.name_en && style.name_en !== displayName ? style.name_en : null;
                            const isActive = activeStyleKey === style.style_key;
                            const isBusy = switchingKey === style.style_key || purchasingKey === style.style_key;
                            const previewUrl = resolveStylePreviewUrl(style);
                            const backUrl = resolveStyleBackUrl(style.style_key);
                            const hasDiscount = !style.is_free && style.original_price && Number(style.original_price) > Number(style.price);
                            const discountPercent = hasDiscount
                                ? Math.round((1 - Number(style.price) / Number(style.original_price)) * 100)
                                : 0;

                            return (
                                <div
                                    key={style.id}
                                    onClick={() => setPreviewStyle(style)}
                                    className={`group relative bg-gray-900/90 rounded-2xl overflow-hidden border-2 transition-all cursor-pointer flex flex-col hover:-translate-y-1 ${
                                        isActive
                                            ? 'border-[#d4af37] shadow-[0_0_28px_rgba(212,175,55,0.22)]'
                                            : style.is_owned
                                                ? 'border-emerald-500/45 hover:border-emerald-400'
                                                : 'border-gray-800 hover:border-[#d4af37]/60'
                                    }`}
                                >
                                    {/* 右上角標籤 */}
                                    <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1 z-10">
                                        {style.is_featured && (
                                            <span className="bg-amber-500 text-black text-[11px] font-bold px-2 py-0.5 rounded-full shadow">
                                                ★ {t('card_style_shop.featured')}
                                            </span>
                                        )}
                                        {style.is_new && (
                                            <span className="bg-blue-500 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow">
                                                {t('card_style_shop.new')}
                                            </span>
                                        )}
                                        {hasDiscount && discountPercent > 0 && !style.is_owned && (
                                            <span className="bg-rose-600 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow">
                                                -{discountPercent}%
                                            </span>
                                        )}
                                        {style.is_free && (
                                            <span className="bg-emerald-500 text-black text-[11px] font-bold px-2 py-0.5 rounded-full shadow">
                                                {t('card_style_shop.free')}
                                            </span>
                                        )}
                                    </div>

                                    {/* 左上角使用中徽章 */}
                                    {isActive && (
                                        <div className="absolute top-2.5 left-2.5 bg-[#d4af37] text-black text-[11px] font-bold px-2.5 py-0.5 rounded-full z-10 shadow">
                                            ✓ {t('card_style_shop.in_use')}
                                        </div>
                                    )}

                                    {/* 2:3 塔羅牌封面圖 + 右下角牌背縮圖 */}
                                    <div
                                        className="relative aspect-[3/4] w-full overflow-hidden bg-gray-800"
                                        style={{
                                            background: `linear-gradient(135deg, ${style.primary_color || '#d4af37'}22, #111827)`,
                                        }}
                                    >
                                        <img
                                            src={previewUrl}
                                            alt={displayName}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                            loading="lazy"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/15" />

                                        {/* 牌背縮圖 */}
                                        <div
                                            className="absolute bottom-2.5 right-2.5 w-10 h-15 rounded-md overflow-hidden border border-[#d4af37]/75 shadow-lg bg-black/70"
                                            title={L.cardBackTitle}
                                        >
                                            <img
                                                src={backUrl}
                                                alt="back"
                                                className="w-full h-full object-cover"
                                                loading="lazy"
                                            />
                                        </div>

                                        {/* 試閱提示 */}
                                        <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/65 text-[10px] text-gray-200 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity">
                                            👁️ {L.tapToPreview}
                                        </div>
                                    </div>

                                    {/* 資訊與一鍵操作按鈕 */}
                                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                                        <div>
                                            <h3 className="text-white font-bold text-sm sm:text-base truncate">
                                                {displayName}
                                            </h3>
                                            {subName && (
                                                <p className="text-gray-400 text-xs truncate mt-0.5">{subName}</p>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-800">
                                            {style.is_owned ? (
                                                isActive ? (
                                                    <span className="w-full text-center py-1.5 rounded-lg bg-[#d4af37]/15 text-[#f3e5ab] text-xs font-bold">
                                                        ✓ {t('card_style_shop.in_use')}
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleSetActive(style);
                                                        }}
                                                        className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors disabled:opacity-50"
                                                    >
                                                        {isBusy ? '...' : t('card_style_shop.use_now')}
                                                    </button>
                                                )
                                            ) : (
                                                <>
                                                    <div className="min-w-0">
                                                        {hasDiscount && !isNative && (
                                                            <span className="block text-[10px] text-gray-500 line-through">
                                                                NT$ {Number(style.original_price).toLocaleString()}
                                                            </span>
                                                        )}
                                                        <span className="text-amber-400 font-bold text-sm">
                                                            {displayStylePrice(style)}
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setPreviewStyle(style);
                                                        }}
                                                        className="shrink-0 px-3 py-1.5 rounded-lg bg-[#d4af37]/20 hover:bg-[#d4af37] text-[#f3e5ab] hover:text-black border border-[#d4af37]/40 text-xs font-bold transition-colors"
                                                    >
                                                        {L.previewBuy}
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* 互動翻牌試閱 Modal */}
                {previewStyle && (
                    <div
                        className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center z-[130] p-4"
                        onClick={() => setPreviewStyle(null)}
                    >
                        <div
                            className="bg-[#120e18] border border-[#d4af37]/35 rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-[0_24px_80px_rgba(0,0,0,0.95)] custom-scrollbar"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="grid grid-cols-1 md:grid-cols-2">
                                {/* 左側：互動 3D 翻牌預覽區 */}
                                <div
                                    className="p-6 flex flex-col items-center justify-center relative border-b md:border-b-0 md:border-r border-gray-800"
                                    style={{
                                        background: `radial-gradient(circle at center, ${previewStyle.primary_color || '#d4af37'}25 0%, #0a080f 75%)`,
                                    }}
                                >
                                    <div
                                        onClick={() => setPreviewShowBack((prev) => !prev)}
                                        className="relative w-52 h-80 sm:w-56 sm:h-[22rem] cursor-pointer select-none perspective-3000"
                                        title={L.flipHint}
                                    >
                                        <div
                                            className={`card-inner ${!previewShowBack ? 'card-flipped' : ''} shadow-[0_20px_50px_rgba(0,0,0,0.85)]`}
                                        >
                                            {/* 牌背 */}
                                            <div className="card-face card-back-side rounded-2xl overflow-hidden border-2 border-[#d4af37]/60">
                                                <img
                                                    src={resolveStyleBackUrl(previewStyle.style_key)}
                                                    alt="Card Back"
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                            {/* 牌面 */}
                                            <div className="card-face card-front-side rounded-2xl overflow-hidden border-2 border-[#d4af37]/60">
                                                <img
                                                    src={previewSamples[previewSampleIndex] || resolveStylePreviewUrl(previewStyle)}
                                                    alt={getLocalizedStyleName(previewStyle, i18n.language)}
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setPreviewShowBack((prev) => !prev)}
                                        className="mt-4 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[#f3e5ab] text-xs border border-[#d4af37]/30 transition-colors"
                                    >
                                        🔄 {previewShowBack ? L.flipToFront : L.flipToBack}
                                    </button>
                                </div>

                                {/* 右側：資訊、樣本選單與購買／切換 */}
                                <div className="p-6 flex flex-col justify-between">
                                    <div>
                                        <div className="flex items-start justify-between gap-2 mb-3">
                                            <div>
                                                <h2 className="text-2xl font-cinzel font-bold text-[#f3e5ab]">
                                                    {getLocalizedStyleName(previewStyle, i18n.language)}
                                                </h2>
                                                {isChinese && previewStyle.name_en && (
                                                    <p className="text-gray-400 text-sm">
                                                        {previewStyle.name_en}
                                                    </p>
                                                )}
                                            </div>
                                            <button
                                                onClick={() => setPreviewStyle(null)}
                                                aria-label={L.closePreview}
                                                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-gray-400 hover:text-white flex items-center justify-center text-lg"
                                            >
                                                ✕
                                            </button>
                                        </div>

                                        {/* 簡介（非中文語系僅顯示英文簡介，不回退中文避免洩漏） */}
                                        {(isChinese ? previewStyle.description_zh : previewStyle.description_en) && (
                                            <p className="text-gray-300 text-sm leading-relaxed mb-4">
                                                {isChinese ? previewStyle.description_zh : previewStyle.description_en}
                                            </p>
                                        )}

                                        {/* 內容包含說明 */}
                                        <div className="flex flex-wrap gap-2 mb-4 text-[11px]">
                                            <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-gray-300">
                                                🎴 {L.featArcana}
                                            </span>
                                            <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-gray-300">
                                                🔮 {L.featBack}
                                            </span>
                                            <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-gray-300">
                                                ♾️ {L.featSwitch}
                                            </span>
                                        </div>

                                        {/* 樣本牌卡切換縮圖 */}
                                        {previewSamples.length > 0 && (
                                            <div className="mb-5">
                                                <h4 className="text-gray-300 text-xs font-bold uppercase tracking-wider mb-2">
                                                    {t('card_style_shop.sample_preview')} ({previewSamples.length})
                                                </h4>
                                                <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
                                                    {previewSamples.map((url, idx) => (
                                                        <button
                                                            key={idx}
                                                            type="button"
                                                            onClick={() => {
                                                                setPreviewSampleIndex(idx);
                                                                setPreviewShowBack(false);
                                                            }}
                                                            className={`shrink-0 w-14 h-22 rounded-lg overflow-hidden border-2 transition-all ${
                                                                !previewShowBack && previewSampleIndex === idx
                                                                    ? 'border-[#d4af37] scale-105 shadow-md'
                                                                    : 'border-gray-700 opacity-75 hover:opacity-100'
                                                            }`}
                                                        >
                                                            <img
                                                                src={url}
                                                                alt={t('card_style_shop.sample_label', { index: idx + 1 })}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        </button>
                                                    ))}
                                                    {/* 牌背快速縮圖 */}
                                                    <button
                                                        type="button"
                                                        onClick={() => setPreviewShowBack(true)}
                                                        className={`shrink-0 w-14 h-22 rounded-lg overflow-hidden border-2 transition-all ${
                                                            previewShowBack
                                                                ? 'border-[#d4af37] scale-105 shadow-md'
                                                                : 'border-gray-700 opacity-75 hover:opacity-100'
                                                        }`}
                                                        title={L.cardBackShort}
                                                    >
                                                        <img
                                                            src={resolveStyleBackUrl(previewStyle.style_key)}
                                                            alt="back"
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* 價格與主要操作按鈕 */}
                                    <div className="pt-4 border-t border-gray-800">
                                        <div className="flex items-center justify-between gap-3">
                                            <div>
                                                {previewStyle.original_price && !previewStyle.is_free && !isNative && (
                                                    <span className="text-gray-500 text-sm line-through mr-2">
                                                        NT$ {Number(previewStyle.original_price).toLocaleString()}
                                                    </span>
                                                )}
                                                <span className="text-2xl font-bold text-amber-400">
                                                    {displayStylePrice(previewStyle)}
                                                </span>
                                                {!previewStyle.is_free && (
                                                    <p className="text-gray-400 text-xs mt-0.5">
                                                        {t('card_style_shop.buy_once')}
                                                    </p>
                                                )}
                                            </div>

                                            <div className="flex gap-2">
                                                {previewStyle.is_owned ? (
                                                    activeStyleKey === previewStyle.style_key ? (
                                                        <button
                                                            disabled
                                                            className="px-5 py-2.5 bg-[#d4af37]/20 border border-[#d4af37]/40 text-[#f3e5ab] rounded-xl font-bold text-sm cursor-default"
                                                        >
                                                            ✓ {t('card_style_shop.in_use')}
                                                        </button>
                                                    ) : (
                                                        <button
                                                            disabled={switchingKey === previewStyle.style_key}
                                                            onClick={async () => {
                                                                await handleSetActive(previewStyle);
                                                                setPreviewStyle(null);
                                                            }}
                                                            className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold rounded-xl text-sm transition-colors disabled:opacity-50"
                                                        >
                                                            {switchingKey === previewStyle.style_key
                                                                ? '...'
                                                                : t('card_style_shop.use_now')}
                                                        </button>
                                                    )
                                                ) : (
                                                    <button
                                                        disabled={purchasingKey === previewStyle.style_key}
                                                        onClick={() => handlePurchase(previewStyle)}
                                                        className="px-6 py-2.5 bg-gradient-to-r from-[#d4af37] to-amber-400 hover:brightness-110 text-black font-bold rounded-xl text-sm transition-all shadow-lg disabled:opacity-50"
                                                    >
                                                        {purchasingKey === previewStyle.style_key
                                                            ? L.processing
                                                            : t('card_style_shop.buy_unlock')}
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {previewStyle.purchase_count > 0 && (
                                            <p className="text-gray-500 text-xs mt-3 text-center">
                                                {t('card_style_shop.purchased_count', { count: previewStyle.purchase_count })}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 底部說明 */}
                <div className="mt-12 text-center text-gray-500 text-sm">
                    <p>{t('card_style_shop.footer_note1')}</p>
                    <p className="mt-1">{t('card_style_shop.footer_note2')}</p>
                </div>
            </div>
        </div>
    );
};

export default CardStyleShop;
