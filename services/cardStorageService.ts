/**
 * 牌面儲存服務
 * 使用 Supabase Storage 儲存牌面圖片，並自動同步完成度與商店封面／樣本圖
 */

import { supabase } from './supabaseClient';
import {
    CARD_IMAGES_BUCKET,
    SHOWCASE_CARD_INDICES,
    updateStyleProgress,
} from './cardStyleService';

const BUCKET_NAME = CARD_IMAGES_BUCKET;

// 快取 bucket 狀態，避免重複檢查
let bucketVerified = false;

export interface CardImageInfo {
    styleId: string;
    cardIndex: number;  // 0-21 for Major Arcana, -1 for back
    url: string;
    uploadedAt: string;
}

/**
 * 檢查 bucket 是否可用（Bucket 需要在 Supabase Dashboard 建立）
 */
const ensureBucket = async (): Promise<boolean> => {
    if (bucketVerified) {
        return true;
    }

    try {
        const { error } = await supabase.storage
            .from(BUCKET_NAME)
            .list('', { limit: 1 });

        if (error) {
            if (error.message?.includes('not found') || error.message?.includes('does not exist')) {
                console.error(`[CardStorage] Bucket "${BUCKET_NAME}" 不存在，請在 Supabase Dashboard 手動建立`);
                return false;
            }
            console.warn('[CardStorage] Bucket check warning:', error.message);
        }

        bucketVerified = true;
        return true;
    } catch (err) {
        console.error('[CardStorage] ensureBucket error:', err);
        return false;
    }
};

/**
 * 將圖片檔案轉換為 WebP 格式並縮放（在瀏覽器端執行）
 * 目標寬度上限 768px（保留清晰細節同時減輕行動端流量）
 */
const convertToWebP = async (file: File): Promise<Blob> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');

                const MAX_WIDTH = 768;
                let targetWidth = img.width;
                let targetHeight = img.height;

                if (img.width > MAX_WIDTH) {
                    const scaleFactor = MAX_WIDTH / img.width;
                    targetWidth = MAX_WIDTH;
                    targetHeight = Math.round(img.height * scaleFactor);
                }

                canvas.width = targetWidth;
                canvas.height = targetHeight;

                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error('Canvas context not available'));
                    return;
                }

                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

                canvas.toBlob((blob) => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error('Canvas toBlob failed'));
                    }
                }, 'image/webp', 0.85);
            };
            img.onerror = () => reject(new Error('Image load failed'));
            img.src = e.target?.result as string;
        };
        reader.onerror = () => reject(new Error('File read failed'));
        reader.readAsDataURL(file);
    });
};

/**
 * 上傳單張牌面圖片
 */
export const uploadCardImage = async (
    styleId: string,
    cardIndex: number,  // 0-21 for cards, -1 for back
    file: File,
    options?: { skipProgressSync?: boolean }
): Promise<string | null> => {
    try {
        await ensureBucket();

        // 自動將非 WebP 格式轉換為 WebP
        let uploadBlob: Blob | File = file;
        if (file.type !== 'image/webp') {
            try {
                uploadBlob = await convertToWebP(file);
            } catch (err) {
                console.warn('[CardStorage] WebP conversion failed, falling back to original file', err);
            }
        }

        const fileName = cardIndex === -1
            ? `${styleId}/back.webp`
            : `${styleId}/${cardIndex}.webp`;

        const { error: uploadError } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(fileName, uploadBlob, {
                cacheControl: '31536000',
                upsert: true,
                contentType: 'image/webp',
            });

        if (uploadError) {
            console.error('[CardStorage] Upload failed:', uploadError);
            return null;
        }

        const { data: { publicUrl } } = supabase.storage
            .from(BUCKET_NAME)
            .getPublicUrl(fileName);

        if (!options?.skipProgressSync) {
            await syncStyleMetadataFromStorage(styleId);
        }

        return publicUrl;
    } catch (err) {
        console.error('[CardStorage] uploadCardImage error:', err);
        return null;
    }
};

/**
 * 批量上傳牌面圖片（全部上傳完後統一同步一次資料庫進度與封面圖）
 */
export const uploadCardImages = async (
    styleId: string,
    files: { cardIndex: number; file: File }[]
): Promise<{ success: number; failed: number; urls: Map<number, string> }> => {
    const urls = new Map<number, string>();
    let success = 0;
    let failed = 0;

    for (const { cardIndex, file } of files) {
        const url = await uploadCardImage(styleId, cardIndex, file, { skipProgressSync: true });
        if (url) {
            urls.set(cardIndex, url);
            success++;
        } else {
            failed++;
        }
    }

    if (success > 0) {
        await syncStyleMetadataFromStorage(styleId);
    }

    return { success, failed, urls };
};

/**
 * 取得風格的所有牌面圖片 URL
 */
export const getStyleCardImages = async (
    styleId: string
): Promise<Map<number, string>> => {
    const urls = new Map<number, string>();

    try {
        const { data: files, error } = await supabase.storage
            .from(BUCKET_NAME)
            .list(styleId, { limit: 100 });

        if (error || !files) {
            return urls;
        }

        for (const file of files) {
            const { data: { publicUrl } } = supabase.storage
                .from(BUCKET_NAME)
                .getPublicUrl(`${styleId}/${file.name}`);

            if (file.name === 'back.webp' || file.name === 'back.png' || file.name === 'back.jpg') {
                urls.set(-1, publicUrl);
            } else {
                const match = file.name.match(/^(\d+)\.(webp|png|jpg|jpeg)$/);
                if (match) {
                    const idx = parseInt(match[1], 10);
                    if (idx >= 0 && idx <= 21) {
                        urls.set(idx, publicUrl);
                    }
                }
            }
        }
    } catch (err) {
        console.error('[CardStorage] getStyleCardImages error:', err);
    }

    return urls;
};

/**
 * 檢查風格的完成度
 */
export const checkStyleCompletion = async (
    styleId: string
): Promise<{ total: number; uploaded: number; missingIndices: number[] }> => {
    const urls = await getStyleCardImages(styleId);
    const missingIndices: number[] = [];

    for (let i = 0; i <= 21; i++) {
        if (!urls.has(i)) {
            missingIndices.push(i);
        }
    }

    if (!urls.has(-1)) {
        missingIndices.push(-1);
    }

    return {
        total: 23,
        uploaded: 23 - missingIndices.length,
        missingIndices,
    };
};

/**
 * 刪除單張牌面圖片
 */
export const deleteCardImage = async (
    styleId: string,
    cardIndex: number
): Promise<boolean> => {
    try {
        const fileName = cardIndex === -1
            ? `${styleId}/back.webp`
            : `${styleId}/${cardIndex}.webp`;

        const { error } = await supabase.storage
            .from(BUCKET_NAME)
            .remove([fileName]);

        if (error) {
            console.error('[CardStorage] Delete failed:', error);
            return false;
        }

        await syncStyleMetadataFromStorage(styleId);
        return true;
    } catch (err) {
        console.error('[CardStorage] deleteCardImage error:', err);
        return false;
    }
};

/**
 * 刪除整個風格的所有圖片
 */
export const deleteStyleImages = async (styleId: string): Promise<boolean> => {
    try {
        const { data: files } = await supabase.storage
            .from(BUCKET_NAME)
            .list(styleId, { limit: 100 });

        if (!files || files.length === 0) return true;

        const filePaths = files.map((f) => `${styleId}/${f.name}`);
        const { error } = await supabase.storage
            .from(BUCKET_NAME)
            .remove(filePaths);

        if (error) {
            console.error('[CardStorage] Delete style failed:', error);
            return false;
        }

        await updateStyleProgress(styleId, 0, null, []);
        return true;
    } catch (err) {
        console.error('[CardStorage] deleteStyleImages error:', err);
        return false;
    }
};

/**
 * 掃描 Storage 並自動同步風格上傳進度、完成狀態、商店封面圖與展示樣本圖
 */
export const syncStyleMetadataFromStorage = async (
    styleKey: string,
    options?: { forceResetCover?: boolean }
): Promise<{
    uploadedCount: number;
    isComplete: boolean;
    previewUrl: string | null;
    sampleUrls: string[];
}> => {
    try {
        const images = await getStyleCardImages(styleKey);

        // 精準計算 0..21 + (-1) 牌背共 23 張
        let uploadedCount = 0;
        for (let i = 0; i <= 21; i++) {
            if (images.has(i)) uploadedCount++;
        }
        if (images.has(-1)) uploadedCount++;

        // 挑選展示樣本圖（優先：愚者、魔術師、女教皇、星星、太陽、世界，不足則補其他已上傳牌）
        const sampleUrls: string[] = [];
        for (const idx of SHOWCASE_CARD_INDICES) {
            const url = images.get(idx);
            if (url) sampleUrls.push(url);
        }
        if (sampleUrls.length < 6) {
            for (let i = 0; i <= 21 && sampleUrls.length < 6; i++) {
                const url = images.get(i);
                if (url && !sampleUrls.includes(url)) {
                    sampleUrls.push(url);
                }
            }
        }

        // 檢查是否已有手動指定封面圖
        let previewUrl: string | null | undefined = undefined;
        if (options?.forceResetCover) {
            previewUrl = images.get(17) || images.get(0) || sampleUrls[0] || images.get(-1) || null;
        } else {
            const { data: existing } = await supabase
                .from('card_styles')
                .select('preview_image_url')
                .eq('style_key', styleKey)
                .maybeSingle();

            if (!existing?.preview_image_url) {
                previewUrl = images.get(17) || images.get(0) || sampleUrls[0] || images.get(-1) || null;
            }
        }

        await updateStyleProgress(styleKey, uploadedCount, previewUrl, sampleUrls);

        return {
            uploadedCount,
            isComplete: uploadedCount >= 23,
            previewUrl: previewUrl ?? null,
            sampleUrls,
        };
    } catch (err) {
        console.error('[CardStorage] syncStyleMetadataFromStorage error:', err);
        return { uploadedCount: 0, isComplete: false, previewUrl: null, sampleUrls: [] };
    }
};
