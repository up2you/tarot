/**
 * 我的牌組快速切換器（My Decks Quick Switcher）
 * 讓已購買／擁有牌面的用戶在 App 任意畫面一鍵自由切換塔羅牌面與牌背
 */

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    StyleWithOwnership,
    getLocalizedStyleName,
    resolveStyleBackUrl,
    resolveStylePreviewUrl,
} from '../services/cardStyleService';
import { useToast } from './Toast';

interface CardStyleSelectorProps {
    currentStyle: string;
    ownedStyles: StyleWithOwnership[];
    totalShopCount?: number;
    isSwitching?: boolean;
    onSelect: (styleKey: string) => Promise<boolean> | boolean | void;
    onOpenShop?: () => void;
    onClose: () => void;
}

const CardStyleSelector: React.FC<CardStyleSelectorProps> = ({
    currentStyle,
    ownedStyles,
    totalShopCount = 0,
    isSwitching = false,
    onSelect,
    onOpenShop,
    onClose,
}) => {
    const { t, i18n } = useTranslation();
    const toast = useToast();
    const [pendingKey, setPendingKey] = useState<string | null>(null);
    const isChinese = i18n.language === 'zh-TW' || i18n.language === 'zh-CN';

    const moreAvailableCount = Math.max(0, totalShopCount - ownedStyles.length);

    const handleSelect = async (style: StyleWithOwnership) => {
        if (pendingKey || isSwitching) return;
        if (style.style_key === currentStyle) {
            onClose();
            return;
        }

        setPendingKey(style.style_key);
        try {
            const res = await onSelect(style.style_key);
            if (res !== false) {
                const name = getLocalizedStyleName(style, i18n.language);
                toast.success(
                    t('card_style_shop.switched_to', {
                        name,
                        defaultValue: isChinese ? `已切換至「${name}」牌組` : `Switched to "${name}" deck`,
                    })
                );
                onClose();
            } else {
                toast.error(
                    isChinese ? '切換牌面失敗，請稍後再試' : 'Failed to switch deck. Please try again.'
                );
            }
        } finally {
            setPendingKey(null);
        }
    };

    return (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4">
            {/* 背景遮罩 */}
            <div
                className="absolute inset-0 bg-black/80 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* 切換面板 */}
            <div className="relative bg-[#0e0a12] border border-[#d4af37]/35 rounded-t-3xl sm:rounded-3xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.9)] animate-fade-up">
                {/* Header */}
                <div className="p-5 sm:p-6 border-b border-[#d4af37]/20 flex items-center justify-between bg-gradient-to-r from-[#d4af37]/10 via-transparent to-purple-900/15">
                    <div>
                        <h2 className="text-xl sm:text-2xl font-cinzel font-bold text-[#f3e5ab] flex items-center gap-2">
                            <span>🎴</span>
                            <span>
                                {t('card_style_shop.quick_switcher_title', {
                                    defaultValue: isChinese ? '切換我的塔羅牌組' : 'Switch My Tarot Deck',
                                })}
                            </span>
                        </h2>
                        <p className="text-[#d4af37]/65 text-xs sm:text-sm mt-1">
                            {t('card_style_shop.quick_switcher_subtitle', {
                                count: ownedStyles.length,
                                defaultValue: isChinese
                                    ? `已擁有 ${ownedStyles.length} 款牌組 · 點擊即可即時套用至所有牌面與牌背`
                                    : `${ownedStyles.length} owned decks · Tap any deck to apply instantly`,
                            })}
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        aria-label="關閉"
                        className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 text-[#d4af37]/70 hover:text-[#f3e5ab] flex items-center justify-center text-lg transition-colors"
                    >
                        ✕
                    </button>
                </div>

                {/* 已擁有牌組清單 */}
                <div className="p-5 sm:p-6 overflow-y-auto flex-1 custom-scrollbar">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        {ownedStyles.map((style) => {
                            const isSelected = style.style_key === currentStyle;
                            const isBusy = pendingKey === style.style_key;
                            const displayName = getLocalizedStyleName(style, i18n.language);
                            const previewUrl = resolveStylePreviewUrl(style);
                            const backUrl = resolveStyleBackUrl(style.style_key);
                            const accent = style.primary_color || '#d4af37';

                            return (
                                <button
                                    key={style.style_key}
                                    type="button"
                                    onClick={() => handleSelect(style)}
                                    disabled={isBusy || isSwitching}
                                    className={`group relative rounded-2xl overflow-hidden border-2 transition-all text-left bg-gray-900/90 flex flex-col ${
                                        isSelected
                                            ? 'border-[#d4af37] shadow-[0_0_24px_rgba(212,175,55,0.28)] scale-[1.01]'
                                            : 'border-gray-700/80 hover:border-[#d4af37]/60 hover:-translate-y-0.5'
                                    } disabled:opacity-60`}
                                >
                                    {/* 封面 + 右下角牌背縮圖 */}
                                    <div
                                        className="relative aspect-[3/4] w-full overflow-hidden bg-gray-800"
                                        style={{
                                            background: `linear-gradient(135deg, ${accent}25, #111827)`,
                                        }}
                                    >
                                        <img
                                            src={previewUrl}
                                            alt={displayName}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                            loading="lazy"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

                                        {/* 牌背小縮圖預覽 */}
                                        <div
                                            className="absolute bottom-2 right-2 w-9 h-14 rounded-md overflow-hidden border border-[#d4af37]/70 shadow-lg bg-black/70"
                                            title={isChinese ? '牌背預覽' : 'Card back'}
                                        >
                                            <img
                                                src={backUrl}
                                                alt="back"
                                                className="w-full h-full object-cover"
                                                loading="lazy"
                                            />
                                        </div>

                                        {/* 狀態徽章 */}
                                        {isSelected ? (
                                            <div className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full bg-[#d4af37] text-black text-[11px] font-bold shadow">
                                                ✓ {t('card_style_shop.in_use')}
                                            </div>
                                        ) : (
                                            <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 border border-white/15 text-gray-200 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity">
                                                {isBusy
                                                    ? (isChinese ? '切換中...' : 'Switching...')
                                                    : t('card_style_shop.use_now')}
                                            </div>
                                        )}
                                    </div>

                                    {/* 風格資訊 */}
                                    <div className="p-3 flex-1 flex flex-col justify-between">
                                        <div>
                                            <p className="text-white font-bold text-sm truncate">
                                                {displayName}
                                            </p>
                                            {isChinese && style.name_en && style.name_en !== displayName && (
                                                <p className="text-gray-400 text-[11px] truncate mt-0.5">
                                                    {style.name_en}
                                                </p>
                                            )}
                                        </div>
                                        <div className="mt-2 flex items-center justify-between">
                                            <span className="text-[11px] text-emerald-400">
                                                {style.is_free ? t('card_style_shop.free') : t('card_style_shop.owned')}
                                            </span>
                                            {isBusy && (
                                                <span className="w-3.5 h-3.5 border-2 border-[#d4af37]/30 border-t-[#d4af37] rounded-full animate-spin" />
                                            )}
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Footer：前往牌面商店解鎖更多 */}
                <div className="p-4 sm:p-5 border-t border-[#d4af37]/20 bg-black/40 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <p className="text-[#d4af37]/70 text-xs sm:text-sm text-center sm:text-left">
                        {moreAvailableCount > 0
                            ? t('card_style_shop.more_decks_in_shop', {
                                  count: moreAvailableCount,
                                  defaultValue: isChinese
                                      ? `✨ 商店內還有 ${moreAvailableCount} 款精選花樣牌面等待收藏`
                                      : `✨ ${moreAvailableCount} more exclusive decks available in the Shop`,
                              })
                            : t('card_style_shop.explore_shop_hint', {
                                  defaultValue: isChinese
                                      ? '✨ 一次購買永久收藏，隨時自由切換使用'
                                      : '✨ Buy once, keep forever — switch decks anytime',
                              })}
                    </p>
                    {onOpenShop && (
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onOpenShop();
                            }}
                            className="shrink-0 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#d4af37] to-amber-400 text-black font-bold text-xs sm:text-sm hover:brightness-110 active:scale-95 transition-all shadow-lg"
                        >
                            🛍️ {t('card_style_shop.visit_shop', { defaultValue: isChinese ? '前往牌面商店' : 'Open Deck Shop' })}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CardStyleSelector;
