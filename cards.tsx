/**
 * 卡牌圖書館獨立入口頁（SEO 入口：/cards 與 /cards/:id）
 * 複用主 App 的 TarotLibrary 完整 22 張大阿爾卡納雙語百科元件
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import TarotLibrary from './components/TarotLibrary';
import './styles.css';

const parseInitialCardId = (): number | null => {
  try {
    const pathMatch = window.location.pathname.match(/\/cards\/(\d+)/);
    if (pathMatch) {
      const id = parseInt(pathMatch[1], 10);
      if (id >= 0 && id <= 21) return id;
    }
    const queryId = new URLSearchParams(window.location.search).get('id');
    if (queryId !== null) {
      const id = parseInt(queryId, 10);
      if (!Number.isNaN(id) && id >= 0 && id <= 21) return id;
    }
  } catch {
    // ignore
  }
  return null;
};

const CardLibraryStandalonePage: React.FC = () => {
  const initialCardId = parseInitialCardId();
  const browserLang = (navigator.language || '').toLowerCase();
  const defaultLang: 'zh' | 'en' = browserLang.startsWith('zh') || !browserLang ? 'zh' : 'en';

  return (
    <div className="min-h-screen bg-[#060509] text-[#ddd]">
      <TarotLibrary
        initialCardId={initialCardId}
        language={defaultLang}
        showLangToggle
      />
      <footer className="py-8 text-center border-t border-[#d4af37]/10 bg-[#060509]">
        <p className="font-cinzel text-[#d4af37]/35 text-xs tracking-[0.3em] uppercase">
          Aetheris Divine Oracle · majorarcana.app
        </p>
        <a
          href="/"
          className="inline-block mt-3 font-cinzel text-[#d4af37]/60 text-xs tracking-widest hover:text-[#d4af37] transition-colors"
        >
          ✦ 開始免費占卜 ✦
        </a>
      </footer>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<CardLibraryStandalonePage />);
}
