/**
 * 凱爾特十字牌陣佈局
 * 傳統十字形（1-6）+ 權杖柱（7-10）
 *
 * 採用零重疊響應式 Grid 排版，確保 10 張牌（包含核心 #1、障礙 #2、基礎 #3）
 * 在桌機與手機螢幕上皆清晰可視、完全無遮擋、點擊翻牌零困難。
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import TarotCard from './TarotCard';
import { CardReading } from '../types';

interface CelticCrossLayoutProps {
    spread: (CardReading & { aiImage?: string })[];
    isFlipped: boolean[];
    onFlipCard: (index: number) => void;
    onFlipAll?: () => void;
    cardBackImage: string;
    showCardNameLabel?: boolean;
}

const CelticCrossLayout: React.FC<CelticCrossLayoutProps> = ({
    spread,
    isFlipped,
    onFlipCard,
    onFlipAll,
    cardBackImage,
    showCardNameLabel = true,
}) => {
    const { t, i18n } = useTranslation(['ui', 'cards']);
    const isChinese = i18n.language === 'zh-TW' || i18n.language === 'zh-CN';

    // 確保有 10 張牌
    if (spread.length !== 10) {
        return <div className="text-[#d4af37]/60">{t('main.invalid_spread', '牌陣數量不正確')}</div>;
    }

    const flippedCount = isFlipped.filter(Boolean).length;
    const allFlipped = flippedCount === spread.length;

    // 渲染單張牌（含編號徽章 + 位置名稱 + 零遮擋點擊區）
    const renderCard = (index: number, isCrossing: boolean = false) => {
        const s = spread[index];
        return (
            <div
                key={index}
                className="relative flex flex-col items-center animate-deal-card transition-transform duration-200 hover:z-20"
                style={{ animationDelay: `${Math.min(index * 0.08, 0.72)}s` }}
            >
                <div className="flex items-center justify-center gap-1.5 mb-2 max-w-[116px]">
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#d4af37]/20 border border-[#d4af37]/50 text-[#f3e5ab] text-[9px] font-cinzel font-bold shrink-0">
                        {index + 1}
                    </span>
                    <p className="text-[#d4af37]/80 font-cinzel text-[10px] tracking-wider uppercase text-center leading-tight truncate">
                        {isCrossing ? `✕ ${s.position}` : s.position}
                    </p>
                </div>

                <div className={isCrossing ? 'ring-1 ring-[#d4af37]/45 rounded-xl p-0.5 bg-[#d4af37]/5' : ''}>
                    <TarotCard
                        card={{ ...s.card, image: s.aiImage || s.card.image }}
                        isFlipped={isFlipped[index]}
                        isReversed={s.isReversed}
                        onClick={() => onFlipCard(index)}
                        size="xs"
                        customBack={cardBackImage}
                        showNameLabel={showCardNameLabel}
                    />
                </div>

                {!isFlipped[index] ? (
                    <p className="mt-1.5 text-[#d4af37]/45 font-lora italic text-[10px] animate-pulse text-center">
                        {t('main.click_to_reveal')}
                    </p>
                ) : (
                    <div className="h-4" />
                )}
            </div>
        );
    };

    const crossSectionTitle = isChinese ? '✦ 十字核心區（1–6）' : '✦ The Cross (1–6)';
    const staffSectionTitle = isChinese ? '✦ 命運權杖柱（7–10）' : '✦ The Staff (7–10)';
    const revealAllLabel = isChinese ? '✦ 一鍵翻開所有牌面' : '✦ Reveal All Cards';

    return (
        <div className="w-full max-w-5xl mx-auto px-2 sm:px-4 pt-10 md:pt-2 pb-4">
            {/* 頂部翻牌進度與一鍵翻牌輔助列 */}
            <div className="flex flex-wrap items-center justify-center gap-3 mb-6">
                <span className="px-3.5 py-1.5 rounded-full bg-black/50 border border-[#d4af37]/30 text-[#f3e5ab] font-cinzel text-xs tracking-widest">
                    {t('main.reading_count_out_of', { count: flippedCount, total: 10 })}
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

            <div className="flex flex-col lg:flex-row gap-8 lg:gap-10 items-center lg:items-start justify-center">
                {/* 左側：十字區域（零重疊佈局） */}
                <div className="w-full lg:w-auto rounded-2xl bg-black/30 border border-[#d4af37]/20 p-4 sm:p-6">
                    <p className="text-center text-[11px] font-cinzel tracking-[0.25em] text-[#d4af37]/70 uppercase mb-5">
                        {crossSectionTitle}
                    </p>

                    {/* 桌面／平板（>= sm）：經典 3×3 十字結構，行距與欄寬充足，底部 #3 基礎完全無遮擋 */}
                    <div className="hidden sm:grid grid-cols-[110px_216px_110px] gap-x-5 gap-y-6 items-center justify-items-center mx-auto w-fit">
                        {/* Row 1：#5 可能 (Crown) */}
                        <div />
                        <div>{renderCard(4)}</div>
                        <div />

                        {/* Row 2：#4 近過去 | #1 核心 + #2 障礙（並列不重疊） | #6 近未來 */}
                        <div>{renderCard(3)}</div>
                        <div className="flex items-center justify-center gap-4 px-2 py-2 rounded-2xl bg-[#d4af37]/[0.04] border border-[#d4af37]/15">
                            {renderCard(0)}
                            {renderCard(1, true)}
                        </div>
                        <div>{renderCard(5)}</div>

                        {/* Row 3：#3 基礎 (Foundation) */}
                        <div />
                        <div>{renderCard(2)}</div>
                        <div />
                    </div>

                    {/* 手機窄螢幕（< sm）：清晰 4 列菱形十字，每列最多 2 張牌，100% 不溢出、不重疊 */}
                    <div className="flex sm:hidden flex-col items-center gap-5">
                        {/* Top: #5 可能 */}
                        <div>{renderCard(4)}</div>

                        {/* Center Pair: #1 核心 + #2 障礙 */}
                        <div className="flex items-center justify-center gap-4 px-3 py-2.5 rounded-2xl bg-[#d4af37]/[0.05] border border-[#d4af37]/20">
                            {renderCard(0)}
                            {renderCard(1, true)}
                        </div>

                        {/* Time Axis: #4 近過去 + #6 近未來 */}
                        <div className="flex items-center justify-center gap-6">
                            {renderCard(3)}
                            {renderCard(5)}
                        </div>

                        {/* Bottom: #3 基礎 */}
                        <div>{renderCard(2)}</div>
                    </div>
                </div>

                {/* 右側：權杖柱（桌面由上至下 10→7 傳統排列；手機 2×2 清晰排列） */}
                <div className="w-full lg:w-auto rounded-2xl bg-black/30 border border-[#d4af37]/20 p-4 sm:p-6">
                    <p className="text-center text-[11px] font-cinzel tracking-[0.25em] text-[#d4af37]/70 uppercase mb-5">
                        {staffSectionTitle}
                    </p>

                    {/* 桌面直排（由上往下：10 結果 → 9 希望與恐懼 → 8 環境 → 7 自我） */}
                    <div className="hidden lg:flex flex-col items-center gap-5">
                        {renderCard(9)}
                        {renderCard(8)}
                        {renderCard(7)}
                        {renderCard(6)}
                    </div>

                    {/* 手機／平板網格（7 → 8 → 9 → 10） */}
                    <div className="grid lg:hidden grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-5 justify-items-center">
                        {renderCard(6)}
                        {renderCard(7)}
                        {renderCard(8)}
                        {renderCard(9)}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CelticCrossLayout;
