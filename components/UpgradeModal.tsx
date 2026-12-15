/**
 * 升級 VIP / 購買點數彈窗元件
 * 當免費用戶點擊進階牌陣或主動點擊升級時顯示
 */

import React from 'react';
import { useTranslation } from 'react-i18next';

interface UpgradeModalProps {
    onClose: () => void;
    onUpgrade?: () => void;
    remainingQuota?: number;
}

const UpgradeModal: React.FC<UpgradeModalProps> = ({ onClose, onUpgrade, remainingQuota = 0 }) => {
    const { t } = useTranslation();

    const handleUpgrade = () => {
        onClose();
        if (onUpgrade) {
            onUpgrade();
        } else {
            // 導向 App 內的方案與升級頁面（避免跳轉不存在的 /services 造成 404）
            window.dispatchEvent(new CustomEvent('navigate', { detail: 'pricing' }));
        }
    };

    return (
        <div
            className="fixed inset-0 bg-black/90 flex items-center justify-center z-[100] p-4 animate-fade-in"
            onClick={onClose}
        >
            <div
                className="w-full max-w-md bg-gradient-to-b from-gray-900 to-black border-2 border-[#d4af37]/40 rounded-3xl p-8 text-center relative overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* 裝飾背景（純 CSS 離線可用，不依賴外部紋理 CDN） */}
                <div className="absolute inset-0 opacity-10 mystic-diamond-pattern pointer-events-none"></div>

                {/* 關閉按鈕 */}
                <button
                    onClick={onClose}
                    aria-label="關閉"
                    className="absolute top-4 right-4 text-[#d4af37]/60 hover:text-[#d4af37] text-2xl transition-colors"
                >
                    ✕
                </button>

                {/* 圖標 */}
                <div className="text-6xl mb-6 animate-float">🔮</div>

                {/* 標題 */}
                <h2 className="text-2xl font-cinzel font-black text-[#d4af37] tracking-widest mb-3">
                    {t('upgrade.title')}
                </h2>

                <p className="text-[#d4af37]/60 font-lora italic mb-8 leading-relaxed whitespace-pre-line">
                    {t('upgrade.desc')}
                </p>

                {/* VIP 權益 */}
                <div className="bg-black/40 rounded-2xl p-6 mb-8 border border-[#d4af37]/20">
                    <p className="text-[#d4af37]/80 font-cinzel text-sm tracking-widest uppercase mb-4">
                        {t('upgrade.benefits_title')}
                    </p>
                    <ul className="text-left space-y-3 text-[#d4af37]/70">
                        <li className="flex items-center gap-3">
                            <span className="text-green-400">✓</span>
                            <span>{t('upgrade.benefit_1')}</span>
                        </li>
                        <li className="flex items-center gap-3">
                            <span className="text-green-400">✓</span>
                            <span>{t('upgrade.benefit_2')}</span>
                        </li>
                        <li className="flex items-center gap-3">
                            <span className="text-green-400">✓</span>
                            <span>{t('upgrade.benefit_3')}</span>
                        </li>
                        <li className="flex items-center gap-3">
                            <span className="text-green-400">✓</span>
                            <span>{t('upgrade.benefit_4')}</span>
                        </li>
                    </ul>
                </div>

                {/* 按鈕 */}
                <div className="space-y-3">
                    <button
                        onClick={handleUpgrade}
                        className="w-full py-4 rounded-full bg-gradient-to-r from-amber-500 to-yellow-500 text-black font-cinzel font-black tracking-widest hover:brightness-110 transition-all active:scale-95 shadow-lg shadow-amber-500/30"
                    >
                        {t('upgrade.upgrade_now')}
                    </button>
                    <button
                        onClick={onClose}
                        className="w-full py-3 text-[#d4af37]/40 font-cinzel text-sm tracking-widest hover:text-[#d4af37]/70 transition-colors"
                    >
                        {t('upgrade.later')}
                    </button>
                </div>

                {/* 底部說明 */}
                <p className="mt-6 text-[#d4af37]/45 text-xs font-cinzel leading-relaxed">
                    {t('upgrade.monthly_reset', { count: remainingQuota })}
                </p>
            </div>
        </div>
    );
};

export default UpgradeModal;
