/**
 * 法律條款彈窗（隱私權政策 & 服務條款）
 * 供登入頁、個人中心與 Google Play / App Store 合規查閱使用
 */

import React from 'react';
import { useTranslation } from 'react-i18next';

export type LegalDocType = 'privacy' | 'terms';

interface LegalModalProps {
    type: LegalDocType;
    onClose: () => void;
    onSwitchType?: (type: LegalDocType) => void;
}

const LegalModal: React.FC<LegalModalProps> = ({ type, onClose, onSwitchType }) => {
    const { i18n } = useTranslation();
    const isEn = i18n.language === 'en';

    return (
        <div
            className="fixed inset-0 z-[200] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={onClose}
        >
            <div
                className="w-full max-w-2xl max-h-[85vh] bg-[#0d0a0b] border border-[#d4af37]/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* 標題與切換 */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#d4af37]/20">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => onSwitchType?.('privacy')}
                            className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${
                                type === 'privacy'
                                    ? 'bg-[#d4af37]/20 text-[#f3e5ab] border border-[#d4af37]/40'
                                    : 'text-gray-400 hover:text-white'
                            }`}
                        >
                            {isEn ? 'Privacy Policy' : '隱私權政策'}
                        </button>
                        <button
                            type="button"
                            onClick={() => onSwitchType?.('terms')}
                            className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${
                                type === 'terms'
                                    ? 'bg-[#d4af37]/20 text-[#f3e5ab] border border-[#d4af37]/40'
                                    : 'text-gray-400 hover:text-white'
                            }`}
                        >
                            {isEn ? 'Terms of Service' : '服務條款'}
                        </button>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="text-gray-400 hover:text-white text-xl px-2 py-1"
                    >
                        ✕
                    </button>
                </div>

                {/* 內文 */}
                <div className="p-6 overflow-y-auto custom-scrollbar space-y-4 text-sm leading-relaxed text-gray-300">
                    {type === 'privacy' ? (
                        isEn ? (
                            <>
                                <h2 className="text-xl font-bold text-[#f3e5ab]">Aetheris Tarot Privacy Policy</h2>
                                <p className="text-xs text-gray-500">Last Updated: 2026</p>
                                <p>
                                    Aetheris Tarot (&quot;we&quot;, &quot;our&quot;) respects your privacy. This policy explains what data we collect, how we use it, and your rights.
                                </p>
                                <h3 className="text-base font-bold text-[#d4af37]">1. Information We Collect</h3>
                                <ul className="list-disc pl-5 space-y-1">
                                    <li><strong>Account Data:</strong> Email address, display name, and authentication tokens managed via Supabase Auth (including Google Sign-In if chosen).</li>
                                    <li><strong>Reading Data:</strong> Questions you submit for tarot interpretation, drawn cards, and saved reading history (stored locally on your device or synced to your account).</li>
                                    <li><strong>Purchase Records:</strong> Subscription status, credit balance, and transaction references processed via authorized payment providers.</li>
                                </ul>
                                <h3 className="text-base font-bold text-[#d4af37]">2. How We Use Information</h3>
                                <p>
                                    We use your data strictly to provide tarot readings (including AI-assisted interpretation via secure server proxies), sync your card styles and VIP status, and maintain service stability. We never sell your personal data to third parties.
                                </p>
                                <h3 className="text-base font-bold text-[#d4af37]">3. Data Deletion & Your Rights</h3>
                                <p>
                                    You may permanently delete your account and associated personal data at any time from <strong>Profile &gt; Account Security &gt; Delete Account</strong> inside the app, or by emailing <strong>support@majorarcana.app</strong>.
                                </p>
                            </>
                        ) : (
                            <>
                                <h2 className="text-xl font-bold text-[#f3e5ab]">Aetheris Tarot 隱私權政策</h2>
                                <p className="text-xs text-gray-500">最後更新：2026 年</p>
                                <p>
                                    Aetheris Tarot（以下簡稱「本服務」）重視您的個人隱私。本政策說明我們如何蒐集、使用、保護您的資料，以及您所享有的權利。
                                </p>
                                <h3 className="text-base font-bold text-[#d4af37]">一、我們蒐集的資料</h3>
                                <ul className="list-disc pl-5 space-y-1">
                                    <li><strong>帳號資料</strong>：您註冊或使用 Google 登入時提供的電子郵件、暱稱與認證資訊（由 Supabase Auth 安全管理）。</li>
                                    <li><strong>占卜互動資料</strong>：您輸入的提問內容、抽出的牌陣與解讀歷史（訪客記錄僅保存於本機裝置；登入會員可同步至帳號）。</li>
                                    <li><strong>交易與權益紀錄</strong>：訂閱方案狀態、點數餘額與經合法金流服務商回傳之訂單編號（本服務不儲存您的信用卡完整卡號）。</li>
                                </ul>
                                <h3 className="text-base font-bold text-[#d4af37]">二、資料使用方式與 AI 處理</h3>
                                <p>
                                    您的提問與牌面資訊僅用於即時產生塔羅／東方智慧解讀（透過加密伺服器代理呼叫 AI 模型）、維護會員權益與改善使用體驗。我們絕不將您的個人資料出售予任何第三方。
                                </p>
                                <h3 className="text-base font-bold text-[#d4af37]">三、資料刪除與您的權利</h3>
                                <p>
                                    您隨時可於本服務的「<strong>個人中心 → 帳號安全 → 永久刪除帳號</strong>」一鍵刪除帳號與個人資料，或來信 <strong>support@majorarcana.app</strong> 申請協助處理。
                                </p>
                            </>
                        )
                    ) : (
                        isEn ? (
                            <>
                                <h2 className="text-xl font-bold text-[#f3e5ab]">Aetheris Tarot Terms of Service</h2>
                                <p className="text-xs text-gray-500">Last Updated: 2026</p>
                                <h3 className="text-base font-bold text-[#d4af37]">1. Entertainment & Reflection Purpose</h3>
                                <p>
                                    All tarot readings, Eastern wisdom interpretations, and AI-generated insights provided by Aetheris Tarot are intended strictly for personal reflection, inspiration, and entertainment. They do not constitute medical, legal, financial, or psychological advice.
                                </p>
                                <h3 className="text-base font-bold text-[#d4af37]">2. Accounts & Acceptable Use</h3>
                                <p>
                                    You are responsible for keeping your account credentials secure and must not abuse, scrape, or attempt to bypass service quotas or payment systems.
                                </p>
                                <h3 className="text-base font-bold text-[#d4af37]">3. Digital Purchases & Subscriptions</h3>
                                <p>
                                    Paid credits, VIP plans, and card styles are digital goods granted immediately upon verified payment completion. For billing support, contact <strong>support@majorarcana.app</strong>.
                                </p>
                            </>
                        ) : (
                            <>
                                <h2 className="text-xl font-bold text-[#f3e5ab]">Aetheris Tarot 服務條款</h2>
                                <p className="text-xs text-gray-500">最後更新：2026 年</p>
                                <h3 className="text-base font-bold text-[#d4af37]">一、服務性質與免責聲明</h3>
                                <p>
                                    本服務提供之西方塔羅原型解讀、東方易理智慧分析與 AI 輔助建議，皆僅供個人自我覺察、靈感啟發與休閒參考之用，不構成任何醫療、法律、財務投資或專業心理諮商建議。重大人生決策請自行審慎評估並諮詢相關專業人士。
                                </p>
                                <h3 className="text-base font-bold text-[#d4af37]">二、帳號與合理使用</h3>
                                <p>
                                    您應妥善保管個人帳號與登入憑證，不得以自動化腳本濫用 AI 解讀資源、試圖規避額度控管或干擾系統正常運作。
                                </p>
                                <h3 className="text-base font-bold text-[#d4af37]">三、數位商品與會員權益</h3>
                                <p>
                                    點數方案、VIP 會員與牌面風格屬數位內容服務，於金流驗證完成後即時發放至您的帳號。如有帳務或使用疑問，請聯繫 <strong>support@majorarcana.app</strong>。
                                </p>
                            </>
                        )
                    )}
                </div>

                {/* 底部確認與公開網頁連結 */}
                <div className="px-6 py-4 border-t border-[#d4af37]/20 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                        <a
                            href={`https://www.majorarcana.app/${type === 'privacy' ? 'privacy' : 'terms'}.html`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#d4af37]/80 hover:text-[#f3e5ab] underline underline-offset-2"
                        >
                            {isEn ? 'Open Web Version ↗' : '開啟獨立網頁 ↗'}
                        </a>
                        <a
                            href="https://www.majorarcana.app/delete-account.html"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-gray-400 hover:text-[#f3e5ab] underline underline-offset-2"
                        >
                            {isEn ? 'Account Deletion Guide ↗' : '帳號刪除說明 ↗'}
                        </a>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-6 py-2 rounded-lg bg-[#d4af37] text-black font-bold text-sm hover:brightness-110 transition-all"
                    >
                        {isEn ? 'Close' : '我了解了'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LegalModal;
