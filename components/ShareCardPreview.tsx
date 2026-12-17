/**
 * 分享圖卡預覽組件（圖文合一長圖卡 V2）
 * 將牌面圖像（同步當前切換的花樣牌組）、提問、每張牌解讀重點與完整神諭總結
 * 完整排版於同一張質感長圖卡中，適合 LINE / IG / FB / WhatsApp 直接分享
 */

import React, { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { CardReading } from '../types';

interface ShareCardPreviewProps {
    spread: (CardReading & { aiImage?: string })[];
    question: string;
    interpretation: string;
    getCardImageUrl?: (cardId: number) => string | null;
}

interface ParsedSection {
    heading: string;
    body: string;
    isSummary: boolean;
}

function cleanMarkdown(text: string): string {
    return text
        .replace(/<span[^>]*>/g, '「')
        .replace(/<\/span>/g, '」')
        .replace(/<[^>]+>/g, '')
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .replace(/`/g, '')
        .replace(/\\n/g, '\n')
        .trim();
}

function parseReadingSections(rawText: string): ParsedSection[] {
    const lines = rawText.replace(/\r\n/g, '\n').split('\n');
    const sections: ParsedSection[] = [];
    let currentHeading = '';
    let currentLines: string[] = [];

    const pushCurrent = () => {
        const body = cleanMarkdown(currentLines.join('\n'))
            .replace(/\n{3,}/g, '\n\n')
            .trim();
        const heading = cleanMarkdown(currentHeading.replace(/^#+\s*/, '').trim());
        if (!heading && !body) return;
        // 跳過只有主標題「✨ 神諭解讀」的空段
        if (!body && (heading.includes('神諭解讀') || heading.includes('神谕解读') || heading.toLowerCase().includes('oracle reading'))) {
            return;
        }
        const isSummary = /總結|总结|summary|総括|요약|最終神諭|最终神谕/i.test(heading);
        sections.push({ heading, body, isSummary });
    };

    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed === '---' || trimmed === '***') {
            continue;
        }
        if (/^#{1,3}\s+/.test(trimmed)) {
            pushCurrent();
            currentHeading = trimmed;
            currentLines = [];
        } else {
            currentLines.push(line);
        }
    }
    pushCurrent();

    return sections;
}

function trimBodyCleanly(text: string, maxChars: number): string {
    if (text.length <= maxChars) return text;
    const sliced = text.slice(0, maxChars);
    // 盡量在句號／換行處收尾，不硬斷在半句
    const lastStop = Math.max(
        sliced.lastIndexOf('。'),
        sliced.lastIndexOf('！'),
        sliced.lastIndexOf('？'),
        sliced.lastIndexOf('. '),
        sliced.lastIndexOf('\n')
    );
    if (lastStop > maxChars * 0.55) {
        return sliced.slice(0, lastStop + 1).trim();
    }
    return sliced.trim() + '…';
}

const ShareCardPreview = forwardRef<HTMLDivElement, ShareCardPreviewProps>(
    ({ spread, question, interpretation, getCardImageUrl }, ref) => {
        const { t } = useTranslation(['ui', 'cards', 'spreads']);
        const isLargeSpread = spread.length > 5;

        const sections = parseReadingSections(interpretation || '');
        const summarySection = sections.find((s) => s.isSummary);
        const detailSections = sections.filter((s) => !s.isSummary && s.body);

        // 依牌陣大小動態分配每段字數，確保長圖美觀且不超過手機 GPU Canvas 高度限制
        const perCardLimit = isLargeSpread ? 110 : spread.length <= 1 ? 420 : 220;
        const summaryLimit = 520;

        // 渲染單張牌
        const renderCard = (s: typeof spread[0], idx: number, size: 'sm' | 'xs' = 'sm') => {
            const localizedName = String(t(`cards:cards.${s.card.id}.name`, { defaultValue: s.card.nameZh }));
            const localizedPos = String(t(`spreads:positions.${s.positionId}`, { defaultValue: s.position }));
            const orientationLabel = s.isReversed ? t('share.reversed') : t('share.upright');
            const imgSrc = getCardImageUrl?.(s.card.id) || s.aiImage || s.card.image;
            const sizeClasses = size === 'xs'
                ? 'w-14 h-24'
                : spread.length === 1
                    ? 'w-32 h-52'
                    : 'w-24 h-40';

            return (
                <div key={idx} className="flex flex-col items-center">
                    <span className={`text-[#d4af37]/75 mb-1 font-bold tracking-wider ${size === 'xs' ? 'text-[9px]' : 'text-[11px]'}`}>
                        {localizedPos}
                    </span>
                    <div
                        className={`${sizeClasses} rounded-lg border border-[#d4af37]/60 overflow-hidden shadow-lg bg-black`}
                        style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.65)' }}
                    >
                        <img
                            src={imgSrc}
                            alt={localizedName}
                            className={`w-full h-full object-cover ${s.isReversed ? 'rotate-180' : ''}`}
                            crossOrigin="anonymous"
                        />
                    </div>
                    <p className={`text-[#f3e5ab] font-bold mt-1.5 text-center leading-tight ${size === 'xs' ? 'text-[9px]' : 'text-xs'}`}>
                        {localizedName}
                    </p>
                    <span className={`mt-0.5 ${s.isReversed ? 'text-rose-300/80' : 'text-[#d4af37]/60'} ${size === 'xs' ? 'text-[8px]' : 'text-[10px]'}`}>
                        ({orientationLabel})
                    </span>
                </div>
            );
        };

        return (
            <div
                ref={ref}
                className="w-[540px] bg-gradient-to-b from-[#070815] via-[#0d0f26] to-[#070815] p-8 font-serif border border-[#d4af37]/30"
                style={{
                    fontFamily: "'Cinzel', 'Lora', serif",
                }}
            >
                {/* 品牌標題 */}
                <div className="text-center mb-5">
                    <h1
                        className="text-3xl font-black tracking-[0.3em] text-transparent bg-clip-text"
                        style={{
                            background: 'linear-gradient(90deg, #a68527, #d4af37, #f3e5ab, #d4af37, #a68527)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                        }}
                    >
                        AETHERIS
                    </h1>
                    <p className="text-[#d4af37]/65 text-xs tracking-[0.5em] mt-1">
                        DIVINE TAROT ORACLE
                    </p>
                </div>

                {/* 分隔線 */}
                <div className="h-px bg-gradient-to-r from-transparent via-[#d4af37]/45 to-transparent mb-5" />

                {/* 問題 */}
                {question && (
                    <div className="bg-black/45 rounded-xl px-5 py-3.5 mb-6 border border-[#d4af37]/25">
                        <p className="text-[#f3e5ab] text-sm italic text-center leading-relaxed">
                            「{question}」
                        </p>
                    </div>
                )}

                {/* 牌陣展示 - 根據數量調整佈局 */}
                {isLargeSpread ? (
                    <div className="mb-6">
                        <div className="grid grid-cols-5 gap-2.5 justify-items-center">
                            {spread.map((s, idx) => renderCard(s, idx, 'xs'))}
                        </div>
                    </div>
                ) : (
                    <div className="flex justify-center gap-4 mb-6">
                        {spread.map((s, idx) => renderCard(s, idx, 'sm'))}
                    </div>
                )}

                {/* 分隔線 */}
                <div className="h-px bg-gradient-to-r from-transparent via-[#d4af37]/35 to-transparent mb-5" />

                {/* 圖文整合解讀區 */}
                <div className="space-y-4 mb-6">
                    {detailSections.length > 0 ? (
                        detailSections.slice(0, isLargeSpread ? 4 : 5).map((sec, idx) => (
                            <div
                                key={idx}
                                className="bg-black/35 rounded-xl px-4 py-3 border border-[#d4af37]/15"
                            >
                                {sec.heading && (
                                    <p className="text-[#d4af37] text-xs font-bold tracking-wider mb-1.5">
                                        {sec.heading}
                                    </p>
                                )}
                                <p className="text-[#e6e1d3] text-xs leading-relaxed whitespace-pre-line">
                                    {trimBodyCleanly(sec.body, perCardLimit)}
                                </p>
                            </div>
                        ))
                    ) : (
                        <div className="bg-black/35 rounded-xl px-4 py-3 border border-[#d4af37]/15">
                            <p className="text-[#d4af37]/80 text-xs tracking-widest mb-2">
                                {t('main.oracle_reading_header')}
                            </p>
                            <p className="text-[#e6e1d3] text-xs leading-relaxed whitespace-pre-line">
                                {trimBodyCleanly(cleanMarkdown(interpretation || ''), 600)}
                            </p>
                        </div>
                    )}

                    {/* 神諭總結金框重點區 */}
                    {summarySection && summarySection.body && (
                        <div className="bg-gradient-to-b from-[#d4af37]/15 to-black/50 rounded-xl px-4 py-3.5 border border-[#d4af37]/45">
                            <p className="text-[#f3e5ab] text-xs font-bold tracking-widest mb-1.5">
                                📿 {summarySection.heading.replace(/^📿\s*/, '')}
                            </p>
                            <p className="text-[#f5edd6] text-xs leading-relaxed whitespace-pre-line">
                                {trimBodyCleanly(summarySection.body, summaryLimit)}
                            </p>
                        </div>
                    )}
                </div>

                {/* 底部品牌 */}
                <div className="text-center pt-4 border-t border-[#d4af37]/25">
                    <p className="text-[#d4af37]/70 text-xs tracking-[0.25em] font-bold">
                        ✦ majorarcana.app ✦
                    </p>
                </div>
            </div>
        );
    }
);

ShareCardPreview.displayName = 'ShareCardPreview';

export default ShareCardPreview;
