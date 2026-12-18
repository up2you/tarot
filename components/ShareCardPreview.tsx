/**
 * 神諭報告版面預覽組件（A4 多頁 PDF 專版）
 * 以 720px A4 寬度比例、大字級高對比排版，將牌陣圖卡、提問、每張牌完整解讀與神諭總結
 * 切分為獨立的 [data-pdf-block] 區塊，交由 pdfShareService 智慧分頁輸出高畫質 PDF。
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
        .replace(/<span[^>]*>/g, '')
        .replace(/<\/span>/g, '')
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
        if (!body && (heading.includes('神諭解讀') || heading.includes('神谕解读') || heading.toLowerCase().includes('oracle reading'))) {
            return;
        }
        const isSummary = /總結|总结|summary|総括|요약|最終神諭|最终神谕|final oracle|最終神託|최종 신탁/i.test(heading);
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

const ShareCardPreview = forwardRef<HTMLDivElement, ShareCardPreviewProps>(
    ({ spread, question, interpretation, getCardImageUrl }, ref) => {
        const { t, i18n } = useTranslation(['ui', 'cards', 'spreads']);
        const isLargeSpread = spread.length > 5;

        const sections = parseReadingSections(interpretation || '');
        const summarySection = sections.find((s) => s.isSummary);
        const detailSections = sections.filter((s) => !s.isSummary && s.body);

        const dateLabel = new Date().toLocaleDateString(i18n.language || 'zh-TW', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });

        // 渲染單張塔羅牌
        const renderCard = (s: typeof spread[0], idx: number, size: 'lg' | 'sm' | 'xs' = 'sm') => {
            const localizedName = String(t(`cards:cards.${s.card.id}.name`, { defaultValue: s.card.nameZh }));
            const localizedPos = String(t(`spreads:positions.${s.positionId}`, { defaultValue: s.position }));
            const orientationLabel = s.isReversed ? t('share.reversed') : t('share.upright');
            const imgSrc = getCardImageUrl?.(s.card.id) || s.aiImage || s.card.image;
            const sizeClasses = size === 'xs'
                ? 'w-24 h-40'
                : size === 'lg'
                    ? 'w-44 h-72'
                    : 'w-36 h-60';

            return (
                <div key={idx} className="flex flex-col items-center">
                    <span className={`text-[#d4af37] mb-1.5 font-bold tracking-wider ${size === 'xs' ? 'text-xs' : 'text-sm'}`}>
                        {localizedPos}
                    </span>
                    <div
                        className={`${sizeClasses} rounded-xl border-2 border-[#d4af37]/65 overflow-hidden shadow-xl bg-black`}
                        style={{ boxShadow: '0 10px 28px rgba(0,0,0,0.7)' }}
                    >
                        <img
                            src={imgSrc}
                            alt={localizedName}
                            className={`w-full h-full object-cover ${s.isReversed ? 'rotate-180' : ''}`}
                            crossOrigin="anonymous"
                        />
                    </div>
                    <p className={`text-[#f3e5ab] font-bold mt-2 text-center leading-snug ${size === 'xs' ? 'text-xs' : 'text-base'}`}>
                        {localizedName}
                    </p>
                    <span className={`mt-0.5 font-medium ${s.isReversed ? 'text-rose-300' : 'text-[#d4af37]/75'} ${size === 'xs' ? 'text-[11px]' : 'text-xs'}`}>
                        ({orientationLabel})
                    </span>
                </div>
            );
        };

        return (
            <div
                ref={ref}
                className="w-[720px] bg-[#070815] text-white"
                style={{
                    fontFamily: "'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', 'Lora', sans-serif",
                }}
            >
                {/* 區塊 1：品牌標頭＋日期＋提問＋完整牌陣圖卡 */}
                <div data-pdf-block="header" className="bg-[#070815] px-7 pt-6 pb-7">
                    <div className="text-center mb-5">
                        <h1
                            className="text-4xl font-black tracking-[0.32em] text-[#e6c465]"
                            style={{ fontFamily: "'Cinzel', serif" }}
                        >
                            AETHERIS
                        </h1>
                        <p className="text-[#d4af37]/75 text-xs tracking-[0.45em] mt-1.5 uppercase">
                            DIVINE TAROT ORACLE · {dateLabel}
                        </p>
                    </div>

                    <div className="h-px bg-gradient-to-r from-transparent via-[#d4af37]/55 to-transparent mb-5" />

                    {/* 提問框 */}
                    {question && (
                        <div className="bg-[#10132b] rounded-2xl px-6 py-4 mb-6 border border-[#d4af37]/35">
                            <p className="text-[#f8ecc4] text-lg font-medium text-center leading-relaxed">
                                「{question}」
                            </p>
                        </div>
                    )}

                    {/* 完整牌陣圖卡展示 */}
                    {isLargeSpread ? (
                        <div className="grid grid-cols-5 gap-3 justify-items-center">
                            {spread.map((s, idx) => renderCard(s, idx, 'xs'))}
                        </div>
                    ) : (
                        <div className="flex flex-wrap justify-center gap-6">
                            {spread.map((s, idx) => renderCard(s, idx, spread.length === 1 ? 'lg' : 'sm'))}
                        </div>
                    )}
                </div>

                {/* 區塊 2..N：每張牌完整神諭解讀（不截斷，獨立區塊自動智慧換頁） */}
                {detailSections.length > 0 ? (
                    detailSections.map((sec, idx) => (
                        <div
                            key={idx}
                            data-pdf-block={`detail-${idx}`}
                            className="bg-[#070815] px-7 py-2.5"
                        >
                            <div className="bg-[#0f1229] rounded-2xl px-6 py-5 border border-[#d4af37]/25">
                                {sec.heading && (
                                    <h3 className="text-[#e6c465] text-xl font-bold tracking-wide mb-3 pb-2 border-b border-[#d4af37]/20">
                                        {sec.heading}
                                    </h3>
                                )}
                                <p className="text-[#f0ece1] text-[16px] leading-[1.85] whitespace-pre-line">
                                    {sec.body}
                                </p>
                            </div>
                        </div>
                    ))
                ) : (
                    <div data-pdf-block="detail-fallback" className="bg-[#070815] px-7 py-2.5">
                        <div className="bg-[#0f1229] rounded-2xl px-6 py-5 border border-[#d4af37]/25">
                            <h3 className="text-[#e6c465] text-xl font-bold tracking-wide mb-3 pb-2 border-b border-[#d4af37]/20">
                                {t('main.oracle_reading_header')}
                            </h3>
                            <p className="text-[#f0ece1] text-[16px] leading-[1.85] whitespace-pre-line">
                                {cleanMarkdown(interpretation || '')}
                            </p>
                        </div>
                    </div>
                )}

                {/* 區塊 Final：完整神諭總結金框區 */}
                {summarySection && summarySection.body && (
                    <div data-pdf-block="summary" className="bg-[#070815] px-7 pt-2.5 pb-4">
                        <div className="bg-[#18162b] rounded-2xl px-6 py-5 border-2 border-[#d4af37]/55">
                            <h3 className="text-[#f8ecc4] text-xl font-bold tracking-wider mb-3">
                                📿 {summarySection.heading.replace(/^📿\s*/, '')}
                            </h3>
                            <p className="text-[#f5f0e1] text-[16px] leading-[1.85] whitespace-pre-line">
                                {summarySection.body}
                            </p>
                        </div>
                    </div>
                )}
            </div>
        );
    }
);

ShareCardPreview.displayName = 'ShareCardPreview';

export default ShareCardPreview;
