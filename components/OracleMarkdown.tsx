/**
 * 零閃爍分塊神諭 Markdown 渲染器
 *
 * 解決逐字打字機期間反覆整篇替換 dangerouslySetInnerHTML 造成的重繪閃爍問題：
 * - 以段落邊界 (\n\n) 拆分區塊，並以 React.memo 鎖定已完成段落，打字機只更新「最後一個進行中的區塊」
 * - 進行中區塊自動安全閉合尚未打完的 HTML <span> 與 Markdown ** 標記，避免中途破版或閃出裸符號
 * - 加上 translate="no" / notranslate，防止瀏覽器自動翻譯在逐字更新時把整篇內容反覆重翻造成閃屏
 */

import React, { useMemo } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

interface OracleMarkdownProps {
    text: string;
    isTyping?: boolean;
    className?: string;
}

/** 安全補齊逐字階段尚未閉合的行內標記，避免未完的 ** 或 <span...> 造成整段樣式跳動 */
function stabilizePartialBlock(raw: string, isPartial: boolean): string {
    if (!isPartial || !raw) return raw;

    let out = raw;

    // 1. 移除尾巴尚未打完的半截 HTML 標籤（例如 "<sp" 或 "<span class="）
    out = out.replace(/<[^>]*$/, '');

    // 2. 若有未閉合的 <span ...>，暫時補上 </span>
    const openSpans = (out.match(/<span\b[^>]*>/gi) || []).length;
    const closeSpans = (out.match(/<\/span>/gi) || []).length;
    if (openSpans > closeSpans) {
        out += '</span>'.repeat(openSpans - closeSpans);
    }

    // 3. 若有奇數個 **（粗體打到一半），暫時補上閉合 **
    const boldMarkers = (out.match(/\*\*/g) || []).length;
    if (boldMarkers % 2 === 1) {
        out += '**';
    }

    return out;
}

/** 以段落空行切割成穩定區塊（保留區塊級完整語意，避免把整個文件每次都重建 DOM） */
function splitMarkdownBlocks(rawText: string): string[] {
    if (!rawText) return [];
    const normalized = rawText.replace(/\r\n/g, '\n');
    return normalized.split(/\n{2,}/).filter((b) => b.length > 0);
}

interface MarkdownBlockProps {
    content: string;
    isTypingTail: boolean;
}

const MemoMarkdownBlock = React.memo<MarkdownBlockProps>(({ content, isTypingTail }) => {
    const html = useMemo(() => {
        const safeMarkdown = stabilizePartialBlock(content, isTypingTail);
        return DOMPurify.sanitize(marked.parse(safeMarkdown) as string);
    }, [content, isTypingTail]);

    return (
        <div
            className={isTypingTail ? 'oracle-typing-block' : undefined}
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
});

MemoMarkdownBlock.displayName = 'MemoMarkdownBlock';

const OracleMarkdown: React.FC<OracleMarkdownProps> = ({
    text,
    isTyping = false,
    className = 'prose-mystic min-h-[200px]',
}) => {
    const blocks = useMemo(() => splitMarkdownBlocks(text), [text]);

    return (
        <div className={`${className} notranslate`} translate="no">
            {blocks.map((block, idx) => (
                <MemoMarkdownBlock
                    key={idx}
                    content={block}
                    isTypingTail={isTyping && idx === blocks.length - 1}
                />
            ))}
        </div>
    );
};

export default OracleMarkdown;
