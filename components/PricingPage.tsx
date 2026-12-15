/**
 * 價格方案頁面組件
 * 用於顯示訂閱方案和購買選項
 */

import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
    PricingPlan,
    UserAccess,
    getPricingPlans,
    checkUserAccess,
    formatSubscriptionStatus,
    getUserSubscription,
    UserSubscription,
} from '../services/subscriptionService';
import { supabase } from '../services/supabaseClient';
import { isNativePlatform } from '../services/mobileService';
import {
    PLAN_TO_STORE_PRODUCT_ID,
    SUGGESTED_USD_PRICES,
    SUGGESTED_USD_ORIGINAL_PRICES,
    StoreProductInfo,
    fetchNativeStoreProducts,
    purchaseNativeProduct,
    restoreNativePurchases,
} from '../services/iapService';

/** 當網路異常或資料庫尚未執行升級腳本時的標準 4 階梯兜底方案 */
const FALLBACK_PRICING_PLANS: PricingPlan[] = [
    {
        id: 'fallback-credits-5',
        plan_type: 'credits_5',
        name_zh: '5 次 AI 解讀點數',
        name_en: '5 AI Readings',
        price: 79,
        currency: 'TWD',
        original_price: null,
        credits_amount: 5,
        subscription_months: null,
        is_active: true,
        is_popular: false,
    },
    {
        id: 'fallback-monthly',
        plan_type: 'monthly',
        name_zh: '月費 VIP 會員',
        name_en: 'Monthly VIP Pass',
        price: 199,
        currency: 'TWD',
        original_price: null,
        credits_amount: null,
        subscription_months: 1,
        is_active: true,
        is_popular: false,
    },
    {
        id: 'fallback-yearly',
        plan_type: 'yearly',
        name_zh: '年費 VIP 會員',
        name_en: 'Yearly VIP Pass',
        price: 1190,
        currency: 'TWD',
        original_price: 2388,
        credits_amount: null,
        subscription_months: 12,
        is_active: true,
        is_popular: true,
    },
    {
        id: 'fallback-lifetime',
        plan_type: 'lifetime',
        name_zh: '終身 VIP 典藏版',
        name_en: 'Lifetime VIP Edition',
        price: 2990,
        currency: 'TWD',
        original_price: null,
        credits_amount: null,
        subscription_months: 9999,
        is_active: true,
        is_popular: false,
    },
];

interface PricingPageProps {
    onPurchase?: (planType: string) => void;
    onClose?: () => void;
}

const PricingPage: React.FC<PricingPageProps> = ({ onPurchase, onClose }) => {
    const { t, i18n } = useTranslation();
    const [plans, setPlans] = useState<PricingPlan[]>([]);
    const [userAccess, setUserAccess] = useState<UserAccess | null>(null);
    const [userSub, setUserSub] = useState<UserSubscription | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRestoring, setIsRestoring] = useState(false);
    const [storeProducts, setStoreProducts] = useState<Record<string, StoreProductInfo>>({});
    const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const isChinese = i18n.language === 'zh-TW' || i18n.language === 'zh-CN';
    const isNative = isNativePlatform();

    // 載入資料
    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setIsLoading(true);

        // 取得價格方案
        try {
            const pricingPlans = await getPricingPlans();
            const resolvedPlans = pricingPlans.length > 0 ? pricingPlans : FALLBACK_PRICING_PLANS;
            setPlans(resolvedPlans);

            // 原生 App：向 Google Play / App Store 查詢當地幣別即時定價
            if (isNativePlatform() && resolvedPlans.length > 0) {
                const items = resolvedPlans
                    .map((p) => PLAN_TO_STORE_PRODUCT_ID[p.plan_type])
                    .filter(Boolean);
                const fetched = await fetchNativeStoreProducts(items);
                setStoreProducts(fetched);
            }
        } catch (e) {
            console.warn('[PricingPage] getPricingPlans failed');
            setPlans(FALLBACK_PRICING_PLANS);
        }

        // 取得用戶狀態
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            try {
                const access = await checkUserAccess(user.id);
                setUserAccess(access);
            } catch (e) {
                console.warn('[PricingPage] checkUserAccess failed');
            }
            try {
                const sub = await getUserSubscription(user.id);
                setUserSub(sub);
            } catch (e) {
                console.warn('[PricingPage] getUserSubscription failed');
            }
        }

        setIsLoading(false);
    };

    const handlePurchase = async (planType: string) => {
        setSelectedPlan(planType);
        setMessage(null);

        // 取得登入用戶
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            setMessage({ type: 'error', text: t('pricing.need_login') });
            return;
        }

        // 📱 原生 App（Google Play / App Store）：統一走官方內購（RevenueCat）
        if (isNativePlatform()) {
            const mapping = PLAN_TO_STORE_PRODUCT_ID[planType];
            if (!mapping) {
                setMessage({ type: 'error', text: `找不到對應的商店商品（${planType}）` });
                return;
            }
            setIsLoading(true);
            try {
                const res = await purchaseNativeProduct(mapping.productId, mapping.isSubscription, user.id);
                if (res.success) {
                    setMessage({ type: 'success', text: res.message });
                    onPurchase?.(planType);
                    // 等待 Webhook 寫入後刷新訂閱狀態
                    setTimeout(() => { loadData(); }, 2000);
                } else if (!res.cancelled) {
                    setMessage({ type: 'error', text: res.message });
                }
            } finally {
                setIsLoading(false);
            }
            return;
        }

        // 取得 access token（伺服器端驗證用）
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (!accessToken) {
            setMessage({ type: 'error', text: t('pricing.need_login') });
            return;
        }

        setIsLoading(true);
        try {
            // 呼叫綠界付款建立 API
            const response = await fetch('/api/ecpay-create', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${accessToken}`,
                },
                body: JSON.stringify({ planType }),
            });

            const data = await response.json();

            if (!response.ok) {
                const errMsg = data?.error === 'ECPay not configured'
                    ? t('pricing.payment_not_ready')
                    : t('pricing.purchase_failed');
                setMessage({ type: 'error', text: errMsg });
                return;
            }

            // 建立隱藏表單並自動 submit 到綠界
            const form = document.createElement('form');
            form.method = 'POST';
            form.action = data.url;
            form.target = '_blank';
            form.style.display = 'none';

            for (const [key, value] of Object.entries(data.params)) {
                const input = document.createElement('input');
                input.type = 'hidden';
                input.name = key;
                input.value = String(value);
                form.appendChild(input);
            }

            document.body.appendChild(form);
            form.submit();
            document.body.removeChild(form);

            setMessage({ type: 'success', text: t('pricing.redirecting') });
        } catch (e) {
            console.error('[PricingPage] purchase error:', e);
            setMessage({ type: 'error', text: t('pricing.purchase_failed') });
        } finally {
            setIsLoading(false);
        }
    };

    // 🔄 恢復購買（Apple App Store 審核必備）
    const handleRestorePurchases = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            setMessage({ type: 'error', text: t('pricing.need_login') });
            return;
        }
        setIsRestoring(true);
        setMessage(null);
        try {
            const res = await restoreNativePurchases(user.id);
            setMessage({
                type: res.success && res.hasActiveEntitlement ? 'success' : 'error',
                text: res.message,
            });
            if (res.success && res.hasActiveEntitlement) {
                setTimeout(() => { loadData(); }, 1500);
            }
        } finally {
            setIsRestoring(false);
        }
    };

    const formatPlanPrice = (plan: PricingPlan): string => {
        const mapping = PLAN_TO_STORE_PRODUCT_ID[plan.plan_type];
        if (isNative && mapping && storeProducts[mapping.productId]) {
            return storeProducts[mapping.productId].priceString;
        }
        if (!isChinese && SUGGESTED_USD_PRICES[plan.plan_type]) {
            return `US$ ${SUGGESTED_USD_PRICES[plan.plan_type].toFixed(2)}`;
        }
        return `NT$ ${plan.price.toLocaleString()}`;
    };

    const formatOriginalPrice = (plan: PricingPlan): string | null => {
        // 原生 App 一律以商店官方即時標價為準，不顯示網頁自訂劃線價以符合雙商店規範
        if (isNative) return null;
        if (!isChinese) {
            const usdOrig = SUGGESTED_USD_ORIGINAL_PRICES[plan.plan_type];
            return usdOrig ? `US$ ${usdOrig.toFixed(2)}` : null;
        }
        if (plan.original_price && plan.original_price > plan.price) {
            return `NT$ ${plan.original_price.toLocaleString()}`;
        }
        return null;
    };

    const getDiscountPercent = (plan: PricingPlan): number | null => {
        if (!isChinese) {
            const usdOrig = SUGGESTED_USD_ORIGINAL_PRICES[plan.plan_type];
            const usdPrice = SUGGESTED_USD_PRICES[plan.plan_type];
            if (usdOrig && usdPrice && usdOrig > usdPrice) {
                return Math.round(((usdOrig - usdPrice) / usdOrig) * 100);
            }
            return null;
        }
        if (plan.original_price && plan.original_price > plan.price) {
            return Math.round(((plan.original_price - plan.price) / plan.original_price) * 100);
        }
        return null;
    };

    const getPlanIcon = (planType: string): string => {
        if (planType.startsWith('credits')) return '🎯';
        if (planType === 'monthly') return '📅';
        if (planType === 'yearly') return '🌟';
        if (planType === 'lifetime') return '👑';
        return '💎';
    };

    const getPlanDescription = (plan: PricingPlan): string => {
        if (plan.credits_amount) {
            return t('pricing.ai_readings', { count: plan.credits_amount });
        }
        if (plan.subscription_months === 1) {
            return t('pricing.unlimited_ai');
        }
        if (plan.subscription_months === 12) {
            return t('pricing.unlimited_ai');
        }
        if (plan.subscription_months && plan.subscription_months > 100) {
            return t('pricing.unlimited_ai');
        }
        return '';
    };

    const renderSubscriptionStatus = (sub: UserSubscription): string => {
        const expiresDate = sub.subscription_expires_at
            ? new Date(sub.subscription_expires_at).toLocaleDateString(i18n.language)
            : '---';

        switch (sub.subscription_type) {
            case 'lifetime':
                return t('pricing.status.lifetime');
            case 'yearly':
                return t('pricing.status.yearly', { expires: expiresDate });
            case 'monthly':
                return t('pricing.status.monthly', { expires: expiresDate });
            case 'credits':
                return t('pricing.status.credits', { credits: sub.credits_balance });
            default:
                if (sub.credits_balance > 0) {
                    return t('pricing.status.credits', { credits: sub.credits_balance });
                }
                return t('pricing.status.free', {
                    remaining: Math.max(0, 3 - sub.free_readings_used),
                    defaultValue: isChinese ? '免費會員（神諭資料庫模式）' : 'Free Member (Oracle Mode)',
                });
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-b from-gray-900 via-purple-900/20 to-gray-900 py-12 px-4">
            {/* 訊息提示 */}
            {message && (
                <div className={`fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 ${message.type === 'success' ? 'bg-green-500' : 'bg-red-500'
                    } text-white`}>
                    {message.text}
                </div>
            )}

            <div className="max-w-6xl mx-auto">
                {/* 返回按鈕 */}
                {onClose && (
                    <button
                        onClick={onClose}
                        className="mb-6 flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
                    >
                        <span>←</span> {t('pricing.back')}
                    </button>
                )}

                {/* 標題 */}
                <div className="text-center mb-12">
                    <h1 className="text-4xl font-bold text-white mb-4">
                        {t('pricing.title')}
                    </h1>
                    <p className="text-gray-400 text-lg">
                        {t('pricing.subtitle')}
                    </p>

                    {/* 當前狀態 */}
                    {userSub && (
                        <div className="mt-4 inline-block px-4 py-2 bg-gray-800 rounded-full text-amber-400">
                            {t('pricing.current_plan', { status: renderSubscriptionStatus(userSub) })}
                        </div>
                    )}

                    {/* 原生 App 恢復購買按鈕（Apple App Store 審核必備） */}
                    {isNative && (
                        <div className="mt-4">
                            <button
                                type="button"
                                onClick={handleRestorePurchases}
                                disabled={isRestoring}
                                className="px-4 py-2 rounded-full bg-gray-800/80 border border-gray-600 text-gray-300 hover:text-white hover:border-amber-400 text-xs transition-all disabled:opacity-50"
                            >
                                {isRestoring
                                    ? (isChinese ? '正在恢復購買紀錄...' : 'Restoring purchases...')
                                    : (isChinese ? '🔄 恢復購買（Restore Purchases）' : '🔄 Restore Purchases')}
                            </button>
                        </div>
                    )}
                </div>

                {/* 價格方案 */}
                {isLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {[...Array(4)].map((_, i) => (
                            <div key={i} className="bg-gray-800 rounded-2xl p-6 border-2 border-gray-700 animate-pulse">
                                <div className="h-12 w-12 bg-gray-700 rounded-full mx-auto mb-4" />
                                <div className="h-6 bg-gray-700 rounded w-2/3 mx-auto mb-4" />
                                <div className="h-8 bg-gray-700 rounded w-1/2 mx-auto mb-6" />
                                <div className="space-y-2">
                                    <div className="h-4 bg-gray-700 rounded" />
                                    <div className="h-4 bg-gray-700 rounded" />
                                    <div className="h-4 bg-gray-700 rounded w-3/4" />
                                </div>
                                <div className="h-12 bg-gray-700 rounded-xl mt-6" />
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className={`grid grid-cols-1 sm:grid-cols-2 ${plans.length === 4 ? 'lg:grid-cols-4 gap-5' : 'lg:grid-cols-3 gap-6'}`}>
                        {plans.map((plan) => {
                            const planKey = `pricing.plans.${plan.plan_type}`;
                            const translatedPlanName = t(planKey);
                            const planName = translatedPlanName !== planKey
                                ? translatedPlanName
                                : (isChinese ? plan.name_zh : (plan.name_en || plan.name_zh));
                            const origPriceText = formatOriginalPrice(plan);
                            const discountPercent = getDiscountPercent(plan);

                            return (
                                <div
                                    key={plan.id}
                                    className={`relative flex flex-col bg-gray-800/90 rounded-2xl p-6 border-2 transition-all ${plan.is_popular
                                        ? 'border-amber-500 shadow-lg shadow-amber-500/20 lg:-translate-y-1'
                                        : 'border-gray-700 hover:border-gray-600'
                                        } ${selectedPlan === plan.plan_type ? 'ring-2 ring-amber-400' : ''
                                        }`}
                                >
                                    {/* 推薦標籤（僅唯一主打方案顯示） */}
                                    {plan.is_popular && (
                                        <div className="absolute -top-3.5 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
                                            <span className="bg-amber-500 text-black px-4 py-1 rounded-full text-xs font-bold tracking-wide shadow">
                                                ★ {t('pricing.popular')}
                                            </span>
                                        </div>
                                    )}

                                    {/* 方案圖示和名稱 */}
                                    <div className="text-center mb-5 mt-1">
                                        <div className="text-4xl mb-3">{getPlanIcon(plan.plan_type)}</div>
                                        <h3 className="text-xl font-bold text-white">{planName}</h3>
                                        <p className="text-gray-400 text-sm mt-1">{getPlanDescription(plan)}</p>
                                    </div>

                                    {/* 價格 */}
                                    <div className="text-center mb-6 min-h-[84px] flex flex-col justify-center">
                                        {origPriceText && (
                                            <div className="flex items-center justify-center gap-2 mb-1">
                                                <span className="text-gray-500 line-through text-sm">
                                                    {origPriceText}
                                                </span>
                                                {discountPercent && (
                                                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold">
                                                        {t('pricing.save_percent', {
                                                            percent: discountPercent,
                                                            defaultValue: isChinese ? `現省 ${discountPercent}%` : `Save ${discountPercent}%`,
                                                        })}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                        <div className="text-3xl font-bold text-white">
                                            {formatPlanPrice(plan)}
                                        </div>
                                        {plan.subscription_months === 12 && !isNative && (
                                            <div className="text-amber-400 text-xs mt-1">
                                                {isChinese
                                                    ? t('pricing.avg_per_month', { price: Math.round(plan.price / 12) })
                                                    : t('pricing.avg_per_month_usd', {
                                                        price: ((SUGGESTED_USD_PRICES[plan.plan_type] || 39.99) / 12).toFixed(2),
                                                        defaultValue: `Avg. US$ ${((SUGGESTED_USD_PRICES[plan.plan_type] || 39.99) / 12).toFixed(2)} / mo`,
                                                    })}
                                            </div>
                                        )}
                                    </div>

                                    {/* 特點列表（已移除無限次追問，聚焦塔羅核心體驗） */}
                                    <ul className="space-y-3 mb-6 flex-1">
                                        <li className="flex items-start text-gray-300 text-sm">
                                            <span className="text-green-400 mr-2 mt-0.5">✓</span>
                                            <span>{t('pricing.feature_ai')}</span>
                                        </li>
                                        <li className="flex items-start text-gray-300 text-sm">
                                            <span className="text-green-400 mr-2 mt-0.5">✓</span>
                                            <span>{t('pricing.feature_spreads')}</span>
                                        </li>
                                        {plan.credits_amount ? (
                                            <li className="flex items-start text-gray-300 text-sm">
                                                <span className="text-green-400 mr-2 mt-0.5">✓</span>
                                                <span>
                                                    {t('pricing.feature_no_expiry', {
                                                        defaultValue: isChinese ? '點數永不過期・免綁月費' : 'Credits never expire · No subscription',
                                                    })}
                                                </span>
                                            </li>
                                        ) : (
                                            <li className="flex items-start text-gray-300 text-sm">
                                                <span className="text-green-400 mr-2 mt-0.5">✓</span>
                                                <span>
                                                    {t('pricing.feature_vip_experience', {
                                                        defaultValue: isChinese ? '純淨無干擾占卜儀式體驗' : 'Distraction-free ritual experience',
                                                    })}
                                                </span>
                                            </li>
                                        )}
                                        {plan.plan_type === 'lifetime' && (
                                            <li className="flex items-start text-amber-400 text-sm">
                                                <span className="mr-2 mt-0.5">👑</span>
                                                <span>{t('pricing.feature_upgrade')}</span>
                                            </li>
                                        )}
                                    </ul>

                                    {/* 購買按鈕（終身買斷不顯示「立即訂閱」，避免誤導） */}
                                    <button
                                        onClick={() => handlePurchase(plan.plan_type)}
                                        className={`mt-auto w-full py-3 rounded-xl font-bold transition-all ${plan.is_popular
                                            ? 'bg-amber-500 text-black hover:bg-amber-400 shadow-md shadow-amber-500/20'
                                            : 'bg-gray-700 text-white hover:bg-gray-600'
                                            }`}
                                    >
                                        {plan.credits_amount
                                            ? t('pricing.buy_credits')
                                            : plan.plan_type === 'lifetime'
                                                ? t('pricing.buy_lifetime', { defaultValue: isChinese ? '一次買斷・永久解鎖' : 'Unlock Forever' })
                                                : t('pricing.subscribe')}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* 底部說明、公平使用原則與雙商店自動續訂合規聲明 */}
                <div className="mt-12 text-center text-gray-500 text-sm space-y-2">
                    <p>{t('pricing.footer_features')}</p>
                    <p className="text-xs text-gray-400 max-w-3xl mx-auto leading-relaxed">
                        {t('pricing.fair_use_note', {
                            defaultValue: isChinese
                                ? '⚖️ 公平使用原則：為維持高品質與系統穩定，VIP 會員享每日最高 30 次 AI 全程深度解讀保障；點數包永不過期；「牌面風格商店」屬於獨立收藏品項，不含於 VIP 方案內。'
                                : '⚖️ Fair Use Policy: To ensure reliable quality for all members, VIP plans include up to 30 full AI deep readings per day. Credit packs never expire. Card Style Shop decks are separate collectibles not included in VIP.',
                        })}
                    </p>
                    <p>{t('pricing.support')}</p>
                    {isNative && (
                        <p className="text-xs text-gray-500 max-w-2xl mx-auto pt-2 leading-relaxed">
                            {isChinese
                                ? '訂閱費用將透過您的 Google Play 或 Apple ID 帳號扣款，並於當期結束前 24 小時自動續訂。您隨時可至商店帳號設定管理或取消訂閱。'
                                : 'Payment will be charged to your Apple ID or Google Play account at confirmation of purchase. Subscriptions automatically renew unless canceled at least 24 hours before the end of the current period. Manage or cancel anytime in your store account settings.'}
                        </p>
                    )}
                </div>

                {/* 免費體驗說明 */}
                <div className="mt-8 bg-gray-800/50 rounded-xl p-6 text-center">
                    <h4 className="text-lg font-bold text-white mb-2">{t('pricing.free_user_note')}</h4>
                    <p className="text-gray-400 whitespace-pre-line">
                        {t('pricing.free_user_note_desc')}
                    </p>
                </div>
            </div>
        </div>
    );
};

export default PricingPage;
