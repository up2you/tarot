/**
 * 牌陣選擇器
 * 清晰雙層架構（零名稱歧義、零重複分類）：
 *   1. 經典通用牌陣（4 款直接呈現：今日指引、時間之流、凱爾特十字、年度運勢，一律採用統一正式名稱）
 *   2. 依主題探索專屬牌陣（5 大生活主題：感情、事業、財運、自我、人際；移除重複的「通用」分類）
 */

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SPREAD_CATEGORIES, SPREADS, getSpreadsByCategory } from '../constants';
import { SpreadCategory } from '../types';
import { useToast } from './Toast';

interface SpreadSelectorProps {
    isVip: boolean;
    selectedSpreadId?: string | null;
    onSelectSpread: (spreadId: string) => void;
    onRequireUpgrade?: () => void;
    onBack: () => void;
}

const CLASSIC_SPREAD_META: { id: string; spread: typeof SPREADS[keyof typeof SPREADS]; icon: string; featured?: boolean }[] = [
    { id: 'single_card', spread: SPREADS.SINGLE_CARD, icon: '🃏' },
    { id: 'three_card', spread: SPREADS.THREE_CARD, icon: '🌟', featured: true },
    { id: 'celtic_cross', spread: SPREADS.CELTIC_CROSS, icon: '🔮' },
    { id: 'yearly', spread: SPREADS.YEARLY, icon: '📅' },
];

const SpreadSelector: React.FC<SpreadSelectorProps> = ({
    isVip,
    selectedSpreadId,
    onSelectSpread,
    onRequireUpgrade,
    onBack,
}) => {
    const { t, i18n } = useTranslation(['ui', 'spreads']);
    const toast = useToast();
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

    const isZhTW = i18n.language === 'zh-TW';
    const isZhCN = i18n.language === 'zh-CN';
    const isJa = i18n.language?.startsWith('ja');
    const isKo = i18n.language?.startsWith('ko');

    const classicSectionTitle = isZhTW
        ? '經典通用牌陣'
        : isZhCN
            ? '经典通用牌阵'
            : isJa
                ? '定番・汎用スプレッド'
                : isKo
                    ? '클래식 범용 스프레드'
                    : 'Classic Spreads';

    const classicSectionHint = isZhTW
        ? '任何問題皆適用，點擊即可切換'
        : isZhCN
            ? '任何问题皆适用，点击即可切换'
            : isJa
                ? 'どんな質問にも対応する基本スプレッド'
                : isKo
                    ? '모든 질문에 어울리는 기본 스프레드'
                    : 'Versatile spreads for any question';

    const topicSectionTitle = isZhTW
        ? '依主題探索專屬牌陣'
        : isZhCN
            ? '按主题探索专属牌阵'
            : isJa
                ? 'テーマ別の専用スプレッド'
                : isKo
                    ? '주제별 전용 스프레드'
                    : 'Browse by Topic';

    const activeBadgeLabel = isZhTW
        ? '目前使用'
        : isZhCN
            ? '当前使用'
            : isJa
                ? '選択中'
                : isKo
                    ? '사용 중'
                    : 'Active';

    const formatSpreadCount = (count: number) => {
        if (isZhTW) return `${count} 個專屬牌陣`;
        if (isZhCN) return `${count} 个专属牌阵`;
        if (isJa) return `${count} 種類のスプレッド`;
        if (isKo) return `${count}개 스프레드`;
        return count === 1 ? '1 Spread' : `${count} Spreads`;
    };

    // 主題分類排除 GENERAL（已完整展開於上方「經典通用牌陣」，避免重複顯示）
    const topicCategories = Object.values(SPREAD_CATEGORIES).filter(
        (cat) => cat.id !== SpreadCategory.GENERAL
    );
    const spreadsInCategory = selectedCategory ? getSpreadsByCategory(selectedCategory) : [];

    const handleSelectCategory = (categoryId: string) => {
        setSelectedCategory(categoryId);
    };

    const handleSelectSpread = (spreadId: string, isSpreadVip: boolean) => {
        if (isSpreadVip && !isVip) {
            toast.info(t('spread_selector.vip_required') || '此牌陣為 VIP／點數專屬，請升級或購買點數解鎖');
            onRequireUpgrade?.();
            return;
        }
        onSelectSpread(spreadId);
    };

    return (
        <div className="relative z-30 w-full max-w-5xl mx-auto pt-16 sm:pt-6 pb-12 px-3 sm:px-6 animate-fade-up">
            {/* 標題區 */}
            <header className="mb-6 sm:mb-10 text-center">
                <h1 className="text-3xl sm:text-5xl md:text-6xl font-cinzel font-black tracking-tighter gold-text-shimmer mb-2 drop-shadow-[0_2px_15px_rgba(212,175,55,0.4)]">
                    {selectedCategory
                        ? t(`spreads:categories.${selectedCategory}`, t('spread_selector.select_spread'))
                        : t('spread_selector.today_question')}
                </h1>
                <p className="text-[10px] sm:text-xs font-cinzel tracking-[0.6em] sm:tracking-[0.8em] text-[#D4AF37]/90 uppercase ml-[0.6em] font-semibold">
                    {selectedCategory ? 'Select Your Spread' : 'Choose Your Path'}
                </p>
            </header>

            {/* 返回按鈕 (置頂層 z-40、具備獨立深底色與光暈邊框，避開遮擋) */}
            <div className="mb-6 flex justify-start">
                <button
                    type="button"
                    onClick={selectedCategory ? () => setSelectedCategory(null) : onBack}
                    className="relative z-40 text-[#F6E7B7] hover:text-[#FFD700] font-cinzel text-xs sm:text-sm font-semibold tracking-widest uppercase flex items-center gap-2 group transition-all duration-300 border-2 border-[#D4AF37]/70 bg-[#160E2A]/95 backdrop-blur-xl px-5 py-2.5 rounded-full hover:bg-[#D4AF37]/25 shadow-[0_4px_20px_rgba(0,0,0,0.8),0_0_15px_rgba(212,175,55,0.3)] active:scale-95 cursor-pointer"
                >
                    <span className="group-hover:-translate-x-1 transition-transform text-base sm:text-lg text-[#FFD700]">←</span>
                    <span>{selectedCategory ? t('spread_selector.back_to_categories') : t('spread_selector.back_to_home')}</span>
                </button>
            </div>

            {/* 第一階段：經典通用牌陣（4 款完整攤開）＋ 5 大主題分類 */}
            {!selectedCategory && (
                <>
                    {/* 區塊 1：經典通用牌陣（使用統一正式牌陣名稱，絕不與首頁顯示不一致） */}
                    <section className="mb-10 relative z-30">
                        <div className="text-center mb-5">
                            <p className="text-xs sm:text-sm font-cinzel tracking-[0.35em] text-[#D4AF37] uppercase font-bold">
                                ✦ {classicSectionTitle} ✦
                            </p>
                            <p className="text-[#9A9AB0] font-serif italic text-xs sm:text-sm mt-1">
                                {classicSectionHint}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                            {CLASSIC_SPREAD_META.map(({ id, spread, icon, featured }) => {
                                const isLocked = spread.isVip && !isVip;
                                const isActive = selectedSpreadId === id;
                                const spreadName = t(`spreads:spreads.${id}.name`, spread.nameZh);
                                const spreadDesc = t(`spreads:spreads.${id}.desc`, spread.description);

                                return (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => handleSelectSpread(id, spread.isVip)}
                                        className={`relative p-4 sm:p-6 text-center bg-[#160E2A]/90 border-2 transition-all duration-300 rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.8)] active:scale-[0.98] cursor-pointer group flex flex-col items-center ${
                                            isActive
                                                ? 'border-[#FFD700] bg-[#D4AF37]/15 shadow-[0_10px_35px_rgba(212,175,55,0.3)]'
                                                : isLocked
                                                    ? 'border-gray-600/50 hover:border-amber-400/60 opacity-85'
                                                    : 'border-[#D4AF37]/45 hover:border-[#FFD700] hover:bg-[#D4AF37]/20 hover:shadow-[0_15px_40px_rgba(0,0,0,0.9),0_0_25px_rgba(212,175,55,0.3)]'
                                        }`}
                                    >
                                        {/* 頂部狀態標籤：目前使用 / 精選 */}
                                        {isActive ? (
                                            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 bg-[#FFD700] rounded-full text-[10px] text-black font-cinzel font-black tracking-wider whitespace-nowrap">
                                                ✓ {activeBadgeLabel}
                                            </span>
                                        ) : featured ? (
                                            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 bg-gradient-to-r from-yellow-600 to-yellow-500 rounded-full text-[10px] text-black font-cinzel font-black tracking-widest whitespace-nowrap">
                                                {t('spread_selector.featured_label')}
                                            </span>
                                        ) : null}

                                        {/* VIP 專屬標籤 */}
                                        {spread.isVip && (
                                            <span className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                                isLocked
                                                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                                    : 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#F6E7B7]'
                                            }`}>
                                                👑 VIP
                                            </span>
                                        )}

                                        <div className="text-3xl sm:text-4xl mb-2.5 mt-1 group-hover:scale-110 transition-transform">
                                            {icon}
                                        </div>
                                        <h3 className="text-base sm:text-lg font-cinzel font-black text-[#F6E7B7] tracking-wider leading-snug">
                                            {spreadName}
                                        </h3>
                                        <p className="text-[#D4AF37]/80 font-cinzel text-xs mt-1">
                                            {t('spread_selector.card_count', { count: spread.positions.length })}
                                        </p>
                                        <p className="text-gray-300 font-lora italic text-xs mt-2.5 leading-relaxed line-clamp-2">
                                            {spreadDesc}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* 區塊 2：依主題探索專屬牌陣（5 大生活主題，不再重複「通用」） */}
                    <section className="relative z-30">
                        <div className="text-center mb-5">
                            <p className="text-xs sm:text-sm font-cinzel tracking-[0.35em] text-[#D4AF37]/85 uppercase font-bold">
                                ✦ {topicSectionTitle} ✦
                            </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                            {topicCategories.map((cat) => {
                                const count = getSpreadsByCategory(cat.id).length;
                                return (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => handleSelectCategory(cat.id)}
                                        className="relative z-30 p-5 sm:p-6 text-center bg-[#160E2A]/90 border-2 border-[#D4AF37]/40 hover:border-[#FFD700] hover:bg-[#D4AF37]/15 transition-all duration-300 rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.8),0_0_15px_rgba(123,77,255,0.12)] hover:shadow-[0_15px_40px_rgba(0,0,0,0.9),0_0_25px_rgba(212,175,55,0.35)] active:scale-95 cursor-pointer group flex flex-col items-center justify-center"
                                    >
                                        <div
                                            className="text-3xl sm:text-4xl mb-2.5 group-hover:scale-110 transition-transform duration-300"
                                            style={{ filter: `drop-shadow(0 0 15px ${cat.color}60)` }}
                                        >
                                            {cat.icon}
                                        </div>
                                        <h3
                                            className="text-base sm:text-xl font-cinzel font-extrabold tracking-widest drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
                                            style={{ color: cat.color }}
                                        >
                                            {t(`spreads:categories.${cat.id}`, cat.name)}
                                        </h3>
                                        <span className="mt-1.5 text-[11px] font-cinzel text-[#D4AF37]/65">
                                            {formatSpreadCount(count)}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                </>
            )}

            {/* 第二階段：選定主題後的專屬牌陣清單 */}
            {selectedCategory && (
                <div className="space-y-4 relative z-30">
                    {spreadsInCategory.length === 0 ? (
                        <div className="text-center py-16 bg-[#160E2A]/80 rounded-2xl border border-[#D4AF37]/30">
                            <p className="text-[#D4AF37]/70 font-lora italic text-base sm:text-lg">{t('spread_selector.no_spreads')}</p>
                        </div>
                    ) : (
                        spreadsInCategory.map((spread) => {
                            const isLocked = spread.isVip && !isVip;
                            const isActive = selectedSpreadId === spread.id;
                            return (
                                <button
                                    key={spread.id}
                                    type="button"
                                    onClick={() => handleSelectSpread(spread.id, spread.isVip)}
                                    className={`relative z-30 w-full p-5 sm:p-8 text-center transition-all duration-300 rounded-2xl bg-[#160E2A]/95 border-2 ${
                                        isActive
                                            ? 'border-[#FFD700] bg-[#D4AF37]/15 shadow-[0_10px_35px_rgba(212,175,55,0.3)]'
                                            : isLocked
                                                ? 'opacity-70 border-gray-600/50 bg-[#120B22]/90'
                                                : 'border-[#D4AF37]/50 hover:border-[#FFD700] hover:bg-[#D4AF37]/20 shadow-[0_10px_30px_rgba(0,0,0,0.8)] hover:shadow-[0_15px_40px_rgba(0,0,0,0.9),0_0_25px_rgba(212,175,55,0.3)] active:scale-[0.99] cursor-pointer'
                                    }`}
                                >
                                    <div className="flex flex-col items-center mb-3">
                                        <h3 className="text-xl sm:text-2xl font-cinzel font-black text-[#F6E7B7] tracking-wider flex items-center gap-2 flex-wrap justify-center">
                                            <span>{t(`spreads:spreads.${spread.id}.name`, spread.nameZh)}</span>
                                            {isActive && (
                                                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#FFD700] text-black font-bold">
                                                    ✓ {activeBadgeLabel}
                                                </span>
                                            )}
                                            {isLocked && (
                                                <span className="text-xs sm:text-sm px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-normal">
                                                    👑 VIP
                                                </span>
                                            )}
                                        </h3>
                                        <span className="text-[#D4AF37]/70 font-cinzel text-xs sm:text-sm mt-1">
                                            {t('spread_selector.card_count', { count: spread.positions.length })}
                                        </span>
                                    </div>
                                    <p className="text-gray-300 font-lora italic text-xs sm:text-sm mb-4 max-w-2xl mx-auto leading-relaxed">
                                        {t(`spreads:spreads.${spread.id}.desc`, spread.description)}
                                    </p>
                                    <div className="flex flex-wrap gap-2 justify-center">
                                        {spread.positions.slice(0, 5).map((pos, idx) => (
                                            <span
                                                key={idx}
                                                className="px-3 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F6E7B7] text-xs font-cinzel"
                                            >
                                                {t(`spreads:positions.${pos.key}`, pos.name)}
                                            </span>
                                        ))}
                                        {spread.positions.length > 5 && (
                                            <span className="px-3 py-1 text-[#D4AF37]/60 text-xs font-cinzel">
                                                +{spread.positions.length - 5}{t('spread_selector.more')}
                                            </span>
                                        )}
                                    </div>
                                </button>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
};

export default SpreadSelector;
