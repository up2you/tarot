/**
 * 用戶個人中心頁面
 * 顯示用戶資訊、訂閱狀態、購買的風格等
 */

import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../services/supabaseClient';
import {
    getSupabaseUser,
    getSupabaseUserProfile,
    supabaseSignOut,
    SupabaseUserProfile
} from '../services/supabaseAuthService';
import {
    getStylesWithOwnership,
    getLocalizedStyleName,
    resolveStyleBackUrl,
    resolveStylePreviewUrl,
    setActiveStyle,
    StyleWithOwnership
} from '../services/cardStyleService';
import { getUserReadings, Reading } from '../services/followUpService';
import { formatSubscriptionStatus, getUserSubscription } from '../services/subscriptionService';
import LegalModal, { LegalDocType } from './LegalModal';

interface UserProfilePageProps {
    onClose?: () => void;
    onNavigate?: (page: string) => void;
}

const UserProfilePage: React.FC<UserProfilePageProps> = ({ onClose, onNavigate }) => {
    const { t, i18n } = useTranslation();
    const [profile, setProfile] = useState<SupabaseUserProfile | null>(null);
    const [allStylesCount, setAllStylesCount] = useState<number>(1);
    const [ownedStyles, setOwnedStyles] = useState<StyleWithOwnership[]>([]);
    const [switchingKey, setSwitchingKey] = useState<string | null>(null);
    const [styleFeedback, setStyleFeedback] = useState<string | null>(null);
    const [recentReadings, setRecentReadings] = useState<Reading[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'overview' | 'styles' | 'history'>('overview');
    const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);
    const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setIsLoading(true);

        try {
            const user = await getSupabaseUser();
            if (!user) {
                setIsLoading(false);
                return;
            }

            // 取得用戶 Profile（可能失敗，使用預設值）
            let userProfile = await getSupabaseUserProfile(user.id);

            // 如果沒有 profile，創建一個預設的
            if (!userProfile) {
                userProfile = {
                    user_id: user.id,
                    email: user.email,
                    display_name: user.email.split('@')[0],
                    avatar_url: null,
                    subscription_type: 'free',
                    subscription_expires_at: null,
                    credits_balance: 0,
                    active_card_style: 'classic',
                    created_at: user.created_at,
                };
            }
            setProfile(userProfile);

            // 取得擁有的牌面風格（可能失敗，忽略錯誤）
            try {
                const styles = await getStylesWithOwnership(user.id);
                setAllStylesCount(styles.length);
                setOwnedStyles(styles.filter(s => s.is_owned));
            } catch (e) {
                console.warn('[UserProfilePage] getStylesWithOwnership failed, using empty array');
                setOwnedStyles([]);
            }

            // 取得最近占卜記錄（可能失敗，忽略錯誤）
            try {
                const readings = await getUserReadings(user.id, 5);
                setRecentReadings(readings);
            } catch (e) {
                console.warn('[UserProfilePage] getUserReadings failed, using empty array');
                setRecentReadings([]);
            }
        } catch (err) {
            console.error('[UserProfilePage] loadData error:', err);
        }

        setIsLoading(false);
    };

    const handleSwitchOwnedStyle = async (style: StyleWithOwnership) => {
        if (!profile?.user_id || switchingKey) return;
        if (profile.active_card_style === style.style_key) return;

        setSwitchingKey(style.style_key);
        setStyleFeedback(null);
        try {
            const ok = await setActiveStyle(profile.user_id, style.style_key);
            if (ok) {
                setProfile((prev) => prev ? { ...prev, active_card_style: style.style_key } : prev);
                const name = getLocalizedStyleName(style, i18n.language);
                setStyleFeedback(
                    (i18n.language === 'zh-TW' || i18n.language === 'zh-CN')
                        ? `✓ 已切換至「${name}」牌組`
                        : `✓ Switched to "${name}" deck`
                );
                setTimeout(() => setStyleFeedback(null), 3000);
            }
        } finally {
            setSwitchingKey(null);
        }
    };

    const handleLogout = async () => {
        await supabaseSignOut();
        sessionStorage.removeItem('ethereal_user');
        sessionStorage.removeItem('aetheris_reading_session_v1');
        localStorage.removeItem('aetheris_guest');
        window.location.reload();
    };

    const handleDeleteAccount = async () => {
        setIsDeletingAccount(true);
        setDeleteFeedback(null);
        try {
            const { error } = await supabase.rpc('delete_my_account');
            if (error) {
                console.error('[UserProfilePage] delete_my_account error:', error);
                setDeleteFeedback(
                    i18n.language === 'en'
                        ? 'Unable to complete automatic deletion right now. Please email support@majorarcana.app and we will delete your account within 48 hours.'
                        : '目前無法自動完成刪除（請確認資料庫已啟用刪除函式），您也可來信 support@majorarcana.app，我們將於 48 小時內為您永久刪除帳號與資料。'
                );
                setIsDeletingAccount(false);
                return;
            }
            await supabaseSignOut();
            sessionStorage.removeItem('ethereal_user');
            sessionStorage.removeItem('aetheris_reading_session_v1');
            localStorage.removeItem('aetheris_guest');
            window.location.reload();
        } catch (err) {
            console.error('[UserProfilePage] deleteAccount exception:', err);
            setDeleteFeedback('系統錯誤，請稍後再試或聯繫 support@majorarcana.app');
            setIsDeletingAccount(false);
        }
    };

    if (!isLoading && !profile) {
        return (
            <div className="min-h-screen bg-gray-900 flex items-center justify-center">
                <div className="text-center">
                    <p className="text-gray-400 mb-4">{t('profile_page.please_login')}</p>
                    <button
                        onClick={() => onNavigate?.('auth')}
                        className="px-6 py-2 bg-amber-500 text-black rounded-lg"
                    >
                        {t('profile_page.go_to_login')}
                    </button>
                </div>
            </div>
        );
    }

    // 使用預設值避免 profile 為 null 時的錯誤
    const displayProfile = profile || {
        user_id: '',
        email: '...',
        display_name: '...',
        avatar_url: null,
        subscription_type: 'free',
        subscription_expires_at: null,
        credits_balance: 0,
        active_card_style: 'classic',
        total_readings_count: 0,
        created_at: new Date().toISOString(),
    };

    // Helper function to get subscription badge
    const getSubscriptionBadge = (userProfile: typeof displayProfile) => {
        const badges: Record<string, { color: string; icon: string; text: string }> = {
            'lifetime': { color: 'from-amber-500 to-yellow-400', icon: '👑', text: t('profile_page.badge_lifetime') },
            'yearly': { color: 'from-purple-500 to-pink-500', icon: '🌟', text: t('profile_page.badge_yearly') },
            'monthly': { color: 'from-blue-500 to-cyan-400', icon: '📅', text: t('profile_page.badge_monthly') },
            'credits': { color: 'from-green-500 to-emerald-400', icon: '🎯', text: t('profile_page.badge_credits') },
            'free': { color: 'from-gray-500 to-gray-400', icon: '🆓', text: t('profile_page.badge_free') },
        };

        const badge = badges[userProfile.subscription_type] || badges['free'];
        return badge;
    };

    const badge = getSubscriptionBadge(displayProfile);

    return (
        <div className="min-h-screen bg-gradient-to-b from-gray-900 via-purple-900/20 to-gray-900 py-8 px-4">
            <div className="max-w-4xl mx-auto">
                {/* 返回按鈕 */}
                {onClose && (
                    <button
                        onClick={onClose}
                        className="mb-6 flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
                    >
                        <span>{t('profile_page.back')}</span>
                    </button>
                )}

                {/* 用戶頭像和基本資訊 */}
                <div className="bg-gray-800 rounded-2xl p-6 mb-6 border border-gray-700">
                    <div className="flex items-center gap-6">
                        {/* 頭像 */}
                        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-500 to-purple-600 flex items-center justify-center text-3xl">
                            {displayProfile.avatar_url ? (
                                <img src={displayProfile.avatar_url} alt="Avatar" className="w-full h-full rounded-full object-cover" />
                            ) : (
                                displayProfile.display_name?.[0]?.toUpperCase() || '🔮'
                            )}
                        </div>

                        {/* 資訊 */}
                        <div className="flex-1">
                            <h1 className="text-2xl font-bold text-white mb-1">
                                {displayProfile.display_name || t('profile_page.default_name')}
                            </h1>
                            <p className="text-gray-400 text-sm mb-2">{displayProfile.email}</p>

                            {/* 會員徽章 */}
                            {badge && (
                                <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r ${badge.color}`}>
                                    <span>{badge.icon}</span>
                                    <span className="text-sm font-bold text-white">{badge.text}</span>
                                </div>
                            )}
                        </div>

                        {/* 登出按鈕 */}
                        <button
                            onClick={handleLogout}
                            className="px-4 py-2 text-gray-400 hover:text-red-400 text-sm transition-colors"
                        >
                            {t('profile_page.logout')}
                        </button>
                    </div>
                </div>

                {/* 標籤頁切換 */}
                <div className="flex gap-2 mb-6">
                    {['overview', 'styles', 'history'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab as any)}
                            className={`px-4 py-2 rounded-lg font-bold transition-all ${activeTab === tab
                                ? 'bg-amber-500 text-black'
                                : 'bg-gray-800 text-gray-400 hover:text-white'
                                }`}
                        >
                            {tab === 'overview' && t('profile_page.tab_overview')}
                            {tab === 'styles' && t('profile_page.tab_styles')}
                            {tab === 'history' && t('profile_page.tab_history')}
                        </button>
                    ))}
                </div>

                {/* 總覽標籤頁 */}
                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        {/* 統計卡片 */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                                <p className="text-gray-400 text-sm">{t('profile_page.total_readings')}</p>
                                <p className="text-2xl font-bold text-white mt-1">{displayProfile.total_readings_count || 0} {t('profile_page.readings_unit')}</p>
                            </div>
                            <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                                <p className="text-gray-400 text-sm">{t('profile_page.credits_balance')}</p>
                                <p className="text-2xl font-bold text-amber-400 mt-1">{displayProfile.credits_balance} {t('profile_page.credits_unit')}</p>
                            </div>
                            <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                                <p className="text-gray-400 text-sm">{t('profile_page.owned_styles')}</p>
                                <p className="text-2xl font-bold text-purple-400 mt-1">{ownedStyles.length} {t('profile_page.styles_unit')}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveTab('styles')}
                                className="bg-gray-800 rounded-xl p-4 border border-gray-700 hover:border-amber-500/50 text-left transition-colors"
                            >
                                <p className="text-gray-400 text-sm">{t('profile_page.active_style')}</p>
                                <p className="text-lg font-bold text-amber-400 mt-1 truncate">
                                    {(() => {
                                        const matched = ownedStyles.find(s => s.style_key === (displayProfile.active_card_style || 'classic'));
                                        return matched ? getLocalizedStyleName(matched, i18n.language) : (displayProfile.active_card_style || 'classic');
                                    })()}
                                </p>
                            </button>
                        </div>

                        {/* 快捷操作 */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <button
                                onClick={() => onNavigate?.('pricing')}
                                className="bg-gradient-to-r from-amber-500 to-yellow-400 text-black rounded-xl p-6 text-left hover:brightness-110 transition-all"
                            >
                                <div className="text-2xl mb-2">💎</div>
                                <h3 className="font-bold text-lg">{t('profile_page.upgrade_membership')}</h3>
                                <p className="text-black/60 text-sm">{t('profile_page.upgrade_desc')}</p>
                            </button>

                            <button
                                onClick={() => onNavigate?.('cardStyles')}
                                className="bg-gray-800 border border-gray-700 rounded-xl p-6 text-left hover:border-amber-500/50 transition-all"
                            >
                                <div className="text-2xl mb-2">🎴</div>
                                <h3 className="font-bold text-lg text-white">{t('profile_page.card_style_shop')}</h3>
                                <p className="text-gray-400 text-sm">{t('profile_page.shop_desc', { count: allStylesCount })}</p>
                            </button>
                        </div>

                        {/* 訂閱狀態詳情 */}
                        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                            <h3 className="text-lg font-bold text-white mb-4">{t('profile_page.subscription_details')}</h3>
                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-gray-400">{t('profile_page.membership_type')}</span>
                                    <span className="text-white">{badge?.text}</span>
                                </div>
                                {displayProfile.subscription_expires_at && (
                                    <div className="flex justify-between">
                                        <span className="text-gray-400">{t('profile_page.expires_at')}</span>
                                        <span className="text-white">
                                            {new Date(displayProfile.subscription_expires_at).toLocaleDateString(i18n.language)}
                                        </span>
                                    </div>
                                )}
                                <div className="flex justify-between">
                                    <span className="text-gray-400">{t('profile_page.credits_balance')}</span>
                                    <span className="text-amber-400">{displayProfile.credits_balance} {t('profile_page.credits_unit')}</span>
                                </div>
                            </div>
                        </div>

                        {/* 帳號安全與法律資訊（Google Play 合規：隱私政策＋帳號刪除） */}
                        <div className="bg-gray-800/70 rounded-xl p-6 border border-gray-700 space-y-4">
                            <h3 className="text-lg font-bold text-white">
                                🛡️ {i18n.language === 'en' ? 'Privacy & Account Security' : '隱私權與帳號安全'}
                            </h3>
                            <div className="flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={() => setLegalDoc('privacy')}
                                    className="px-4 py-2 rounded-lg bg-gray-700/80 text-gray-200 hover:bg-gray-700 text-sm transition-colors"
                                >
                                    {i18n.language === 'en' ? 'Privacy Policy' : '隱私權政策'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setLegalDoc('terms')}
                                    className="px-4 py-2 rounded-lg bg-gray-700/80 text-gray-200 hover:bg-gray-700 text-sm transition-colors"
                                >
                                    {i18n.language === 'en' ? 'Terms of Service' : '服務條款'}
                                </button>
                            </div>

                            <div className="pt-3 border-t border-gray-700/80">
                                {!showDeleteConfirm ? (
                                    <button
                                        type="button"
                                        onClick={() => { setShowDeleteConfirm(true); setDeleteFeedback(null); }}
                                        className="text-sm text-red-400/80 hover:text-red-400 underline underline-offset-2 transition-colors"
                                    >
                                        {i18n.language === 'en' ? 'Delete My Account Permanently' : '永久刪除我的帳號與資料'}
                                    </button>
                                ) : (
                                    <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 space-y-3">
                                        <p className="text-sm text-red-200">
                                            {i18n.language === 'en'
                                                ? 'This action cannot be undone. All your profile data, reading history, and unlocked styles will be permanently deleted.'
                                                : '此操作無法復原！您的帳號資料、占卜紀錄與已解鎖風格將永久清除。確定要繼續嗎？'}
                                        </p>
                                        {deleteFeedback && (
                                            <p className="text-xs text-amber-300">{deleteFeedback}</p>
                                        )}
                                        <div className="flex gap-3">
                                            <button
                                                type="button"
                                                disabled={isDeletingAccount}
                                                onClick={handleDeleteAccount}
                                                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-bold disabled:opacity-50"
                                            >
                                                {isDeletingAccount
                                                    ? (i18n.language === 'en' ? 'Deleting...' : '刪除中...')
                                                    : (i18n.language === 'en' ? 'Confirm Delete' : '確認永久刪除')}
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isDeletingAccount}
                                                onClick={() => { setShowDeleteConfirm(false); setDeleteFeedback(null); }}
                                                className="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm"
                                            >
                                                {i18n.language === 'en' ? 'Cancel' : '取消'}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {legalDoc && (
                    <LegalModal
                        type={legalDoc}
                        onClose={() => setLegalDoc(null)}
                        onSwitchType={(next) => setLegalDoc(next)}
                    />
                )}

                {/* 牌面風格標籤頁 */}
                {activeTab === 'styles' && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-bold text-white">{t('profile_page.owned_card_styles')}</h3>
                            <button
                                onClick={() => onNavigate?.('cardStyles')}
                                className="text-amber-400 text-sm hover:underline"
                            >
                                {t('profile_page.explore_more')}
                            </button>
                        </div>

                        {styleFeedback && (
                            <div className="px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-sm">
                                {styleFeedback}
                            </div>
                        )}

                        {ownedStyles.length > 0 ? (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {ownedStyles.map((style) => {
                                    const isActive = (profile?.active_card_style || 'classic') === style.style_key;
                                    const isBusy = switchingKey === style.style_key;
                                    const displayName = getLocalizedStyleName(style, i18n.language);
                                    return (
                                        <div
                                            key={style.id}
                                            onClick={() => handleSwitchOwnedStyle(style)}
                                            className={`bg-gray-800 rounded-xl overflow-hidden border-2 transition-all cursor-pointer hover:scale-[1.02] ${isActive
                                                ? 'border-amber-500 shadow-lg shadow-amber-500/15'
                                                : 'border-gray-700 hover:border-amber-500/50'
                                                }`}
                                        >
                                            <div className="relative aspect-[3/4] bg-gray-700 overflow-hidden">
                                                <img
                                                    src={resolveStylePreviewUrl(style)}
                                                    alt={displayName}
                                                    className="w-full h-full object-cover"
                                                    loading="lazy"
                                                />
                                                <div className="absolute bottom-2 right-2 w-8 h-12 rounded overflow-hidden border border-amber-400/70 shadow">
                                                    <img
                                                        src={resolveStyleBackUrl(style.style_key)}
                                                        alt="back"
                                                        className="w-full h-full object-cover"
                                                        loading="lazy"
                                                    />
                                                </div>
                                                {isActive && (
                                                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-amber-500 text-black text-[11px] font-bold">
                                                        ✓ {t('profile_page.in_use')}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="p-3">
                                                <p className="text-white font-bold text-sm truncate">
                                                    {displayName}
                                                </p>
                                                <button
                                                    type="button"
                                                    disabled={isActive || isBusy}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleSwitchOwnedStyle(style);
                                                    }}
                                                    className={`mt-2 w-full py-1.5 rounded-lg text-xs font-bold transition-colors ${isActive
                                                        ? 'bg-amber-500/20 text-amber-300 cursor-default'
                                                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                                        }`}
                                                >
                                                    {isActive
                                                        ? t('profile_page.in_use')
                                                        : isBusy
                                                            ? '...'
                                                            : t('card_style_shop.use_now')}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="text-center py-12 text-gray-500">
                                <p className="mb-4">{t('profile_page.no_owned_styles')}</p>
                                <button
                                    onClick={() => onNavigate?.('cardStyles')}
                                    className="px-6 py-2 bg-amber-500 text-black rounded-lg"
                                >
                                    {t('profile_page.go_to_shop')}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* 占卜記錄標籤頁 */}
                {activeTab === 'history' && (
                    <div className="space-y-4">
                        <h3 className="text-lg font-bold text-white">{t('profile_page.recent_readings')}</h3>

                        {recentReadings.length > 0 ? (
                            <div className="space-y-3">
                                {recentReadings.map((reading) => (
                                    <div
                                        key={reading.id}
                                        className="bg-gray-800 rounded-xl p-4 border border-gray-700"
                                    >
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <p className="text-white font-bold">{reading.question || t('profile_page.no_question')}</p>
                                                <p className="text-gray-400 text-sm mt-1">
                                                    {reading.spread_type} · {new Date(reading.created_at).toLocaleDateString(i18n.language)}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <span className={`text-xs px-2 py-1 rounded ${reading.interpretation_type === 'ai'
                                                    ? 'bg-purple-500/20 text-purple-400'
                                                    : 'bg-gray-600/20 text-gray-400'
                                                    }`}>
                                                    {reading.interpretation_type === 'ai' ? t('profile_page.ai_reading') : t('profile_page.oracle_reading')}
                                                </span>
                                                {reading.followup_count > 0 && (
                                                    <p className="text-amber-400 text-xs mt-1">
                                                        {t('profile_page.followup_count', { count: reading.followup_count })}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-12 text-gray-500">
                                <p>{t('profile_page.no_history')}</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default UserProfilePage;
