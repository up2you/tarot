import React from 'react';
import { useTranslation } from 'react-i18next';

interface TarotLogoProps {
  compact?: boolean;
}

export const TarotLogo: React.FC<TarotLogoProps> = ({ compact = false }) => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center text-center">
      {/* Aetheris 品牌星穹徽章（使用 tarologo 製作之高畫質透明圓角圖標） */}
      <div className={`relative ${compact ? 'w-20 h-20 mb-3' : 'w-24 h-24 sm:w-28 sm:h-28 mb-4'} flex items-center justify-center group`}>
        {/* 外層星光金暈 */}
        <div className="absolute -inset-2 rounded-[26px] bg-gradient-to-tr from-[#D4AF37]/30 via-[#7B4DFF]/25 to-[#F6E7B7]/35 blur-xl opacity-75 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
        {/* 徽章本體 */}
        <div className="relative w-full h-full rounded-[22px] p-[2px] bg-gradient-to-b from-[#F6E7B7]/80 via-[#D4AF37]/60 to-[#8A641A]/70 shadow-[0_12px_35px_rgba(0,0,0,0.65)] transition-transform duration-500 group-hover:scale-105">
          <img
            src="/aetheris-logo.webp"
            alt="Aetheris Tarot Logo"
            className="w-full h-full object-cover rounded-[20px] bg-[#0B112B]"
          />
        </div>
      </div>

      {/* 品牌主標 */}
      <h1 className={`${compact ? 'text-2xl sm:text-3xl mb-1.5' : 'text-3xl sm:text-5xl mb-2'} font-cinzel font-black tracking-[0.26em] text-transparent bg-clip-text bg-gradient-to-b from-[#FFF6D6] via-[#D4AF37] to-[#9E751E] drop-shadow-[0_2px_12px_rgba(212,175,55,0.45)]`}>
        AETHERIS
      </h1>

      {/* 副標題裝飾 */}
      <div className="flex items-center gap-2 text-[#D4AF37]/90 text-xs sm:text-sm tracking-[0.22em] font-serif">
        <span className="h-[1px] w-6 bg-gradient-to-r from-transparent to-[#D4AF37]/60"></span>
        <span className="text-[10px]">✦</span>
        <span className="text-[#F6E7B7] drop-shadow-[0_0_8px_rgba(246,231,183,0.3)]">
          {t('auth.brand_tagline', { defaultValue: t('auth.welcome_subtitle') || '星穹神諭聖殿 · 探索命運的奧秘' })}
        </span>
        <span className="text-[10px]">✦</span>
        <span className="h-[1px] w-6 bg-gradient-to-l from-transparent to-[#D4AF37]/60"></span>
      </div>
    </div>
  );
};
