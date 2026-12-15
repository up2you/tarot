/**
 * 雙商店官方內購服務層（Google Play Billing + Apple App Store IAP via RevenueCat）
 *
 * 設計重點：
 * 1. 僅於原生 App（Capacitor Android / iOS）動態載入 @revenuecat/purchases-capacitor，不增加 Web 首屏體積。
 * 2. 以 Supabase user.id（UUID）作為 RevenueCat appUserID，確保 Webhook 收到購買／續訂／退款事件後可 100% 對應回同一會員。
 * 3. 所有商品價格優先顯示 Google Play / App Store 回傳的當地幣別實價（USD / EUR / GBP / TWD / JPY 等）。
 * 4. 內建 restoreNativePurchases()（Apple App Store 審核必備功能）。
 */

import { isNativePlatform, getPlatform } from './mobileService';

export interface StoreProductInfo {
  productId: string;
  priceString: string;       // 例如 "$4.99", "€5.49", "NT$ 150"
  price: number;
  currencyCode: string;      // 例如 "USD", "EUR", "TWD"
  title: string;
  description: string;
}

export interface IAPPurchaseResult {
  success: boolean;
  cancelled?: boolean;
  productId?: string;
  message: string;
}

export interface IAPRestoreResult {
  success: boolean;
  hasActiveEntitlement: boolean;
  activeProductIds: string[];
  message: string;
}

/**
 * 站內方案與 Google Play / App Store 標準商品 ID 對照表
 * （請於 Google Play Console / App Store Connect / RevenueCat 建立完全一致的 Product ID）
 */
export const PLAN_TO_STORE_PRODUCT_ID: Record<string, { productId: string; isSubscription: boolean }> = {
  monthly: { productId: 'aetheris_vip_monthly', isSubscription: true },
  yearly: { productId: 'aetheris_vip_yearly', isSubscription: true },
  lifetime: { productId: 'aetheris_vip_lifetime', isSubscription: false },
  credits_5: { productId: 'aetheris_credits_5', isSubscription: false },
  credits_10: { productId: 'aetheris_credits_10', isSubscription: false },
  credits_20: { productId: 'aetheris_credits_20', isSubscription: false },
};

/** 牌面風格轉商店商品 ID */
export const getStyleStoreProductId = (styleKey: string): string =>
  `aetheris_style_${styleKey.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`;

/** 歐美市場建議美金參考定價（供尚未載入商店實價或非中文網頁預覽顯示） */
export const SUGGESTED_USD_PRICES: Record<string, number> = {
  credits_5: 2.99,
  monthly: 6.99,
  yearly: 39.99,
  lifetime: 89.99,
  // 已下架歷史方案保留相容鍵值
  credits_10: 5.99,
  credits_20: 10.99,
};

/** 歐美市場建議美金原價（僅供非中文網頁顯示劃線折扣參考） */
export const SUGGESTED_USD_ORIGINAL_PRICES: Record<string, number> = {
  yearly: 83.88,
};

let isConfigured = false;
let configuredUserId: string | null = null;
const cachedProducts = new Map<string, any>();

function getRevenueCatApiKey(): string {
  const platform = getPlatform();
  if (platform === 'android') {
    return (import.meta.env.VITE_REVENUECAT_GOOGLE_KEY || '').trim();
  }
  if (platform === 'ios') {
    return (import.meta.env.VITE_REVENUECAT_APPLE_KEY || '').trim();
  }
  return '';
}

/** 檢查原生端是否已設定 RevenueCat 公開金鑰 */
export const isIAPConfigured = (): boolean => {
  return isNativePlatform() && Boolean(getRevenueCatApiKey());
};

/**
 * 初始化並綁定 RevenueCat 用戶（登入或 App 啟動時呼叫）
 */
export const initIAP = async (supabaseUserId: string): Promise<boolean> => {
  if (!isNativePlatform()) return false;
  const apiKey = getRevenueCatApiKey();
  if (!apiKey) {
    console.warn('[IAP] RevenueCat API key not configured for platform:', getPlatform());
    return false;
  }

  try {
    const { Purchases } = await import('@revenuecat/purchases-capacitor');

    if (!isConfigured) {
      await Purchases.configure({
        apiKey,
        appUserID: supabaseUserId,
      });
      isConfigured = true;
      configuredUserId = supabaseUserId;
      return true;
    }

    if (configuredUserId !== supabaseUserId) {
      await Purchases.logIn({ appUserID: supabaseUserId });
      configuredUserId = supabaseUserId;
    }
    return true;
  } catch (err) {
    console.error('[IAP] initIAP failed:', err);
    return false;
  }
};

/**
 * 登出 RevenueCat 身分（會員登出時呼叫）
 */
export const logoutIAP = async (): Promise<void> => {
  if (!isNativePlatform() || !isConfigured) return;
  try {
    const { Purchases } = await import('@revenuecat/purchases-capacitor');
    await Purchases.logOut();
    configuredUserId = null;
  } catch {
    // 匿名狀態登出時可能回傳錯誤，可安全忽略
  }
};

/**
 * 向 Google Play / App Store 查詢指定商品的即時當地幣別定價
 */
export const fetchNativeStoreProducts = async (
  items: Array<{ productId: string; isSubscription: boolean }>
): Promise<Record<string, StoreProductInfo>> => {
  const result: Record<string, StoreProductInfo> = {};
  if (!isIAPConfigured() || items.length === 0) return result;

  try {
    const { Purchases, PRODUCT_CATEGORY } = await import('@revenuecat/purchases-capacitor');

    const subIds = items.filter((i) => i.isSubscription).map((i) => i.productId);
    const nonSubIds = items.filter((i) => !i.isSubscription).map((i) => i.productId);

    const batches: Promise<{ products: any[] }>[] = [];
    if (subIds.length > 0) {
      batches.push(Purchases.getProducts({ productIdentifiers: subIds, type: PRODUCT_CATEGORY.SUBSCRIPTION }));
    }
    if (nonSubIds.length > 0) {
      batches.push(Purchases.getProducts({ productIdentifiers: nonSubIds, type: PRODUCT_CATEGORY.NON_SUBSCRIPTION }));
    }

    const responses = await Promise.all(batches);
    for (const res of responses) {
      for (const p of res.products || []) {
        const pid = p.identifier;
        cachedProducts.set(pid, p);
        result[pid] = {
          productId: pid,
          priceString: p.priceString || `${p.currencyCode || 'USD'} ${p.price}`,
          price: Number(p.price || 0),
          currencyCode: p.currencyCode || 'USD',
          title: p.title || pid,
          description: p.description || '',
        };
      }
    }
  } catch (err) {
    console.warn('[IAP] fetchNativeStoreProducts failed:', err);
  }

  return result;
};

/**
 * 發起原生 Google Play / Apple App Store 內購結帳
 */
export const purchaseNativeProduct = async (
  productId: string,
  isSubscription: boolean,
  supabaseUserId: string
): Promise<IAPPurchaseResult> => {
  if (!isNativePlatform()) {
    return { success: false, message: '僅限行動端 App 使用官方內購' };
  }

  if (!isIAPConfigured()) {
    return {
      success: false,
      message: '雙商店內購金鑰尚未設定（VITE_REVENUECAT_GOOGLE_KEY / VITE_REVENUECAT_APPLE_KEY），請先完成 RevenueCat 後台配置。',
    };
  }

  try {
    const ready = await initIAP(supabaseUserId);
    if (!ready) {
      return { success: false, message: '內購服務初始化失敗，請稍後再試' };
    }

    const { Purchases, PRODUCT_CATEGORY } = await import('@revenuecat/purchases-capacitor');

    let storeProduct = cachedProducts.get(productId);
    if (!storeProduct) {
      const { products } = await Purchases.getProducts({
        productIdentifiers: [productId],
        type: isSubscription ? PRODUCT_CATEGORY.SUBSCRIPTION : PRODUCT_CATEGORY.NON_SUBSCRIPTION,
      });
      storeProduct = products?.[0];
      if (storeProduct) {
        cachedProducts.set(productId, storeProduct);
      }
    }

    if (!storeProduct) {
      return {
        success: false,
        message: `商店尚未啟用此商品（${productId}），請確認 Google Play / App Store 商品狀態。`,
      };
    }

    const purchaseResult = await Purchases.purchaseStoreProduct({ product: storeProduct });
    return {
      success: true,
      productId: purchaseResult.productIdentifier || productId,
      message: '購買成功！您的會員權益將於數秒內自動同步。',
    };
  } catch (err: any) {
    // 使用者主動取消付款視窗
    if (err?.userCancelled || err?.code === '1' || err?.code === 1) {
      return { success: false, cancelled: true, message: '已取消購買' };
    }
    console.error('[IAP] purchaseNativeProduct error:', err);
    return {
      success: false,
      message: err?.message || '內購付款失敗，請稍後再試',
    };
  }
};

/**
 * 恢復購買（Apple App Store 審核必備功能，亦支援 Android 換機同步）
 */
export const restoreNativePurchases = async (supabaseUserId: string): Promise<IAPRestoreResult> => {
  if (!isNativePlatform()) {
    return {
      success: false,
      hasActiveEntitlement: false,
      activeProductIds: [],
      message: '恢復購買僅適用於行動端 App',
    };
  }

  if (!isIAPConfigured()) {
    return {
      success: false,
      hasActiveEntitlement: false,
      activeProductIds: [],
      message: '內購服務尚未配置完成',
    };
  }

  try {
    await initIAP(supabaseUserId);
    const { Purchases } = await import('@revenuecat/purchases-capacitor');
    const { customerInfo } = await Purchases.restorePurchases();

    const activeEntitlements = Object.keys(customerInfo?.entitlements?.active || {});
    const activeSubs = customerInfo?.activeSubscriptions || [];
    const activeProductIds = [...new Set([...activeSubs, ...activeEntitlements])];
    const hasActive = activeProductIds.length > 0;

    return {
      success: true,
      hasActiveEntitlement: hasActive,
      activeProductIds,
      message: hasActive
        ? '已成功恢復您的歷史購買與會員權益！'
        : '此商店帳號目前沒有查到有效的可恢復訂閱項目。',
    };
  } catch (err: any) {
    console.error('[IAP] restoreNativePurchases error:', err);
    return {
      success: false,
      hasActiveEntitlement: false,
      activeProductIds: [],
      message: err?.message || '恢復購買失敗，請稍後再試',
    };
  }
};
