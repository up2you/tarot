/**
 * 設定選單（漢堡選單）
 * 左上角三槓圖示，主題設定和功能選單
 */

import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../services/supabaseClient';
import { supabaseSignOut } from '../services/supabaseAuthService';
import { isAdminEmail } from '../services/settingsService';
import { isNativePlatform } from '../services/mobileService';
import { SUPPORTED_LANGUAGES } from '../hooks/i18n';

interface SettingsMenuProps {
    activeDeckName?: string;
    ownedDeckCount?: number;
    onOpenDeckSwitcher?: () => void;
    currentUserEmail?: string | null;
}

const SettingsMenu: React.FC<SettingsMenuProps> = ({
    activeDeckName,
    ownedDeckCount,
    onOpenDeckSwitcher,
    currentUserEmail,
}) => {
  const { t, i18n } = useTranslation();
    const { currentTheme, setTheme, themes } = useTheme();
    const [isOpen, setIsOpen] = useState(false);
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [isAdmin, setIsAdmin] = useState(false);

    // 🔒 管理員郵箱檢查（優先讀取 Supabase app_settings.admin_emails，不分大小寫）
    const checkAdminStatus = async (email: string | null) => {
        if (!email) {
            setIsAdmin(false);
            return;
        }
        const normalized = email.trim().toLowerCase();
        if (normalized === 'alexintab@gmail.com') {
            setIsAdmin(true);
        }
        try {
            const dbAllowed = await isAdminEmail(normalized);
            setIsAdmin(dbAllowed || normalized === 'alexintab@gmail.com');
        } catch {
            setIsAdmin(normalized === 'alexintab@gmail.com');
        }
    };

    // 同步來自 App.tsx 的登入者信箱（避免 getUser() 網路延遲或時序差導致管理員入口未即時出現）
    useEffect(() => {
        if (currentUserEmail) {
            setIsLoggedIn(true);
            setUserEmail(currentUserEmail);
            void checkAdminStatus(currentUserEmail);
        }
    }, [currentUserEmail]);

    // 檢查登入狀態
    useEffect(() => {
        const checkAuth = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            const sessionEmail = session?.user?.email || currentUserEmail || null;
            if (sessionEmail) {
                setIsLoggedIn(true);
                setUserEmail(sessionEmail);
                await checkAdminStatus(sessionEmail);
                return;
            }
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setIsLoggedIn(true);
                setUserEmail(user.email || null);
                await checkAdminStatus(user.email || null);
            } else {
                setIsLoggedIn(false);
                setUserEmail(null);
                setIsAdmin(false);
            }
        };
        checkAuth();

        // 監聽 auth 狀態變化
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            if (session?.user) {
                setIsLoggedIn(true);
                setUserEmail(session.user.email || null);
                checkAdminStatus(session.user.email || null);
            } else {
                setIsLoggedIn(false);
                setUserEmail(null);
                setIsAdmin(false);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    // 處理登出（先觸發全域登出阻斷會話回寫，清除所有本地快取後回到首頁登入畫面）
    const handleLogout = async () => {
        setIsOpen(false);
        await supabaseSignOut();
        window.location.replace('/');
    };



    return (
        <div
            className="fixed left-6 z-[100]"
            style={{ top: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}
        >
            {/* 漢堡選單按鈕 */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-12 h-12 rounded-full flex flex-col items-center justify-center gap-1.5 transition-all hover:scale-110 active:scale-95 bg-black/60 border border-[#d4af37]/30 shadow-lg"
                title={t('settings.menu')}
                aria-label={t('settings.menu')}
                aria-expanded={isOpen}
            >
                <span className={`block w-5 h-0.5 bg-[#d4af37] transition-all ${isOpen ? 'rotate-45 translate-y-2' : ''}`}></span>
                <span className={`block w-5 h-0.5 bg-[#d4af37] transition-all ${isOpen ? 'opacity-0' : ''}`}></span>
                <span className={`block w-5 h-0.5 bg-[#d4af37] transition-all ${isOpen ? '-rotate-45 -translate-y-2' : ''}`}></span>
            </button>

            {/* 展開選單 */}
            {isOpen && (
                <>
                    {/* 背景遮罩 */}
                    <div
                        className="fixed inset-0 bg-black/50 z-[-1]"
                        onClick={() => setIsOpen(false)}
                    />

                    {/* 選單面板：加上最大高度與捲動，避免底部「後台管理／登出」被螢幕裁切 */}
                    <div
                        className="absolute top-14 left-0 w-72 max-h-[calc(100vh-6rem)] overflow-y-auto custom-scrollbar rounded-2xl animate-fade-up"
                        style={{
                            background: 'rgba(10, 5, 5, 0.96)',
                            border: '1px solid rgba(212, 175, 55, 0.3)',
                            boxShadow: '0 10px 40px rgba(0,0,0,0.8)'
                        }}
                    >
                        {/* 功能導航區塊（置頂，確保個人中心／後台管理／登入登出一目了然） */}
                        <div className="p-4 border-b border-[#d4af37]/20">
                            <p className="text-xs font-cinzel tracking-widest text-[#d4af37]/60 uppercase mb-3">
                                {t('settings.menu')}
                            </p>
                            <div className="space-y-1.5">
                                <a
                                    href="/profile"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        window.dispatchEvent(new CustomEvent('navigate', { detail: 'profile' }));
                                        setIsOpen(false);
                                    }}
                                    className="w-full p-2.5 rounded-xl text-left transition-all flex items-center gap-3 hover:bg-white/5"
                                >
                                    <span className="text-xl">👤</span>
                                    <span className="text-sm text-[#d4af37]">{t('settings.profile')}</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsOpen(false);
                                        if (onOpenDeckSwitcher) {
                                            onOpenDeckSwitcher();
                                        } else {
                                            window.dispatchEvent(new CustomEvent('open-deck-switcher'));
                                        }
                                    }}
                                    className="w-full p-2.5 rounded-xl text-left transition-all flex items-center justify-between gap-2 hover:bg-white/5"
                                >
                                    <span className="flex items-center gap-3 min-w-0">
                                        <span className="text-xl">✨</span>
                                        <span className="text-sm text-[#d4af37] truncate">
                                            {t('settings.switch_deck', { defaultValue: (i18n.language === 'zh-TW' || i18n.language === 'zh-CN') ? '切換塔羅牌面' : 'Switch Tarot Deck' })}
                                        </span>
                                    </span>
                                    {activeDeckName && (
                                        <span className="shrink-0 max-w-[92px] truncate px-2 py-0.5 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-[10px] text-[#f3e5ab]">
                                            {activeDeckName}{ownedDeckCount && ownedDeckCount > 1 ? ` (${ownedDeckCount})` : ''}
                                        </span>
                                    )}
                                </button>
                                <a
                                    href="/card-styles"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        window.dispatchEvent(new CustomEvent('navigate', { detail: 'cardStyles' }));
                                        setIsOpen(false);
                                    }}
                                    className="w-full p-2.5 rounded-xl text-left transition-all flex items-center gap-3 hover:bg-white/5"
                                >
                                    <span className="text-xl">🎴</span>
                                    <span className="text-sm text-[#d4af37]">{t('settings.card_styles')}</span>
                                </a>
                                <a
                                    href="/cards"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        window.dispatchEvent(new CustomEvent('navigate', { detail: 'library' }));
                                        setIsOpen(false);
                                    }}
                                    className="w-full p-2.5 rounded-xl text-left transition-all flex items-center gap-3 hover:bg-white/5"
                                >
                                    <span className="text-xl">📖</span>
                                    <span className="text-sm text-[#d4af37]">{t('settings.card_library')}</span>
                                </a>
                                <a
                                    href="/pricing"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        window.dispatchEvent(new CustomEvent('navigate', { detail: 'pricing' }));
                                        setIsOpen(false);
                                    }}
                                    className="w-full p-2.5 rounded-xl text-left transition-all flex items-center gap-3 hover:bg-white/5"
                                >
                                    <span className="text-xl">💎</span>
                                    <span className="text-sm text-[#d4af37]">{t('settings.upgrade_vip')}</span>
                                </a>

                                {/* 🔒 後台管理 - 僅管理員可見（Web 同分頁跳轉 /admin；行動端 App 透過系統瀏覽器開啟網頁版後台） */}
                                {isAdmin && (
                                    <a
                                        href="/admin"
                                        onClick={async (e) => {
                                            e.preventDefault();
                                            setIsOpen(false);
                                            if (isNativePlatform()) {
                                                const siteUrl = (import.meta.env.VITE_SITE_URL || 'https://www.majorarcana.app').replace(/\/$/, '');
                                                const adminUrl = `${siteUrl}/admin`;
                                                try {
                                                    const { Browser } = await import('@capacitor/browser');
                                                    await Browser.open({ url: adminUrl });
                                                } catch {
                                                    window.open(adminUrl, '_blank', 'noopener,noreferrer');
                                                }
                                            } else {
                                                window.location.href = '/admin';
                                            }
                                        }}
                                        className="w-full p-2.5 rounded-xl text-left transition-all flex items-center gap-3 bg-[#d4af37]/10 border border-[#d4af37]/30 hover:bg-[#d4af37]/20"
                                    >
                                        <span className="text-xl">⚙️</span>
                                        <span className="text-sm font-bold text-[#f3e5ab]">{t('settings.admin')}</span>
                                    </a>
                                )}

                                {/* 登入/登出區塊 */}
                                <div className="border-t border-[#d4af37]/20 mt-2 pt-2">
                                    {isLoggedIn ? (
                                        <>
                                            <div className="px-3 py-1.5 text-xs text-gray-400 truncate">
                                                {userEmail}
                                            </div>
                                            <button
                                                onClick={handleLogout}
                                                className="w-full p-2.5 rounded-xl text-left transition-all flex items-center gap-3 hover:bg-red-500/10"
                                            >
                                                <span className="text-xl">🚪</span>
                                                <span className="text-sm text-red-400">{t('settings.logout')}</span>
                                            </button>
                                        </>
                                    ) : (
                                        <button
                                            onClick={() => {
                                                window.dispatchEvent(new CustomEvent('navigate', { detail: 'auth' }));
                                                setIsOpen(false);
                                            }}
                                            className="w-full p-2.5 rounded-xl text-left transition-all flex items-center gap-3 hover:bg-white/5"
                                        >
                                            <span className="text-xl">🔑</span>
                                            <span className="text-sm text-green-400">{t('settings.login_register')}</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 主題設定區塊 */}
                        <div className="p-4 border-b border-[#d4af37]/20">
                            <p className="text-xs font-cinzel tracking-widest text-[#d4af37]/60 uppercase mb-3">
                                {t('settings.theme')}
                            </p>
                            <div className="space-y-2">
                                {themes.map((theme) => (
                                    <button
                                        key={theme.id}
                                        onClick={() => {
                                            setTheme(theme.id);
                                            setIsOpen(false);
                                        }}
                                        className={`w-full p-2.5 rounded-xl text-left transition-all flex items-center gap-3 ${currentTheme === theme.id ? 'bg-[#d4af37]/10 border border-[#d4af37]/40' : 'hover:bg-white/5'
                                            }`}
                                    >
                                        <div
                                            className="w-7 h-7 rounded-full flex items-center justify-center"
                                            style={{
                                                background: `linear-gradient(135deg, ${theme.primaryColor}30, ${theme.primaryColor}60)`,
                                                border: `2px solid ${theme.primaryColor}`
                                            }}
                                        >
                                            <span>{theme.icon}</span>
                                        </div>
                                        <div className="flex-1">
                                            <p className="font-cinzel font-bold text-sm" style={{ color: theme.primaryColor }}>
                                                {(i18n.language === 'zh-TW' || i18n.language === 'zh-CN') ? theme.nameZh : theme.name}
                                            </p>
                                        </div>
                                        {currentTheme === theme.id && (
                                            <span className="text-[#d4af37]">✓</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* 語言切換區塊（精簡兩欄排版） */}
                        <div className="p-4">
                            <p className="text-xs font-cinzel tracking-widest text-[#d4af37]/60 uppercase mb-2.5">
                                {t('settings.language')}
                            </p>
                            <div className="grid grid-cols-2 gap-1.5">
                                {SUPPORTED_LANGUAGES.map(opt => (
                                    <button
                                        key={opt.code}
                                        onClick={() => i18n.changeLanguage(opt.code)}
                                        className={`px-2.5 py-2 rounded-xl text-left transition-all flex items-center gap-1.5 ${i18n.language === opt.code ? 'bg-amber-500/15 border border-amber-500/40' : 'hover:bg-white/5 border border-transparent'
                                            }`}
                                    >
                                        <span className="text-sm">{opt.flag}</span>
                                        <span className={`text-xs truncate ${i18n.language === opt.code ? 'text-amber-400 font-bold' : 'text-[#d4af37]'}`}>
                                            {opt.label}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default SettingsMenu;
