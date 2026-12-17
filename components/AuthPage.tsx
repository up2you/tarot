/**
 * 塔羅占卜 App - 高階神秘奢華登入頁面 (Antigravity Spec)
 */

import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
    supabaseSignIn,
    supabaseSignUp,
    supabaseSignInWithGoogle,
    supabaseSignInWithMagicLink,
    supabaseSendPasswordReset,
} from '../services/supabaseAuthService';

import { CosmicBackground } from './tarot/CosmicBackground';
import { TarotLogo } from './tarot/TarotLogo';
import { LoginCard } from './auth/LoginCard';
import LegalModal, { LegalDocType } from './LegalModal';
import { LanguageSelector } from './auth/LanguageSelector';

const LANGUAGE_OPTIONS = [
    { code: 'zh-TW', label: '🇹🇼 繁體中文' },
    { code: 'zh-CN', label: '🇨🇳 简体中文' },
    { code: 'en',    label: '🇺🇸 English' },
    { code: 'ja',    label: '🇯🇵 日本語' },
    { code: 'ko',    label: '🇰🇷 한국어' },
];

type AuthMode = 'login' | 'register' | 'forgot' | 'magic';

interface AuthPageProps {
    onAuthSuccess?: () => void;
    initialMode?: AuthMode;
    /** 訪客模式入口：跳過登入直接體驗 */
    onGuestMode?: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthSuccess, initialMode = 'login', onGuestMode }) => {
    const { t, i18n } = useTranslation();
    const [mode, setMode] = useState<AuthMode>(initialMode);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
    const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);

    const changeLanguage = (code: string) => {
        i18n.changeLanguage(code);
    };

    // 處理登入
    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setMessage(null);

        const result = await supabaseSignIn(email, password);

        if (result.success) {
            setMessage({ type: 'success', text: result.message || '登入成功！' });
            if (onAuthSuccess) {
                setTimeout(onAuthSuccess, 800);
            }
        } else {
            setMessage({ type: 'error', text: result.message || '登入失敗，請檢查電子郵件或密碼' });
        }

        setIsLoading(false);
    };

    // 處理註冊
    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setMessage(null);

        if (password !== confirmPassword) {
            setMessage({ type: 'error', text: t('auth.password_mismatch') || '密碼與確認密碼不一致' });
            setIsLoading(false);
            return;
        }

        if (password.length < 6) {
            setMessage({ type: 'error', text: t('auth.password_too_short') || '密碼長度至少需要 6 個字元' });
            setIsLoading(false);
            return;
        }

        const result = await supabaseSignUp(email, password, displayName);

        if (result.success) {
            setMessage({ type: 'success', text: result.message || '註冊成功！請至電子郵件收取驗證信件' });
        } else {
            setMessage({ type: 'error', text: result.message || '註冊失敗，請稍後再試' });
        }

        setIsLoading(false);
    };

    // 處理忘記密碼
    const handleForgotPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setMessage(null);

        const result = await supabaseSendPasswordReset(email);

        if (result.success) {
            setMessage({ type: 'success', text: result.message || '重設密碼連結已傳送至您的電子郵件' });
        } else {
            setMessage({ type: 'error', text: result.message || '傳送失敗，請確認電子郵件地址' });
        }

        setIsLoading(false);
    };

    // 處理 Magic Link
    const handleMagicLink = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setMessage(null);

        if (!email) {
            setMessage({ type: 'error', text: '請輸入電子郵件' });
            setIsLoading(false);
            return;
        }

        const result = await supabaseSignInWithMagicLink(email);

        if (result.success) {
            setMessage({ type: 'success', text: result.message || '魔法登入連結已傳送至您的電子郵件' });
        } else {
            setMessage({ type: 'error', text: result.message || '傳送失敗，請稍後再試' });
        }

        setIsLoading(false);
    };

    // 偵測是否為 App 內建瀏覽器 (Line, FB, etc.)
    const isInAppBrowser = () => {
        const ua = navigator.userAgent.toLowerCase();
        return (
            ua.indexOf('line') > -1 ||
            ua.indexOf('fban') > -1 ||
            ua.indexOf('fbav') > -1 ||
            ua.indexOf('instagram') > -1 ||
            ua.indexOf('micromessenger') > -1
        );
    };

    // 處理 Google 登入
    const handleGoogleLogin = async () => {
        if (isInAppBrowser()) {
            setMessage({
                type: 'error',
                text: t('auth.inapp_browser_warning') || '請使用系統瀏覽器 (Safari / Chrome) 開啟以使用 Google 登入'
            });
            return;
        }

        setIsLoading(true);
        await supabaseSignInWithGoogle();
        setIsLoading(false);
    };

    // 表單提交路由
    const handleFormSubmit = (e: React.FormEvent) => {
        switch (mode) {
            case 'register':
                return handleRegister(e);
            case 'forgot':
                return handleForgotPassword(e);
            case 'magic':
                return handleMagicLink(e);
            default:
                return handleLogin(e);
        }
    };

    // 自動定時清除訊息
    useEffect(() => {
        if (message) {
            const timer = setTimeout(() => setMessage(null), 6000);
            return () => clearTimeout(timer);
        }
    }, [message]);

    return (
        <div className="min-h-screen w-full relative flex flex-col justify-between overflow-x-hidden selection:bg-[#7B4DFF]/30 selection:text-[#F6E7B7]">
            {/* 動態星空與宇宙景致背景 */}
            <CosmicBackground />

            {/* 頂部導覽列 / 右上角語言選擇器 */}
            <header className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-4 sm:pt-6 flex justify-end items-center">
                <LanguageSelector
                    currentLanguage={i18n.language || 'zh-TW'}
                    options={LANGUAGE_OPTIONS}
                    onLanguageChange={changeLanguage}
                />
            </header>

            {/* 中央主要 Layout 內容區 (桌面雙欄 1440px / 1920px，手機單欄) */}
            <main className="relative z-10 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-4 sm:py-8 my-auto flex-1 flex items-center justify-center">
                <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                    
                    {/* 左側：Aetheris 品牌形象主視覺與星穹聖殿介紹 (桌面版完整呈現) */}
                    <div className="hidden lg:flex lg:col-span-7 flex-col items-center justify-center text-center py-2 lg:py-4">
                        {/* 品牌標誌與標題 */}
                        <TarotLogo />

                        {/* Aetheris 星穹聖殿品牌主視覺卡 */}
                        <div className="relative w-full max-w-[600px] mt-6 mb-5 rounded-2xl overflow-hidden border border-[#D4AF37]/40 bg-[#0A0D22]/80 shadow-[0_24px_65px_rgba(0,0,0,0.75),0_0_35px_rgba(212,175,55,0.12)] group">
                            <div className="relative aspect-[16/9] w-full overflow-hidden">
                                <img
                                    src="/aetheris-sanctuary-hero.webp"
                                    alt="Aetheris Celestial Tarot Sanctuary"
                                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                                />
                                {/* 柔和底部漸層，讓品牌敘事文案清晰浮現 */}
                                <div className="absolute inset-0 bg-gradient-to-t from-[#070A1A] via-[#070A1A]/35 to-transparent" />
                                <div className="absolute inset-x-0 bottom-0 px-6 pb-4 pt-8 text-left">
                                    <p className="text-[11px] font-cinzel tracking-[0.28em] text-[#D4AF37]/90 uppercase mb-1">
                                        ✦ {t('auth.brand_story_badge', { defaultValue: 'THE CELESTIAL SANCTUARY' })}
                                    </p>
                                    <p className="text-[#F6E7B7]/95 font-lora italic text-sm leading-relaxed drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                                        {t('auth.brand_story', { defaultValue: '在星穹聖殿的穹頂之下，古老大阿爾卡納化作微光；每一次凝神抽牌，皆是與內在直覺的靜謐對話。' })}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* 三大核心體驗特色亮點 */}
                        <div className="grid grid-cols-3 gap-3 w-full max-w-[600px] text-left">
                            {[
                                {
                                    icon: '✦',
                                    title: t('auth.pillar_1_title', { defaultValue: '13 種專業牌陣' }),
                                    desc: t('auth.pillar_1_desc', { defaultValue: '每日指引、時間之流、凱爾特十字與年度運勢' }),
                                },
                                {
                                    icon: '🔮',
                                    title: t('auth.pillar_2_title', { defaultValue: '神諭典籍 × AI' }),
                                    desc: t('auth.pillar_2_desc', { defaultValue: '融合經典塔羅原型與個人化深度解析報告' }),
                                },
                                {
                                    icon: '🎴',
                                    title: t('auth.pillar_3_title', { defaultValue: '典藏牌組與 PDF' }),
                                    desc: t('auth.pillar_3_desc', { defaultValue: '自由切換花樣牌面，一鍵輸出高清 PDF 收藏' }),
                                },
                            ].map((item, idx) => (
                                <div
                                    key={idx}
                                    className="rounded-xl px-3.5 py-3 bg-[#10132B]/70 border border-[#D4AF37]/25 backdrop-blur-md hover:border-[#D4AF37]/50 transition-colors"
                                >
                                    <div className="flex items-center gap-1.5 mb-1">
                                        <span className="text-[#D4AF37] text-xs">{item.icon}</span>
                                        <span className="text-[#F6E7B7] font-bold text-xs tracking-wide">{item.title}</span>
                                    </div>
                                    <p className="text-gray-300/80 text-[11px] leading-relaxed">
                                        {item.desc}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* 右側：登入 Card Shell (Col 5 on LG；手機版上方同步展示精簡 Aetheris 品牌標誌) */}
                    <div className="lg:col-span-5 flex flex-col justify-center items-center w-full py-2">
                        <div className="lg:hidden mb-5 w-full max-w-md flex flex-col items-center text-center">
                            <TarotLogo compact />
                            <p className="mt-2.5 px-4 text-xs text-[#F6E7B7]/75 font-lora italic leading-relaxed">
                                {t('auth.brand_story_short', { defaultValue: '在星穹之下，以古老塔羅智慧照見內心的答案。' })}
                            </p>
                        </div>

                        <LoginCard
                            mode={mode}
                            setMode={setMode}
                            email={email}
                            setEmail={setEmail}
                            password={password}
                            setPassword={setPassword}
                            confirmPassword={confirmPassword}
                            setConfirmPassword={setConfirmPassword}
                            displayName={displayName}
                            setDisplayName={setDisplayName}
                            isLoading={isLoading}
                            message={message}
                            onSubmit={handleFormSubmit}
                            onGoogleLogin={handleGoogleLogin}
                            onMagicLinkClick={() => setMode('magic')}
                            t={t}
                        />

                        {/* 必須註冊或登入帳號後方可開始占卜 */}
                    </div>

                </div>
            </main>

            {/* 頁尾：服務條款、隱私權政策與帳號刪除說明（支援內嵌查閱與獨立公開網頁連結） */}
            <footer className="relative z-10 w-full py-4 px-4 text-center text-xs text-gray-400 space-y-1.5">
                <div>
                    <span>{i18n.language === 'en' ? 'By continuing, you agree to our ' : '登入即表示您同意我們的 '}</span>
                    <button
                        type="button"
                        onClick={() => setLegalDoc('terms')}
                        className="text-[#d4af37]/80 hover:text-[#f3e5ab] underline underline-offset-2 mx-1 cursor-pointer"
                    >
                        {i18n.language === 'en' ? 'Terms of Service' : '服務條款'}
                    </button>
                    <span>{i18n.language === 'en' ? 'and' : '與'}</span>
                    <button
                        type="button"
                        onClick={() => setLegalDoc('privacy')}
                        className="text-[#d4af37]/80 hover:text-[#f3e5ab] underline underline-offset-2 mx-1 cursor-pointer"
                    >
                        {i18n.language === 'en' ? 'Privacy Policy' : '隱私權政策'}
                    </button>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-gray-500">
                    <a
                        href="https://www.majorarcana.app/privacy.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#d4af37] transition-colors"
                    >
                        {i18n.language === 'en' ? 'Privacy Page' : '隱私權網頁'}
                    </a>
                    <span>·</span>
                    <a
                        href="https://www.majorarcana.app/terms.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#d4af37] transition-colors"
                    >
                        {i18n.language === 'en' ? 'Terms Page' : '條款網頁'}
                    </a>
                    <span>·</span>
                    <a
                        href="https://www.majorarcana.app/delete-account.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#d4af37] transition-colors"
                    >
                        {i18n.language === 'en' ? 'Account Deletion Guide' : '帳號刪除說明'}
                    </a>
                </div>
            </footer>

            {legalDoc && (
                <LegalModal
                    type={legalDoc}
                    onClose={() => setLegalDoc(null)}
                    onSwitchType={(next) => setLegalDoc(next)}
                />
            )}
        </div>
    );
};

export default AuthPage;
