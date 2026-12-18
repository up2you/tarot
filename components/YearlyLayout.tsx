/**
 * 年度運勢牌陣佈局
 * 12張牌代表12個月，3x4 網格佈局（支援 5 語系自動切換）
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import TarotCard from './TarotCard';
import { CardReading } from '../types';

interface YearlyLayoutProps {
    spread: (CardReading & { aiImage?: string })[];
    isFlipped: boolean[];
    onFlipCard: (index: number) => void;
    onFlipAll?: () => void;
    cardBackImage: string;
    showCardNameLabel?: boolean;
}

const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] as const;
const MONTH_FALLBACKS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];

const YearlyLayout: React.FC<YearlyLayoutProps> = ({
    spread,
    isFlipped,
    onFlipCard,
    onFlipAll,
    cardBackImage,
    showCardNameLabel = true,
}) => {
    const { t, i18n } = useTranslation(['ui', 'cards', 'spreads']);

    if (spread.length !== 12) {
        return <div className="text-[#d4af37]/60">{t('main.invalid_spread', '牌陣數量不正確')}</div>;
    }

    const flippedCount = isFlipped.filter(Boolean).length;
    const allFlipped = flippedCount === spread.length;
    const isChinese = i18n.language === 'zh-TW' || i18n.language === 'zh-CN';
    const revealAllLabel = isChinese ? '✦ 一鍵翻開所有月份' : '✦ Reveal All 12 Months';

    return (
        <div className="w-full max-w-6xl mx-auto">
            <div className="text-center mb-8">
                <h3 className="text-2xl font-cinzel font-black text-[#d4af37] tracking-widest mb-2">
                    {t('spreads:spreads.yearly.name', '年度運勢')}
                </h3>
                <p className="text-[#d4af37]/40 font-lora italic text-sm">
                    {t('spreads:spreads.yearly.desc', '12個月預測')}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
                    <span className="px-3.5 py-1.5 rounded-full bg-black/50 border border-[#d4af37]/30 text-[#f3e5ab] font-cinzel text-xs tracking-widest">
                        {t('main.reading_count_out_of', { count: flippedCount, total: 12 })}
                    </span>
                    {!allFlipped && onFlipAll && (
                        <button
                            type="button"
                            onClick={onFlipAll}
                            className="px-4 py-1.5 rounded-full bg-[#d4af37]/15 hover:bg-[#d4af37]/25 border border-[#d4af37]/50 text-[#f3e5ab] font-cinzel text-xs tracking-wider transition-all active:scale-95 cursor-pointer"
                        >
                            {revealAllLabel}
                        </button>
                    )}
                </div>
            </div>

            {/* 3x4 網格：每行 4 個月 */}
            <div className="grid grid-cols-3 md:grid-cols-4 gap-4 md:gap-6">
                {spread.map((s, idx) => {
                    const monthLabel = t(`spreads:positions.${MONTH_KEYS[idx]}`, MONTH_FALLBACKS[idx]);
                    const localizedCardName = t(`cards:cards.${s.card.id}.name`, s.card.nameZh);
                    return (
                        <div
                            key={idx}
                            className="flex flex-col items-center animate-deal-card"
                            style={{ animationDelay: `${idx * 0.1}s` }}
                        >
                            {/* 月份標籤 */}
                            <div className="mb-2 px-3 py-1 rounded-full bg-[#d4af37]/10">
                                <p className="text-[#d4af37] font-cinzel text-xs font-black tracking-wider">
                                    {monthLabel}
                                </p>
                            </div>

                            <TarotCard
                                card={{ ...s.card, nameZh: localizedCardName, image: s.aiImage || s.card.image }}
                                isFlipped={isFlipped[idx]}
                                isReversed={s.isReversed}
                                onClick={() => onFlipCard(idx)}
                                size="sm"
                                customBack={cardBackImage}
                                showNameLabel={showCardNameLabel}
                            />

                            {!isFlipped[idx] && (
                                <p className="mt-2 text-[#d4af37]/30 font-lora italic text-[10px] animate-pulse">
                                    {t('main.click_to_reveal')}
                                </p>
                            )}

                            {/* 翻牌後顯示牌名與正逆位 */}
                            {isFlipped[idx] && (
                                <p className="mt-2 text-[#d4af37]/60 font-cinzel text-[10px] text-center">
                                    {localizedCardName}
                                    <span className="text-[#d4af37]/40 ml-1">
                                        {s.isReversed ? t('cards:position.reversed') : t('cards:position.upright')}
                                    </span>
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* 小提示 */}
            <div className="text-center mt-8">
                <p className="text-[#d4af37]/20 font-lora italic text-xs">
                    {t('main.yearly_hint', '翻開所有牌以獲得完整年度解讀')}
                </p>
            </div>
        </div>
    );
};

export default YearlyLayout;
