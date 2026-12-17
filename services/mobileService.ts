/**
 * Mobile Platform Utilities
 * 處理 Capacitor 原生功能整合
 */

import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { App } from '@capacitor/app';

/**
 * 檢查是否在原生平台運行
 */
export const isNativePlatform = (): boolean => {
    return Capacitor.isNativePlatform();
};

/**
 * 獲取當前平台
 */
export const getPlatform = (): 'ios' | 'android' | 'web' => {
    return Capacitor.getPlatform() as 'ios' | 'android' | 'web';
};

let mobileInitialized = false;
let backButtonHandler: (() => boolean) | null = null;

/**
 * 註冊自訂 Android 返回鍵攔截器（回傳 true 表示已處理，不需最小化 App）
 */
export const setBackButtonHandler = (handler: (() => boolean) | null): void => {
    backButtonHandler = handler;
};

/**
 * 初始化移動端設定
 */
export const initMobileApp = async (onBackButton?: () => boolean): Promise<void> => {
    if (onBackButton) {
        backButtonHandler = onBackButton;
    }
    if (!isNativePlatform() || mobileInitialized) return;
    mobileInitialized = true;

    try {
        // 設定狀態列（明確關閉覆蓋 WebView，避免內容鑽入上方訊息列）
        await StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
        await StatusBar.setStyle({ style: Style.Dark });
        await StatusBar.setBackgroundColor({ color: '#050505' });

        // 隱藏啟動畫面 (延遲以確保 UI 準備好)
        setTimeout(async () => {
            await SplashScreen.hide({
                fadeOutDuration: 500
            });
        }, 100);

        // 監聽返回鍵 (Android)：優先交由 App 內部頁面／彈窗處理
        App.addListener('backButton', ({ canGoBack }) => {
            if (backButtonHandler && backButtonHandler()) {
                return;
            }
            if (canGoBack) {
                window.history.back();
            } else {
                // 在主頁面按返回鍵，最小化 app 而非退出
                App.minimizeApp();
            }
        });

        // 監聽應用狀態變化
        App.addListener('appStateChange', ({ isActive }) => {
            if (isActive) {
                StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
            }
        });

        // 監聽 Deep Link 回跳（Google OAuth / 魔法連結驗證完成回到 App，並自動關閉 Chrome Custom Tabs）
        App.addListener('appUrlOpen', async ({ url }) => {
            if (url && url.startsWith('com.aetheris.tarot://auth')) {
                const { handleNativeAuthCallbackUrl } = await import('./supabaseAuthService');
                await handleNativeAuthCallbackUrl(url);
                try {
                    const { Browser } = await import('@capacitor/browser');
                    await Browser.close();
                } catch {
                    // Android Chrome Custom Tabs 會隨 Deep Link 自動退場，忽略 close 錯誤
                }
            }
        });

    } catch (error) {
        console.warn('Mobile init error:', error);
    }
};

/**
 * 觸發輕微震動反饋
 */
export const hapticFeedback = async (style: 'light' | 'medium' | 'heavy' = 'light'): Promise<void> => {
    if (!isNativePlatform()) return;

    try {
        const impactStyle = {
            light: ImpactStyle.Light,
            medium: ImpactStyle.Medium,
            heavy: ImpactStyle.Heavy,
        }[style];

        await Haptics.impact({ style: impactStyle });
    } catch (error) {
        console.warn('Haptic error:', error);
    }
};

/**
 * 觸發選擇震動
 */
export const hapticSelection = async (): Promise<void> => {
    if (!isNativePlatform()) return;

    try {
        await Haptics.selectionStart();
        await Haptics.selectionChanged();
        await Haptics.selectionEnd();
    } catch (error) {
        console.warn('Haptic selection error:', error);
    }
};

/**
 * 觸發通知震動
 */
export const hapticNotification = async (type: 'success' | 'warning' | 'error' = 'success'): Promise<void> => {
    if (!isNativePlatform()) return;

    try {
        const notificationType = {
            success: NotificationType.Success,
            warning: NotificationType.Warning,
            error: NotificationType.Error,
        }[type];

        await Haptics.notification({ type: notificationType });
    } catch (error) {
        console.warn('Haptic notification error:', error);
    }
};

/**
 * 顯示/隱藏狀態列
 */
export const toggleStatusBar = async (show: boolean): Promise<void> => {
    if (!isNativePlatform()) return;

    try {
        if (show) {
            await StatusBar.show();
        } else {
            await StatusBar.hide();
        }
    } catch (error) {
        console.warn('StatusBar error:', error);
    }
};

export interface NativeShareResult {
    shared: boolean;
    cancelled?: boolean;
}

/**
 * 原生行動端 PDF 神諭報告分享（將 PDF 寫入 Cache 並透過 Android / iOS 原生分享面板送出真正的 .pdf 檔案）
 */
export const shareNativePdf = async (
    base64Pdf: string,
    fileName: string,
    title: string,
    text: string
): Promise<NativeShareResult> => {
    if (!isNativePlatform()) {
        return { shared: false };
    }

    try {
        const [{ Filesystem, Directory }, { Share }] = await Promise.all([
            import('@capacitor/filesystem'),
            import('@capacitor/share'),
        ]);

        const safeName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;

        await Filesystem.writeFile({
            path: safeName,
            data: base64Pdf,
            directory: Directory.Cache,
        });

        const { uri } = await Filesystem.getUri({
            path: safeName,
            directory: Directory.Cache,
        });

        await Share.share({
            title,
            text,
            files: [uri],
            dialogTitle: title,
        });

        return { shared: true };
    } catch (err: any) {
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('cancel') || msg.includes('abort') || msg.includes('dismiss')) {
            return { shared: false, cancelled: true };
        }
        console.warn('[MobileShare] shareNativePdf failed:', err);
        return { shared: false };
    }
};

/**
 * 原生行動端圖文一體分享（將 PNG 寫入 Cache 並透過 Android / iOS 原生分享面板同時帶出圖卡與完整解讀文字）
 */
export const shareNativeImageAndText = async (
    dataUrl: string,
    title: string,
    text: string
): Promise<NativeShareResult> => {
    if (!isNativePlatform()) {
        return { shared: false };
    }

    try {
        const [{ Filesystem, Directory }, { Share }] = await Promise.all([
            import('@capacitor/filesystem'),
            import('@capacitor/share'),
        ]);

        const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        const fileName = `aetheris-oracle-${Date.now()}.png`;

        await Filesystem.writeFile({
            path: fileName,
            data: base64Data,
            directory: Directory.Cache,
        });

        const { uri } = await Filesystem.getUri({
            path: fileName,
            directory: Directory.Cache,
        });

        await Share.share({
            title,
            text,
            files: [uri],
            dialogTitle: title,
        });

        return { shared: true };
    } catch (err: any) {
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('cancel') || msg.includes('abort') || msg.includes('dismiss')) {
            return { shared: false, cancelled: true };
        }
        console.warn('[MobileShare] shareNativeImageAndText failed:', err);
        return { shared: false };
    }
};

/**
 * 原生行動端純文字分享備援（若圖片生成異常仍可開啟系統分享面板）
 */
export const shareNativeText = async (
    title: string,
    text: string
): Promise<NativeShareResult> => {
    if (!isNativePlatform()) {
        return { shared: false };
    }

    try {
        const { Share } = await import('@capacitor/share');
        await Share.share({
            title,
            text,
            dialogTitle: title,
        });
        return { shared: true };
    } catch (err: any) {
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('cancel') || msg.includes('abort') || msg.includes('dismiss')) {
            return { shared: false, cancelled: true };
        }
        console.warn('[MobileShare] shareNativeText failed:', err);
        return { shared: false };
    }
};
