/**
 * Aetheris Tarot 高畫質多頁 A4 PDF 神諭報告生成服務
 *
 * 設計重點：
 * 1. 按 [data-pdf-block] 區塊逐塊渲染（2.5x 高解析無損 PNG），智慧分頁，絕不從文字中間腰斬。
 * 2. 完整支援繁中／簡中／英／日／韓文與 emoji，不需打包肥大 15MB CJK 字體即可呈現印刷級清晰度。
 * 3. 每頁自動繪製深星空底色、精緻金色邊框與向量頁碼（Page X / N）。
 */

import { toCanvas } from 'html-to-image';

export interface GeneratedOraclePdf {
    blob: Blob;
    base64: string;
    fileName: string;
    pageCount: number;
}

const PAGE_W_MM = 210;
const PAGE_H_MM = 297;
const MARGIN_X_MM = 10;
const MARGIN_TOP_MM = 11;
const MARGIN_BOTTOM_MM = 16;
const CONTENT_W_MM = PAGE_W_MM - MARGIN_X_MM * 2; // 190mm
const USABLE_H_MM = PAGE_H_MM - MARGIN_TOP_MM - MARGIN_BOTTOM_MM; // 270mm
const BLOCK_GAP_MM = 3.5;

function paintPageBackdrop(pdf: any) {
    // 深星空主底色
    pdf.setFillColor(7, 8, 21); // #070815
    pdf.rect(0, 0, PAGE_W_MM, PAGE_H_MM, 'F');

    // 外層細金框
    pdf.setDrawColor(168, 136, 48);
    pdf.setLineWidth(0.35);
    pdf.rect(5.5, 5.5, PAGE_W_MM - 11, PAGE_H_MM - 11);

    // 內層微透明淡金框
    pdf.setDrawColor(92, 75, 32);
    pdf.setLineWidth(0.15);
    pdf.rect(7.2, 7.2, PAGE_W_MM - 14.4, PAGE_H_MM - 14.4);
}

function paintPageFooters(pdf: any, totalPages: number) {
    for (let page = 1; page <= totalPages; page++) {
        pdf.setPage(page);
        pdf.setDrawColor(92, 75, 32);
        pdf.setLineWidth(0.2);
        pdf.line(MARGIN_X_MM, PAGE_H_MM - 12.5, PAGE_W_MM - MARGIN_X_MM, PAGE_H_MM - 12.5);

        pdf.setFont('times', 'normal');
        pdf.setFontSize(8.5);
        pdf.setTextColor(196, 165, 82);
        pdf.text('AETHERIS DIVINE TAROT ORACLE  |  majorarcana.app', MARGIN_X_MM, PAGE_H_MM - 8.5);
        pdf.text(`Page ${page} / ${totalPages}`, PAGE_W_MM - MARGIN_X_MM, PAGE_H_MM - 8.5, { align: 'right' });
    }
}

/**
 * 將標記了 [data-pdf-block] 的神諭預覽節點轉換為清晰多頁 A4 PDF
 */
export async function generateOraclePdf(container: HTMLElement): Promise<GeneratedOraclePdf> {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
    });

    paintPageBackdrop(pdf);
    let cursorY = MARGIN_TOP_MM;

    const blockNodes = Array.from(container.querySelectorAll<HTMLElement>('[data-pdf-block]'));
    const targets = blockNodes.length > 0 ? blockNodes : [container];

    for (const block of targets) {
        const canvas = await toCanvas(block, {
            pixelRatio: 2.5,
            cacheBust: true,
            backgroundColor: '#070815',
        });

        if (!canvas.width || !canvas.height) continue;

        const blockHeightMm = (canvas.height / canvas.width) * CONTENT_W_MM;

        if (blockHeightMm <= USABLE_H_MM) {
            // 若當前頁剩餘高度不足，直接換新頁，不把這個區塊硬切兩半
            if (cursorY > MARGIN_TOP_MM + 1 && cursorY + blockHeightMm > PAGE_H_MM - MARGIN_BOTTOM_MM) {
                pdf.addPage();
                paintPageBackdrop(pdf);
                cursorY = MARGIN_TOP_MM;
            }

            const imgData = canvas.toDataURL('image/png');
            pdf.addImage(imgData, 'PNG', MARGIN_X_MM, cursorY, CONTENT_W_MM, blockHeightMm, undefined, 'FAST');
            cursorY += blockHeightMm + BLOCK_GAP_MM;
        } else {
            // 極長單段備援：自動分段裁切跨頁，不壓縮文字大小
            if (cursorY > MARGIN_TOP_MM + 1) {
                pdf.addPage();
                paintPageBackdrop(pdf);
                cursorY = MARGIN_TOP_MM;
            }

            const pxPerMm = canvas.width / CONTENT_W_MM;
            const maxSlicePx = Math.floor(USABLE_H_MM * pxPerMm);
            let offsetY = 0;

            while (offsetY < canvas.height) {
                const sliceH = Math.min(maxSlicePx, canvas.height - offsetY);
                const sliceCanvas = document.createElement('canvas');
                sliceCanvas.width = canvas.width;
                sliceCanvas.height = sliceH;
                const ctx = sliceCanvas.getContext('2d');
                if (ctx) {
                    ctx.fillStyle = '#070815';
                    ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
                    ctx.drawImage(canvas, 0, offsetY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
                    const sliceMmH = sliceH / pxPerMm;
                    pdf.addImage(
                        sliceCanvas.toDataURL('image/png'),
                        'PNG',
                        MARGIN_X_MM,
                        MARGIN_TOP_MM,
                        CONTENT_W_MM,
                        sliceMmH,
                        undefined,
                        'FAST'
                    );
                    cursorY = MARGIN_TOP_MM + sliceMmH + BLOCK_GAP_MM;
                }
                offsetY += sliceH;
                if (offsetY < canvas.height) {
                    pdf.addPage();
                    paintPageBackdrop(pdf);
                    cursorY = MARGIN_TOP_MM;
                }
            }
        }
    }

    const totalPages = pdf.getNumberOfPages();
    paintPageFooters(pdf, totalPages);

    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const fileName = `Aetheris-Tarot-${ymd}.pdf`;

    const dataUri = pdf.output('datauristring');
    const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
    const blob = pdf.output('blob');

    return {
        blob,
        base64,
        fileName,
        pageCount: totalPages,
    };
}
