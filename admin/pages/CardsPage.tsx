/**
 * 牌面商店管理頁面（後台）
 * 支援：新增風格、編輯定價／多語文案／上架開關、批量上傳 23 張圖、指定商店封面、
 *      自動同步完成度與樣本圖、一鍵複製雙商店 Product ID、刪除自訂風格
 */

import React, { useState, useEffect, useRef } from 'react';
import { MAJOR_ARCANA, CARD_BACK_IMAGE } from '../../constants';
import {
    uploadCardImage,
    getStyleCardImages,
    deleteCardImage,
    deleteStyleImages,
    syncStyleMetadataFromStorage,
} from '../../services/cardStorageService';
import {
    getAllStylesForAdmin,
    createCardStyle,
    updateCardStyle,
    deleteCardStyle,
    resolveStylePreviewUrl,
    CardStyle,
    STYLE_CATEGORIES,
} from '../../services/cardStyleService';
import { getStyleStoreProductId } from '../../services/iapService';

interface StyleFormState {
    style_key: string;
    name_zh: string;
    name_en: string;
    description_zh: string;
    description_en: string;
    primary_color: string;
    category: string;
    price: number;
    original_price: string;
    is_free: boolean;
    is_active: boolean;
    is_featured: boolean;
    is_new: boolean;
    sort_order: number;
}

const DEFAULT_FORM: StyleFormState = {
    style_key: '',
    name_zh: '',
    name_en: '',
    description_zh: '',
    description_en: '',
    primary_color: '#d4af37',
    category: 'modern',
    price: 99,
    original_price: '',
    is_free: false,
    is_active: true,
    is_featured: false,
    is_new: true,
    sort_order: 50,
};

const CardsPage: React.FC = () => {
    const [styles, setStyles] = useState<CardStyle[]>([]);
    const [selectedStyle, setSelectedStyle] = useState('classic');
    const [uploadedImages, setUploadedImages] = useState<Map<number, string>>(new Map());
    const [isLoading, setIsLoading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
    const [form, setForm] = useState<StyleFormState>(DEFAULT_FORM);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const batchInputRef = useRef<HTMLInputElement>(null);
    const [pendingCardIndex, setPendingCardIndex] = useState<number | null>(null);

    const currentStyle = styles.find((s) => s.style_key === selectedStyle);
    const isClassic = selectedStyle === 'classic';

    // 載入所有風格（含未完成／已下架）
    const loadStyles = async () => {
        try {
            const allStyles = await getAllStylesForAdmin();
            setStyles(allStyles);
            if (allStyles.length > 0 && !allStyles.some((s) => s.style_key === selectedStyle)) {
                setSelectedStyle(allStyles[0].style_key);
            }
        } catch (err) {
            console.error('Failed to load styles:', err);
        }
    };

    // 載入目前選定風格的圖片
    const loadStyleImages = async (styleKey: string) => {
        if (styleKey === 'classic') {
            const localImages = new Map<number, string>();
            MAJOR_ARCANA.forEach((card, idx) => {
                localImages.set(idx, card.image);
            });
            localImages.set(-1, CARD_BACK_IMAGE);
            setUploadedImages(localImages);
            return;
        }

        setIsLoading(true);
        try {
            const images = await getStyleCardImages(styleKey);
            setUploadedImages(images);
        } catch (err) {
            console.error('Failed to load images:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadStyles();
    }, []);

    useEffect(() => {
        loadStyleImages(selectedStyle);
    }, [selectedStyle]);

    useEffect(() => {
        if (message) {
            const timer = setTimeout(() => setMessage(null), 4000);
            return () => clearTimeout(timer);
        }
    }, [message]);

    // 單張上傳
    const handleSingleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || pendingCardIndex === null) return;

        setIsLoading(true);
        setMessage(null);

        try {
            const url = await uploadCardImage(selectedStyle, pendingCardIndex, file);
            if (url) {
                setUploadedImages((prev) => {
                    const next = new Map(prev);
                    next.set(pendingCardIndex, `${url}?t=${Date.now()}`);
                    return next;
                });
                setMessage({
                    type: 'success',
                    text: `成功上傳 ${pendingCardIndex === -1 ? '牌背' : `${pendingCardIndex}. ${MAJOR_ARCANA[pendingCardIndex]?.nameZh}`}`,
                });
                await loadStyles();
            } else {
                setMessage({ type: 'error', text: '上傳失敗，請確認 Supabase Storage card-images 權限' });
            }
        } catch {
            setMessage({ type: 'error', text: '上傳發生錯誤' });
        } finally {
            setIsLoading(false);
            setPendingCardIndex(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    // 批量上傳（完成後一次同步 DB 進度、封面與樣本）
    const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;

        setIsLoading(true);
        setMessage(null);
        setUploadProgress({ current: 0, total: files.length });

        const uploadList: { cardIndex: number; file: File }[] = [];

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const name = file.name.toLowerCase();

            if (name.includes('back')) {
                uploadList.push({ cardIndex: -1, file });
            } else {
                const match = name.match(/(\d+)/);
                if (match) {
                    const num = parseInt(match[1], 10);
                    if (num >= 0 && num <= 21) {
                        uploadList.push({ cardIndex: num, file });
                    }
                }
            }
        }

        if (uploadList.length === 0) {
            setMessage({
                type: 'error',
                text: '無法識別檔案名稱。請以 0 ~ 21 命名大阿爾卡納（如 0.png ~ 21.png），牌背命名為 back.png',
            });
            setIsLoading(false);
            setUploadProgress(null);
            if (batchInputRef.current) batchInputRef.current.value = '';
            return;
        }

        let successCount = 0;
        for (let i = 0; i < uploadList.length; i++) {
            const { cardIndex, file } = uploadList[i];
            setUploadProgress({ current: i + 1, total: uploadList.length });

            const url = await uploadCardImage(selectedStyle, cardIndex, file, { skipProgressSync: true });
            if (url) {
                successCount++;
                setUploadedImages((prev) => {
                    const next = new Map(prev);
                    next.set(cardIndex, `${url}?t=${Date.now()}`);
                    return next;
                });
            }
        }

        // 統一同步完成度、封面與展示樣本圖
        const synced = await syncStyleMetadataFromStorage(selectedStyle);
        await loadStyles();

        setUploadProgress(null);
        setIsLoading(false);
        setMessage({
            type: successCount > 0 ? 'success' : 'error',
            text: `批量上傳完成：成功 ${successCount} 張（目前共 ${synced.uploadedCount}/23 張${synced.isComplete ? '，已達上架標準！' : ''}）`,
        });

        if (batchInputRef.current) batchInputRef.current.value = '';
    };

    // 手動同步 Storage 圖片狀態與封面／樣本圖
    const handleSyncMetadata = async () => {
        if (isClassic) return;
        setIsLoading(true);
        try {
            const synced = await syncStyleMetadataFromStorage(selectedStyle);
            await loadStyleImages(selectedStyle);
            await loadStyles();
            setMessage({
                type: 'success',
                text: `同步完成：已偵測 ${synced.uploadedCount}/23 張圖片${synced.isComplete ? '（已自動標記完成上架）' : '（尚未滿 23 張）'}`,
            });
        } finally {
            setIsLoading(false);
        }
    };

    // 指定某張已上傳牌為商店主封面圖
    const handleSetAsCover = async (cardIndex: number) => {
        if (!currentStyle || isClassic) return;
        const rawUrl = uploadedImages.get(cardIndex)?.split('?')[0];
        if (!rawUrl) return;

        setIsLoading(true);
        try {
            const res = await updateCardStyle(currentStyle.id, { preview_image_url: rawUrl });
            setMessage({ type: res.success ? 'success' : 'error', text: res.success ? `已將「${MAJOR_ARCANA[cardIndex]?.nameZh}」設為商店封面！` : res.message });
            if (res.success) await loadStyles();
        } finally {
            setIsLoading(false);
        }
    };

    // 刪除單張圖片
    const handleDeleteImage = async (cardIndex: number) => {
        if (!confirm(`確定要刪除 ${cardIndex === -1 ? '牌背' : MAJOR_ARCANA[cardIndex]?.nameZh} 嗎？`)) {
            return;
        }

        setIsLoading(true);
        const success = await deleteCardImage(selectedStyle, cardIndex);

        if (success) {
            setUploadedImages((prev) => {
                const next = new Map(prev);
                next.delete(cardIndex);
                return next;
            });
            setMessage({ type: 'success', text: '圖片已刪除並同步完成度' });
            await loadStyles();
        } else {
            setMessage({ type: 'error', text: '刪除失敗' });
        }

        setIsLoading(false);
    };

    // 點擊牌卡觸發單張上傳
    const handleCardClick = (cardIndex: number) => {
        if (isClassic) return;
        setPendingCardIndex(cardIndex);
        fileInputRef.current?.click();
    };

    // 開啟新增 Modal
    const openCreateModal = () => {
        setForm({ ...DEFAULT_FORM, sort_order: (styles.length + 1) * 10 });
        setModalMode('create');
    };

    // 開啟編輯 Modal
    const openEditModal = () => {
        if (!currentStyle) return;
        setForm({
            style_key: currentStyle.style_key,
            name_zh: currentStyle.name_zh || '',
            name_en: currentStyle.name_en || '',
            description_zh: currentStyle.description_zh || '',
            description_en: currentStyle.description_en || '',
            primary_color: currentStyle.primary_color || '#d4af37',
            category: currentStyle.category || 'modern',
            price: Number(currentStyle.price || 0),
            original_price: currentStyle.original_price ? String(currentStyle.original_price) : '',
            is_free: Boolean(currentStyle.is_free),
            is_active: Boolean(currentStyle.is_active),
            is_featured: Boolean(currentStyle.is_featured),
            is_new: Boolean(currentStyle.is_new),
            sort_order: Number(currentStyle.sort_order ?? 100),
        });
        setModalMode('edit');
    };

    // 儲存新增或編輯
    const handleSaveModal = async () => {
        if (!form.name_zh.trim() || !form.name_en.trim()) {
            setMessage({ type: 'error', text: '請填寫中文與英文名稱' });
            return;
        }

        if (modalMode === 'create') {
            if (!form.style_key.trim() || !/^[a-z0-9_]+$/.test(form.style_key.trim())) {
                setMessage({ type: 'error', text: '風格 ID 僅限小寫英文、數字與底線（例如 celestial_gold）' });
                return;
            }
        }

        setIsLoading(true);
        setMessage(null);

        try {
            const origPriceNum = form.original_price.trim() ? Number(form.original_price) : null;

            if (modalMode === 'create') {
                const res = await createCardStyle({
                    style_key: form.style_key.trim().toLowerCase(),
                    name_zh: form.name_zh.trim(),
                    name_en: form.name_en.trim(),
                    description_zh: form.description_zh.trim(),
                    description_en: form.description_en.trim(),
                    primary_color: form.primary_color,
                    category: form.category,
                    price: form.is_free ? 0 : Math.max(0, Number(form.price)),
                    original_price: form.is_free ? null : origPriceNum,
                    is_free: form.is_free,
                    is_active: form.is_active,
                    is_featured: form.is_featured,
                    is_new: form.is_new,
                    sort_order: Number(form.sort_order) || 100,
                });

                if (res.success && res.style) {
                    setMessage({ type: 'success', text: res.message });
                    setModalMode(null);
                    await loadStyles();
                    setSelectedStyle(res.style.style_key);
                } else {
                    setMessage({ type: 'error', text: res.message });
                }
            } else if (modalMode === 'edit' && currentStyle) {
                const res = await updateCardStyle(currentStyle.id, {
                    name_zh: form.name_zh.trim(),
                    name_en: form.name_en.trim(),
                    description_zh: form.description_zh.trim() || null,
                    description_en: form.description_en.trim() || null,
                    primary_color: form.primary_color,
                    category: form.category,
                    price: form.is_free ? 0 : Math.max(0, Number(form.price)),
                    original_price: form.is_free ? null : origPriceNum,
                    is_free: form.is_free,
                    is_active: form.is_active,
                    is_featured: form.is_featured,
                    is_new: form.is_new,
                    sort_order: Number(form.sort_order) || 100,
                });

                if (res.success) {
                    setMessage({ type: 'success', text: res.message });
                    setModalMode(null);
                    await loadStyles();
                } else {
                    setMessage({ type: 'error', text: res.message });
                }
            }
        } finally {
            setIsLoading(false);
        }
    };

    // 快速切換上架／下架
    const handleToggleActive = async () => {
        if (!currentStyle || isClassic) return;
        setIsLoading(true);
        try {
            const nextActive = !currentStyle.is_active;
            const res = await updateCardStyle(currentStyle.id, { is_active: nextActive });
            if (res.success) {
                setMessage({ type: 'success', text: nextActive ? '已設為上架狀態' : '已暫時下架（不顯示於商店）' });
                await loadStyles();
            } else {
                setMessage({ type: 'error', text: res.message });
            }
        } finally {
            setIsLoading(false);
        }
    };

    // 刪除整個自訂風格
    const handleDeleteStyle = async () => {
        if (!currentStyle || isClassic) return;
        if (!confirm(`確定要永久刪除「${currentStyle.name_zh}」及其所有圖片嗎？此操作無法復原！`)) {
            return;
        }
        setIsLoading(true);
        try {
            await deleteStyleImages(currentStyle.style_key);
            const res = await deleteCardStyle(currentStyle.id, currentStyle.style_key);
            if (res.success) {
                setMessage({ type: 'success', text: '已刪除牌面風格與所有圖片' });
                setModalMode(null);
                setSelectedStyle('classic');
                await loadStyles();
            } else {
                setMessage({ type: 'error', text: res.message });
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleCopyProductId = (styleKey: string) => {
        const pid = getStyleStoreProductId(styleKey);
        navigator.clipboard?.writeText(pid).then(() => {
            setMessage({ type: 'success', text: `已複製商店商品 ID：${pid}` });
        });
    };

    const currentAccent = currentStyle?.primary_color || '#d4af37';
    const currentUploadedCount = uploadedImages.size;
    const isCurrentReadyForSale = Boolean(currentStyle?.is_active && (isClassic || currentUploadedCount >= 23));

    return (
        <div className="space-y-6">
            {/* 隱藏檔案輸入 */}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleSingleUpload}
            />
            <input
                ref={batchInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleBatchUpload}
            />

            {/* 提示訊息 */}
            {message && (
                <div
                    className={`p-4 rounded-xl border ${
                        message.type === 'success'
                            ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                            : 'bg-red-500/15 border-red-500/50 text-red-300'
                    }`}
                >
                    {message.text}
                </div>
            )}

            {/* 批量上傳進度條 */}
            {uploadProgress && (
                <div className="bg-blue-500/15 border border-blue-500/40 p-4 rounded-xl">
                    <div className="flex items-center gap-4">
                        <div className="w-7 h-7 border-4 border-blue-500/20 border-t-blue-400 rounded-full animate-spin" />
                        <div className="flex-1">
                            <p className="text-blue-300 font-medium text-sm">正在自動轉檔 WebP 並上傳...</p>
                            <div className="w-full bg-gray-800 rounded-full h-2 mt-2">
                                <div
                                    className="bg-blue-500 h-2 rounded-full transition-all"
                                    style={{ width: `${(uploadProgress.current / uploadProgress.total) * 100}%` }}
                                />
                            </div>
                            <p className="text-gray-400 text-xs mt-1">
                                {uploadProgress.current} / {uploadProgress.total}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* 頂部操作列 */}
            <div className="flex gap-3 flex-wrap items-center justify-between bg-gray-800/80 p-4 rounded-xl border border-gray-700">
                <div className="flex gap-3 flex-wrap items-center">
                    <select
                        value={selectedStyle}
                        onChange={(e) => setSelectedStyle(e.target.value)}
                        className="bg-gray-900 border border-gray-600 rounded-lg px-4 py-2.5 text-white min-w-60 text-sm"
                        disabled={isLoading}
                    >
                        {styles.map((style) => {
                            const count = style.style_key === 'classic' ? 23 : (style.cards_uploaded ?? 0);
                            const statusTag = !style.is_active ? '[下架]' : count >= 23 ? '[已上架]' : `[${count}/23]`;
                            return (
                                <option key={style.style_key} value={style.style_key}>
                                    {style.name_zh} {statusTag} {style.is_free ? '免費' : `NT$${style.price}`}
                                </option>
                            );
                        })}
                    </select>

                    <button
                        type="button"
                        onClick={openCreateModal}
                        disabled={isLoading}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
                    >
                        ➕ 新增牌面風格
                    </button>

                    {currentStyle && (
                        <button
                            type="button"
                            onClick={openEditModal}
                            disabled={isLoading}
                            className="px-4 py-2.5 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                        >
                            ✏️ 編輯定價與設定
                        </button>
                    )}
                </div>

                <div className="flex gap-2 flex-wrap items-center">
                    {!isClassic && (
                        <>
                            <button
                                type="button"
                                onClick={() => batchInputRef.current?.click()}
                                disabled={isLoading}
                                className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-black rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
                            >
                                📁 批量上傳 23 張
                            </button>
                            <button
                                type="button"
                                onClick={handleSyncMetadata}
                                disabled={isLoading}
                                className="px-3.5 py-2.5 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-lg text-sm transition-colors disabled:opacity-50"
                                title="重新掃描 Storage 並更新完成度、封面與樣本圖"
                            >
                                🔄 同步圖檔狀態
                            </button>
                        </>
                    )}
                    {isLoading && (
                        <div className="w-5 h-5 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
                    )}
                </div>
            </div>

            {/* 當前風格資訊總覽卡 */}
            {currentStyle && (
                <div
                    className="p-5 rounded-xl border flex flex-col md:flex-row md:items-center gap-4"
                    style={{
                        borderColor: `${currentAccent}45`,
                        backgroundColor: `${currentAccent}12`,
                    }}
                >
                    <div className="w-16 h-24 rounded-lg overflow-hidden border border-white/20 shrink-0 bg-gray-900">
                        <img
                            src={resolveStylePreviewUrl(currentStyle)}
                            alt={currentStyle.name_zh}
                            className="w-full h-full object-cover"
                        />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-bold text-xl" style={{ color: currentAccent }}>
                                {currentStyle.name_zh}
                            </h2>
                            <span className="text-gray-400 text-sm">({currentStyle.name_en})</span>
                            {isClassic ? (
                                <span className="px-2 py-0.5 bg-emerald-500/20 rounded-full text-xs text-emerald-300">
                                    ✓ 系統內建免費
                                </span>
                            ) : isCurrentReadyForSale ? (
                                <span className="px-2 py-0.5 bg-emerald-500/20 border border-emerald-500/40 rounded-full text-xs text-emerald-300">
                                    🟢 商店上架販售中
                                </span>
                            ) : !currentStyle.is_active ? (
                                <span className="px-2 py-0.5 bg-gray-700 rounded-full text-xs text-gray-300">
                                    ⏸️ 已手動下架
                                </span>
                            ) : (
                                <span className="px-2 py-0.5 bg-amber-500/20 border border-amber-500/40 rounded-full text-xs text-amber-300">
                                    ⚠️ 草稿（滿 23 張自動於商店顯示）
                                </span>
                            )}
                            {currentStyle.is_featured && (
                                <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 rounded-full text-xs">★ 精選</span>
                            )}
                            {currentStyle.is_new && (
                                <span className="px-2 py-0.5 bg-blue-500/20 text-blue-300 rounded-full text-xs">NEW</span>
                            )}
                        </div>

                        <p className="text-gray-300 text-sm">
                            {currentStyle.description_zh || '尚未填寫中文簡介（可點擊上方「編輯定價與設定」補充）'}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400 pt-1">
                            <span>
                                定價：<strong className="text-amber-400">{currentStyle.is_free ? '免費' : `NT$ ${Number(currentStyle.price).toLocaleString()}`}</strong>
                                {currentStyle.original_price && !currentStyle.is_free && (
                                    <span className="line-through ml-1 text-gray-500">NT$ {currentStyle.original_price}</span>
                                )}
                            </span>
                            <span>·</span>
                            <span>已售：<strong className="text-white">{currentStyle.purchase_count || 0}</strong> 套</span>
                            {!currentStyle.is_free && (
                                <>
                                    <span>·</span>
                                    <button
                                        type="button"
                                        onClick={() => handleCopyProductId(currentStyle.style_key)}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gray-900/80 border border-gray-600 hover:border-amber-400 text-gray-200 font-mono"
                                        title="複製 Google Play / App Store / RevenueCat 商品 ID"
                                    >
                                        <span>SKU: {getStyleStoreProductId(currentStyle.style_key)}</span>
                                        <span className="text-amber-400">📋</span>
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                        <div className="text-right">
                            <p className="text-2xl font-bold" style={{ color: currentAccent }}>
                                {currentUploadedCount}/23
                            </p>
                            <p className="text-gray-400 text-xs">已上傳圖檔</p>
                        </div>
                        {!isClassic && (
                            <button
                                type="button"
                                onClick={handleToggleActive}
                                disabled={isLoading}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                    currentStyle.is_active
                                        ? 'bg-gray-700 hover:bg-red-600/80 text-gray-200'
                                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                }`}
                            >
                                {currentStyle.is_active ? '⏸️ 暫時下架' : '▶️ 立即上架'}
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* 上傳操作說明 */}
            {!isClassic && (
                <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-4 text-gray-400 text-sm space-y-1">
                    <p>
                        💡 <strong className="text-white">上架流程：</strong>
                        1. 點擊「新增牌面風格」建立商品與定價 → 2. 使用「批量上傳」一次選取 <code className="bg-gray-900 px-1.5 py-0.5 rounded text-amber-300">0.png ~ 21.png</code> 與 <code className="bg-gray-900 px-1.5 py-0.5 rounded text-amber-300">back.png</code> → 3. 滿 23 張即自動轉 WebP、產生樣本預覽並顯示於牌面商店！
                    </p>
                    <p className="text-xs text-gray-500">
                        📱 若要透過 Google Play / App Store 內購販售，請複製上方 <strong className="text-gray-300">SKU</strong> 至雙商店與 RevenueCat 建立對應非消耗型商品即可。
                    </p>
                </div>
            )}

            {/* 22 張大阿爾卡那 */}
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <h3 className="text-lg font-bold text-white mb-4">
                    🎴 22 張大阿爾卡那
                    <span className="text-gray-400 text-sm font-normal ml-2">
                        ({[...uploadedImages.keys()].filter((k) => k >= 0).length}/22 已上傳)
                    </span>
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3.5">
                    {MAJOR_ARCANA.map((card, idx) => {
                        const imageUrl = uploadedImages.get(idx);
                        const hasImage = !!imageUrl;
                        const cleanUrl = imageUrl?.split('?')[0];
                        const isCover = Boolean(cleanUrl && currentStyle?.preview_image_url === cleanUrl);

                        return (
                            <div
                                key={idx}
                                className={`aspect-[2/3] bg-gray-900 rounded-lg border-2 flex items-center justify-center overflow-hidden relative group transition-all ${
                                    isCover
                                        ? 'border-amber-400 shadow-lg shadow-amber-500/20'
                                        : hasImage
                                            ? 'border-emerald-500/35 hover:border-emerald-400'
                                            : 'border-gray-700 hover:border-amber-500 cursor-pointer'
                                }`}
                                onClick={() => !hasImage && handleCardClick(idx)}
                            >
                                {hasImage ? (
                                    <>
                                        <img
                                            src={imageUrl}
                                            alt={card.nameZh}
                                            className="w-full h-full object-cover"
                                            loading="lazy"
                                        />
                                        {isCover && (
                                            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-amber-500 text-black text-[9px] font-bold shadow">
                                                封面
                                            </span>
                                        )}
                                        <div className="absolute inset-0 bg-black/85 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-2 gap-1.5">
                                            <span className="text-amber-400 text-xs font-bold">{idx}</span>
                                            <span className="text-white text-xs text-center">{card.nameZh}</span>
                                            {!isClassic && (
                                                <>
                                                    {!isCover && (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleSetAsCover(idx);
                                                            }}
                                                            className="px-2 py-0.5 rounded bg-amber-500/25 hover:bg-amber-500 text-amber-300 hover:text-black text-[10px] font-bold transition-colors"
                                                        >
                                                            設為封面
                                                        </button>
                                                    )}
                                                    <div className="flex gap-3 mt-0.5">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleCardClick(idx);
                                                            }}
                                                            className="text-blue-400 text-xs hover:text-blue-300"
                                                        >
                                                            換
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleDeleteImage(idx);
                                                            }}
                                                            className="text-red-400 text-xs hover:text-red-300"
                                                        >
                                                            刪
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-center p-2">
                                        <span className="text-2xl text-gray-600">+</span>
                                        <p className="text-gray-400 text-xs mt-1">{idx}</p>
                                        <p className="text-gray-500 text-[10px] mt-0.5 truncate">{card.nameZh}</p>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* 專屬牌背 */}
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <h3 className="text-lg font-bold text-white mb-4">
                    🔮 專屬牌背
                    {uploadedImages.has(-1) && <span className="text-emerald-400 text-sm font-normal ml-2">(已上傳)</span>}
                </h3>
                <div className="flex gap-5 items-start">
                    <div
                        className={`w-32 aspect-[2/3] bg-gray-900 rounded-lg border-2 overflow-hidden relative group transition-all ${
                            uploadedImages.has(-1)
                                ? 'border-emerald-500/40 hover:border-emerald-400'
                                : 'border-gray-700 hover:border-amber-500 cursor-pointer'
                        }`}
                        onClick={() => !uploadedImages.has(-1) && handleCardClick(-1)}
                    >
                        {uploadedImages.has(-1) ? (
                            <>
                                <img
                                    src={uploadedImages.get(-1)}
                                    alt="牌背"
                                    className="w-full h-full object-cover"
                                />
                                {!isClassic && (
                                    <div className="absolute inset-0 bg-black/80 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleCardClick(-1);
                                            }}
                                            className="text-blue-400 text-sm hover:text-blue-300"
                                        >
                                            更換
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDeleteImage(-1);
                                            }}
                                            className="text-red-400 text-sm hover:text-red-300"
                                        >
                                            刪除
                                        </button>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center">
                                <span className="text-2xl text-gray-600">+</span>
                                <p className="text-gray-500 text-xs mt-2">點擊上傳</p>
                            </div>
                        )}
                    </div>
                    <div className="text-gray-400 text-sm space-y-1">
                        <p>建議尺寸：<strong className="text-white">600 x 900 px</strong>（2:3 比例）</p>
                        <p>格式：PNG / JPG / WebP（上傳時自動最佳化轉為 WebP）</p>
                        <p className="text-xs text-gray-500">使用者切換至此牌組時，洗牌、每日卡與翻牌皆會套用這張專屬牌背。</p>
                    </div>
                </div>
            </div>

            {/* 所有風格快覽清單 */}
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <h3 className="text-lg font-bold text-white mb-4">📋 全部牌面風格 ({styles.length} 種)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {styles.map((style) => {
                        const uploaded = style.style_key === 'classic' ? 23 : (style.cards_uploaded ?? 0);
                        const isComplete = style.style_key === 'classic' || Boolean(style.is_complete) || uploaded >= 23;
                        const isLive = isComplete && style.is_active;

                        return (
                            <div
                                key={style.style_key}
                                className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${
                                    selectedStyle === style.style_key
                                        ? 'border-amber-500 bg-amber-500/10'
                                        : 'border-gray-700 hover:border-gray-500 bg-gray-900/50'
                                }`}
                                onClick={() => setSelectedStyle(style.style_key)}
                            >
                                <div className="w-10 h-14 rounded-md overflow-hidden border border-white/15 shrink-0 bg-gray-800 flex items-center justify-center">
                                    {uploaded > 0 ? (
                                        <img
                                            src={resolveStylePreviewUrl(style)}
                                            alt={style.name_zh}
                                            className="w-full h-full object-cover"
                                            loading="lazy"
                                        />
                                    ) : (
                                        <span
                                            className="w-6 h-6 rounded-full"
                                            style={{ backgroundColor: style.primary_color || '#d4af37' }}
                                        />
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-white text-sm font-bold truncate">{style.name_zh}</p>
                                    <p className="text-gray-400 text-xs truncate">{style.name_en}</p>
                                    <div className="flex items-center gap-2 mt-1 text-[11px]">
                                        <span className="text-amber-400 font-medium">
                                            {style.is_free ? '免費' : `NT$${Number(style.price).toLocaleString()}`}
                                        </span>
                                        <span className="text-gray-500">· 已售 {style.purchase_count || 0}</span>
                                    </div>
                                </div>
                                <div className="shrink-0">
                                    {!style.is_active ? (
                                        <span className="px-2 py-0.5 bg-gray-700 rounded text-[10px] text-gray-300">下架</span>
                                    ) : isLive ? (
                                        <span className="px-2 py-0.5 bg-emerald-500/20 rounded text-[10px] text-emerald-300 font-bold">
                                            上架中
                                        </span>
                                    ) : uploaded > 0 ? (
                                        <span className="px-2 py-0.5 bg-amber-500/20 rounded text-[10px] text-amber-300">
                                            {uploaded}/23
                                        </span>
                                    ) : (
                                        <span className="px-2 py-0.5 bg-gray-800 border border-gray-700 rounded text-[10px] text-gray-400">
                                            待上傳
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* 新增／編輯風格 Modal */}
            {modalMode && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                    <div className="bg-gray-800 rounded-2xl border border-gray-700 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b border-gray-700 flex items-center justify-between sticky top-0 bg-gray-800 z-10">
                            <h3 className="text-xl font-bold text-white">
                                {modalMode === 'create' ? '➕ 新增牌面風格' : `✏️ 編輯風格：${currentStyle?.name_zh}`}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setModalMode(null)}
                                className="text-gray-400 hover:text-white text-2xl"
                            >
                                ×
                            </button>
                        </div>

                        <div className="p-6 space-y-5">
                            {/* 風格 ID */}
                            <div>
                                <label className="block text-sm font-medium text-white mb-1.5">
                                    風格 ID (英文小寫) <span className="text-red-400">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={form.style_key}
                                    disabled={modalMode === 'edit'}
                                    onChange={(e) => setForm({ ...form, style_key: e.target.value.toLowerCase() })}
                                    placeholder="steampunk_gold"
                                    className="w-full px-4 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white disabled:opacity-60 focus:outline-none focus:border-amber-500 font-mono"
                                />
                                <p className="text-xs text-gray-400 mt-1">
                                    對應雙商店商品 ID：<code className="text-amber-300">aetheris_style_{form.style_key || 'xxx'}</code>
                                </p>
                            </div>

                            {/* 中英文名稱 */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-white mb-1.5">
                                        中文名稱 <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={form.name_zh}
                                        onChange={(e) => setForm({ ...form, name_zh: e.target.value })}
                                        placeholder="蒸汽黃金"
                                        className="w-full px-4 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-amber-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-white mb-1.5">
                                        英文名稱 <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={form.name_en}
                                        onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                                        placeholder="Steampunk Gold"
                                        className="w-full px-4 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-amber-500"
                                    />
                                </div>
                            </div>

                            {/* 中英文簡介 */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-white mb-1.5">中文簡介</label>
                                    <textarea
                                        value={form.description_zh}
                                        onChange={(e) => setForm({ ...form, description_zh: e.target.value })}
                                        placeholder="復古齒輪與金箔藝術融合..."
                                        rows={3}
                                        className="w-full px-3.5 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-amber-500 resize-none text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-white mb-1.5">英文簡介（歐美市場顯示）</label>
                                    <textarea
                                        value={form.description_en}
                                        onChange={(e) => setForm({ ...form, description_en: e.target.value })}
                                        placeholder="Victorian clockwork meets gilded gold foil art..."
                                        rows={3}
                                        className="w-full px-3.5 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-amber-500 resize-none text-sm"
                                    />
                                </div>
                            </div>

                            {/* 主題色 + 分類 + 排序 */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-white mb-1.5">主題色</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="color"
                                            value={form.primary_color}
                                            onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                                            className="w-12 h-10 rounded cursor-pointer bg-transparent"
                                        />
                                        <input
                                            type="text"
                                            value={form.primary_color}
                                            onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                                            className="flex-1 min-w-0 px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm font-mono"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-white mb-1.5">分類</label>
                                    <select
                                        value={form.category}
                                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                                        className="w-full px-3.5 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm"
                                    >
                                        {Object.entries(STYLE_CATEGORIES).map(([key, { name_zh }]) => (
                                            <option key={key} value={key}>{name_zh}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-white mb-1.5">排序權重（小在前）</label>
                                    <input
                                        type="number"
                                        value={form.sort_order}
                                        onChange={(e) => setForm({ ...form, sort_order: parseInt(e.target.value, 10) || 0 })}
                                        className="w-full px-3.5 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm"
                                    />
                                </div>
                            </div>

                            {/* 定價設定 */}
                            <div className="p-4 rounded-xl bg-gray-900/60 border border-gray-700 space-y-3">
                                <label className="block text-sm font-medium text-white">價格設定（Web 版台幣定價）</label>
                                <div className="flex flex-wrap items-center gap-5">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="radio"
                                            checked={form.is_free}
                                            onChange={() => setForm({ ...form, is_free: true, price: 0, original_price: '' })}
                                            className="w-4 h-4"
                                        />
                                        <span className="text-white text-sm">免費贈送</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="radio"
                                            checked={!form.is_free}
                                            onChange={() => setForm({ ...form, is_free: false, price: form.price || 99 })}
                                            className="w-4 h-4"
                                        />
                                        <span className="text-white text-sm">付費購買</span>
                                    </label>
                                </div>

                                {!form.is_free && (
                                    <div className="grid grid-cols-2 gap-4 pt-1">
                                        <div>
                                            <label className="block text-xs text-gray-400 mb-1">售價 (NT$)</label>
                                            <input
                                                type="number"
                                                min={0}
                                                value={form.price}
                                                onChange={(e) => setForm({ ...form, price: parseInt(e.target.value, 10) || 0 })}
                                                className="w-full px-3.5 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs text-gray-400 mb-1">原價刪除線 (選填，做折扣用)</label>
                                            <input
                                                type="number"
                                                min={0}
                                                value={form.original_price}
                                                onChange={(e) => setForm({ ...form, original_price: e.target.value })}
                                                placeholder="例如 199"
                                                className="w-full px-3.5 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* 上架與行銷標籤 */}
                            <div className="flex flex-wrap gap-6">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={form.is_active}
                                        disabled={modalMode === 'edit' && isClassic}
                                        onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                                        className="w-4 h-4 rounded"
                                    />
                                    <span className="text-sm text-white">上架中（滿 23 張即顯示於商店）</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={form.is_featured}
                                        onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                                        className="w-4 h-4 rounded"
                                    />
                                    <span className="text-sm text-amber-300">★ 精選推薦</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={form.is_new}
                                        onChange={(e) => setForm({ ...form, is_new: e.target.checked })}
                                        className="w-4 h-4 rounded"
                                    />
                                    <span className="text-sm text-blue-300">NEW 新品標籤</span>
                                </label>
                            </div>
                        </div>

                        <div className="p-6 border-t border-gray-700 flex items-center justify-between gap-4">
                            <div>
                                {modalMode === 'edit' && !isClassic && (
                                    <button
                                        type="button"
                                        onClick={handleDeleteStyle}
                                        disabled={isLoading}
                                        className="px-4 py-2.5 bg-red-900/50 hover:bg-red-700 text-red-200 rounded-lg text-sm transition-colors disabled:opacity-50"
                                    >
                                        🗑️ 刪除此風格
                                    </button>
                                )}
                            </div>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setModalMode(null)}
                                    className="px-5 py-2.5 bg-gray-700 text-white rounded-lg hover:bg-gray-600 text-sm"
                                >
                                    取消
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSaveModal}
                                    disabled={isLoading}
                                    className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold rounded-lg text-sm disabled:opacity-50"
                                >
                                    {isLoading ? '儲存中...' : modalMode === 'create' ? '建立風格' : '儲存變更'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CardsPage;
