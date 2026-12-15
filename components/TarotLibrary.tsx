/**
 * 塔羅牌義圖書館元件（22 張大阿爾卡納完整中英雙語百科）
 * 同時支援：
 *  1. 嵌入主 App（支援 Android/iOS 原生打包與即時套用用戶目前選用的牌面風格）
 *  2. 獨立 SEO 入口頁（/cards 與 /cards/:id）
 */

import React, { useState, useEffect, useMemo } from 'react';
import { MAJOR_ARCANA } from '../constants';
import {
  MAJOR_ARCANA_ENCYCLOPEDIA,
  MajorArcanaEntry,
} from '../data/majorArcanaEncyclopedia';

interface TarotLibraryProps {
  /** 嵌入 App 時提供返回主畫面回呼 */
  onClose?: () => void;
  /** 點擊「開始占卜」CTA（嵌入 App 時切回占卜；獨立頁則導向 /） */
  onStartReading?: () => void;
  /** 取得目前套用牌組的單張牌圖片 URL（讓圖書館同步顯示已購花樣牌面） */
  getCardImageUrl?: (cardIndex: number) => string | null;
  /** 取得依目前 5 語系翻譯後的牌卡名稱（支援繁中／簡中／英／日／韓） */
  getLocalizedCardName?: (cardId: number, fallback: string) => string;
  /** 初始語系（zh | en） */
  language?: 'zh' | 'en';
  /** 是否允許在頁內切換中／英（獨立 /cards 頁面用） */
  showLangToggle?: boolean;
  /** 預設開啟的牌編號（供 SEO 深度連結使用） */
  initialCardId?: number | null;
}

type ElementFilter = 'all' | 'air' | 'fire' | 'water' | 'earth';
type DomainTab = 'love' | 'career' | 'finance';

const ELEMENT_FILTERS: { key: ElementFilter; icon: string; zh: string; en: string }[] = [
  { key: 'all', icon: '✦', zh: '全部 22 張', en: 'All 22' },
  { key: 'fire', icon: '🔥', zh: '火元素', en: 'Fire' },
  { key: 'water', icon: '💧', zh: '水元素', en: 'Water' },
  { key: 'air', icon: '🌬️', zh: '風元素', en: 'Air' },
  { key: 'earth', icon: '🌿', zh: '土元素', en: 'Earth' },
];

const TarotLibrary: React.FC<TarotLibraryProps> = ({
  onClose,
  onStartReading,
  getCardImageUrl,
  getLocalizedCardName,
  language = 'zh',
  showLangToggle = false,
  initialCardId = null,
}) => {
  const [lang, setLang] = useState<'zh' | 'en'>(language);
  const [selectedId, setSelectedId] = useState<number | null>(initialCardId);
  const [searchQuery, setSearchQuery] = useState('');
  const [elementFilter, setElementFilter] = useState<ElementFilter>('all');
  const [previewReversed, setPreviewReversed] = useState(false);
  const [activeDomain, setActiveDomain] = useState<DomainTab>('love');

  useEffect(() => {
    setLang(language);
  }, [language]);

  // 切換牌時回到頁頂並重置正逆位展示
  useEffect(() => {
    if (selectedId !== null) {
      setPreviewReversed(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [selectedId]);

  const isZh = lang === 'zh';

  const resolveCardTitle = (card: { id: number; name: string; nameZh: string }) => {
    if (getLocalizedCardName) {
      return getLocalizedCardName(card.id, isZh ? card.nameZh : card.name);
    }
    return isZh ? card.nameZh : card.name;
  };

  const selectedCard = selectedId !== null ? MAJOR_ARCANA[selectedId] : null;
  const selectedEntry: MajorArcanaEntry | null =
    selectedId !== null ? MAJOR_ARCANA_ENCYCLOPEDIA[selectedId] || null : null;
  const selectedContent = selectedEntry ? (isZh ? selectedEntry.zh : selectedEntry.en) : null;

  // SEO：同步更新網頁標題
  useEffect(() => {
    if (selectedCard && selectedEntry) {
      document.title = isZh
        ? `${selectedCard.nameZh}（${selectedCard.name}）牌義與正逆位深度解析 | Aetheris 塔羅牌義圖書館`
        : `${selectedCard.name} Tarot Meaning (Upright & Reversed) | Aetheris Tarot Library`;
    } else {
      document.title = isZh
        ? '塔羅牌牌義圖書館 - 22 張大阿爾卡納完整百科 | Aetheris'
        : 'Major Arcana Tarot Library - All 22 Card Meanings | Aetheris';
    }
  }, [selectedCard, selectedEntry, isZh]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MAJOR_ARCANA.filter((card) => {
      const entry = MAJOR_ARCANA_ENCYCLOPEDIA[card.id];
      if (!entry) return false;

      if (elementFilter !== 'all' && entry.elementKey !== elementFilter) {
        return false;
      }

      if (!q) return true;

      const haystack = [
        String(card.id),
        entry.roman,
        card.nameZh,
        card.name,
        entry.archetype.zh,
        entry.archetype.en,
        entry.astrology.zh,
        entry.astrology.en,
        entry.zh.subtitle,
        entry.en.subtitle,
        ...entry.zh.keywordsUpright,
        ...entry.zh.keywordsReversed,
        ...entry.en.keywordsUpright,
        ...entry.en.keywordsReversed,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [searchQuery, elementFilter]);

  const handleGoReading = () => {
    if (onStartReading) {
      onStartReading();
    } else if (onClose) {
      onClose();
    } else {
      window.location.href = '/';
    }
  };

  const handlePrevCard = () => {
    if (selectedId === null) return;
    setSelectedId(selectedId === 0 ? 21 : selectedId - 1);
  };

  const handleNextCard = () => {
    if (selectedId === null) return;
    setSelectedId(selectedId === 21 ? 0 : selectedId + 1);
  };

  return (
    <div className="min-h-screen w-full bg-[#060509] text-[#ddd] pb-16">
      {/* 頂部 Header */}
      <header className="border-b border-[#d4af37]/20 pt-20 sm:pt-10 pb-8 px-4 bg-gradient-to-b from-[#140e1a] via-[#09070d] to-transparent">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:border-[#d4af37]/50 transition-all text-sm"
              >
                <span>←</span> {isZh ? '返回占卜' : 'Back'}
              </button>
            ) : (
              <a
                href="/"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:border-[#d4af37]/50 transition-all text-sm"
              >
                <span>←</span> {isZh ? '返回首頁占卜' : 'Back to Oracle'}
              </a>
            )}

            {showLangToggle && (
              <button
                type="button"
                onClick={() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh'))}
                className="px-3.5 py-1.5 rounded-full bg-black/60 border border-[#d4af37]/35 text-[#f3e5ab] text-xs font-cinzel tracking-wider hover:border-[#d4af37]"
              >
                {isZh ? '🌐 English' : '🌐 繁體中文'}
              </button>
            )}
          </div>

          <div className="text-center">
            <h1 className="font-cinzel text-3xl md:text-5xl font-black tracking-wider gold-text-shimmer mb-2">
              TAROT LIBRARY
            </h1>
            <p className="font-cinzel text-[#d4af37]/75 text-xs sm:text-sm tracking-[0.25em] uppercase">
              {isZh
                ? '塔羅牌義圖書館 · 22 張大阿爾卡納深度百科'
                : 'Major Arcana Encyclopedia · All 22 Archetypes'}
            </p>
          </div>
        </div>
      </header>

      {selectedCard && selectedEntry && selectedContent ? (
        /* ==================== 單張牌深度解讀頁 ==================== */
        <main className="max-w-5xl mx-auto px-4 py-8 animate-fade-up">
          {/* 頂部導航：返回清單 + 上一張 / 下一張 */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-[#d4af37]/25 text-[#d4af37] hover:bg-[#d4af37]/10 text-sm transition-all"
            >
              <span>←</span> {isZh ? '返回 22 張大阿爾卡納總覽' : 'Back to All 22 Cards'}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevCard}
                className="px-3.5 py-1.5 rounded-full bg-gray-900 border border-gray-700 hover:border-[#d4af37]/60 text-gray-200 text-xs sm:text-sm transition-colors"
              >
                ← {resolveCardTitle(MAJOR_ARCANA[selectedId === 0 ? 21 : selectedId! - 1])}
              </button>
              <button
                type="button"
                onClick={handleNextCard}
                className="px-3.5 py-1.5 rounded-full bg-gray-900 border border-gray-700 hover:border-[#d4af37]/60 text-gray-200 text-xs sm:text-sm transition-colors"
              >
                {resolveCardTitle(MAJOR_ARCANA[selectedId === 21 ? 0 : selectedId! + 1])} →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* 左欄：牌面視覺 + 正逆位翻轉檢視 + 屬性檔案 */}
            <div className="lg:col-span-4 flex flex-col items-center">
              <div className="w-56 sm:w-64 rounded-2xl overflow-hidden border-2 border-[#d4af37]/50 shadow-[0_24px_70px_rgba(0,0,0,0.85)] bg-black">
                <img
                  src={getCardImageUrl?.(selectedCard.id) || selectedCard.image}
                  alt={isZh ? `${selectedCard.nameZh}塔羅牌` : `${selectedCard.name} Tarot Card`}
                  className={`w-full aspect-[2/3] object-cover transition-transform duration-500 ${
                    previewReversed ? 'rotate-180' : ''
                  }`}
                />
              </div>

              {/* 正位 / 逆位視覺切換按鈕 */}
              <div className="mt-4 inline-flex rounded-full bg-gray-900 p-1 border border-gray-700">
                <button
                  type="button"
                  onClick={() => setPreviewReversed(false)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                    !previewReversed
                      ? 'bg-[#d4af37] text-black shadow'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {isZh ? '✦ 正位視角' : '✦ Upright'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewReversed(true)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                    previewReversed
                      ? 'bg-rose-600 text-white shadow'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {isZh ? '↺ 逆位視角' : '↺ Reversed'}
                </button>
              </div>

              {/* 牌卡核心屬性表 */}
              <div className="w-full mt-6 p-5 rounded-2xl bg-gray-900/80 border border-[#d4af37]/20 space-y-3 text-sm">
                <div className="flex justify-between gap-2 pb-2 border-b border-gray-800">
                  <span className="text-gray-400">{isZh ? '羅馬編號' : 'Numeral'}</span>
                  <span className="text-[#f3e5ab] font-cinzel font-bold">
                    {selectedEntry.roman} ({String(selectedCard.id).padStart(2, '0')})
                  </span>
                </div>
                <div className="flex justify-between gap-2 pb-2 border-b border-gray-800">
                  <span className="text-gray-400">{isZh ? '對應元素' : 'Element'}</span>
                  <span className="text-white font-medium">
                    {selectedEntry.element.icon} {isZh ? selectedEntry.element.zh : selectedEntry.element.en}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pb-2 border-b border-gray-800">
                  <span className="text-gray-400">{isZh ? '占星對應' : 'Astrology'}</span>
                  <span className="text-white font-medium">
                    ✦ {isZh ? selectedEntry.astrology.zh : selectedEntry.astrology.en}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pb-2 border-b border-gray-800">
                  <span className="text-gray-400">{isZh ? '靈魂原型' : 'Archetype'}</span>
                  <span className="text-amber-300 font-medium">
                    {isZh ? selectedEntry.archetype.zh : selectedEntry.archetype.en}
                  </span>
                </div>
                <div className="pt-1">
                  <p className="text-gray-400 text-xs mb-1">{isZh ? '是非題傾向' : 'Yes / No Tendency'}</p>
                  <p className="text-gray-200 text-xs leading-relaxed">
                    {isZh ? selectedEntry.yesNo.zh : selectedEntry.yesNo.en}
                  </p>
                </div>
              </div>
            </div>

            {/* 右欄：深度牌義內容 */}
            <div className="lg:col-span-8 space-y-6">
              {/* 標題區 */}
              <div className="border-b border-[#d4af37]/20 pb-5">
                <p className="font-cinzel text-[#d4af37]/60 text-xs tracking-[0.35em] uppercase mb-1.5">
                  Major Arcana · No.{String(selectedCard.id).padStart(2, '0')} · {selectedEntry.roman}
                </p>
                <h2 className="font-cinzel text-3xl sm:text-4xl font-black text-[#f3e5ab]">
                  {resolveCardTitle(selectedCard)}
                </h2>
                {resolveCardTitle(selectedCard).trim().toLowerCase() !== selectedCard.name.trim().toLowerCase() && (
                  <p className="font-cinzel text-[#d4af37]/65 text-sm tracking-[0.2em] uppercase mt-1">
                    {selectedCard.name}
                  </p>
                )}
                <p className="text-amber-200/85 font-lora italic text-base sm:text-lg mt-3">
                  「{selectedContent.subtitle}」
                </p>
              </div>

              {/* 1. 核心牌義與愚者之旅定位 */}
              <section className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-[#d4af37]/10 via-gray-900/80 to-gray-900/90 border border-[#d4af37]/25">
                <h3 className="font-cinzel text-[#f3e5ab] text-sm font-bold tracking-widest uppercase mb-3 flex items-center gap-2">
                  <span>📖</span>
                  <span>{isZh ? '核心牌義與原型故事' : 'Core Meaning & Archetype'}</span>
                </h3>
                <p className="text-gray-200 leading-relaxed text-sm sm:text-base">
                  {selectedContent.overview}
                </p>
              </section>

              {/* 2. 牌面圖像象徵解析 */}
              <section className="p-5 sm:p-6 rounded-2xl bg-gray-900/75 border border-gray-800">
                <h3 className="font-cinzel text-[#d4af37] text-sm font-bold tracking-widest uppercase mb-3 flex items-center gap-2">
                  <span>🔍</span>
                  <span>{isZh ? '牌面圖像象徵解析' : 'Card Symbolism'}</span>
                </h3>
                <p className="text-gray-300 leading-relaxed text-sm sm:text-base">
                  {selectedContent.symbolism}
                </p>
              </section>

              {/* 3. 正位與逆位深度解析 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <section
                  className={`p-5 rounded-2xl border transition-all ${
                    !previewReversed
                      ? 'bg-[#d4af37]/10 border-[#d4af37]/50 shadow-lg shadow-[#d4af37]/10'
                      : 'bg-gray-900/70 border-[#d4af37]/20'
                  }`}
                >
                  <h3 className="font-cinzel text-[#f3e5ab] text-sm font-bold tracking-widest uppercase mb-3">
                    ✦ {isZh ? '正位深度解析' : 'Upright Interpretation'}
                  </h3>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {selectedContent.keywordsUpright.map((kw) => (
                      <span
                        key={kw}
                        className="px-2.5 py-0.5 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-[#f3e5ab] text-xs"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                  <p className="text-gray-200 text-sm leading-relaxed">
                    {selectedContent.uprightMeaning}
                  </p>
                </section>

                <section
                  className={`p-5 rounded-2xl border transition-all ${
                    previewReversed
                      ? 'bg-rose-950/35 border-rose-500/55 shadow-lg shadow-rose-900/20'
                      : 'bg-rose-950/15 border-rose-900/40'
                  }`}
                >
                  <h3 className="font-cinzel text-rose-300 text-sm font-bold tracking-widest uppercase mb-3">
                    ↺ {isZh ? '逆位深度解析' : 'Reversed Interpretation'}
                  </h3>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {selectedContent.keywordsReversed.map((kw) => (
                      <span
                        key={kw}
                        className="px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                  <p className="text-gray-200 text-sm leading-relaxed">
                    {selectedContent.reversedMeaning}
                  </p>
                </section>
              </div>

              {/* 4. 三大生活領域實務解析（感情／事業／財運） */}
              <section className="p-5 sm:p-6 rounded-2xl bg-gray-900/85 border border-gray-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="font-cinzel text-[#f3e5ab] text-sm font-bold tracking-widest uppercase">
                    🧭 {isZh ? '生活領域實務解讀' : 'Life Domain Guidance'}
                  </h3>
                  <div className="flex gap-1.5">
                    {([
                      { key: 'love', icon: '💕', zh: '感情關係', en: 'Love' },
                      { key: 'career', icon: '💼', zh: '事業學業', en: 'Career' },
                      { key: 'finance', icon: '💰', zh: '財運物質', en: 'Finance' },
                    ] as const).map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveDomain(tab.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          activeDomain === tab.key
                            ? 'bg-[#d4af37] text-black'
                            : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                        }`}
                      >
                        {tab.icon} {isZh ? tab.zh : tab.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-black/45 border border-[#d4af37]/20">
                    <p className="text-[#d4af37] text-xs font-bold mb-1.5">
                      ✦ {isZh ? '正位解讀' : 'Upright'}
                    </p>
                    <p className="text-gray-200 text-sm leading-relaxed">
                      {selectedContent[activeDomain].upright}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-black/45 border border-rose-900/40">
                    <p className="text-rose-300 text-xs font-bold mb-1.5">
                      ↺ {isZh ? '逆位解讀' : 'Reversed'}
                    </p>
                    <p className="text-gray-200 text-sm leading-relaxed">
                      {selectedContent[activeDomain].reversed}
                    </p>
                  </div>
                </div>
              </section>

              {/* 5. 行動建議與靈魂提問 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <section className="p-5 rounded-2xl bg-emerald-950/25 border border-emerald-500/30">
                  <h3 className="font-cinzel text-emerald-300 text-xs font-bold tracking-widest uppercase mb-2">
                    💡 {isZh ? '抽到此牌的行動建議' : 'Actionable Advice'}
                  </h3>
                  <p className="text-gray-200 text-sm leading-relaxed">
                    {selectedContent.advice}
                  </p>
                </section>

                <section className="p-5 rounded-2xl bg-purple-950/25 border border-purple-500/30">
                  <h3 className="font-cinzel text-purple-300 text-xs font-bold tracking-widest uppercase mb-2">
                    🪞 {isZh ? '給自己的靈魂提問' : 'Journal Reflection'}
                  </h3>
                  <p className="text-purple-100 font-lora italic text-sm leading-relaxed">
                    「{selectedContent.reflectionQuestion}」
                  </p>
                </section>
              </div>

              {/* 底部 CTA */}
              <div className="pt-4 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={handleGoReading}
                  className="px-8 py-3.5 rounded-full gold-button text-black font-cinzel font-black tracking-[0.2em] text-sm hover:scale-105 active:scale-95 transition-all shadow-xl"
                >
                  🔮 {isZh ? '立即進行專屬塔羅占卜 →' : 'Start a Personalized Reading →'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="text-sm text-gray-400 hover:text-[#f3e5ab] transition-colors"
                >
                  {isZh ? '瀏覽其他大阿爾卡納 →' : 'Browse other cards →'}
                </button>
              </div>
            </div>
          </div>
        </main>
      ) : (
        /* ==================== 22 張牌總覽網格 ==================== */
        <main className="max-w-6xl mx-auto px-4 py-8">
          <p className="text-center font-lora italic text-[#d4af37]/70 text-sm sm:text-base mb-6 px-4">
            {isZh
              ? '點擊任意一張牌，探索完整的圖像象徵、正逆位深度牌義與感情／事業／財運實務指引'
              : 'Select any card to explore full symbolism, upright & reversed meanings, and Love / Career / Finance guidance'}
          </p>

          {/* 搜尋與元素篩選列 */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-8">
            <div className="relative w-full md:w-80">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isZh
                    ? '🔍 搜尋牌名、關鍵字（如：死神、直覺、愛情）...'
                    : '🔍 Search card name, keyword, astrology...'
                }
                className="w-full px-4 py-2.5 rounded-full bg-gray-900/90 border border-[#d4af37]/30 focus:border-[#d4af37] text-white placeholder-gray-500 text-sm focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-sm"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {ELEMENT_FILTERS.map((el) => (
                <button
                  key={el.key}
                  type="button"
                  onClick={() => setElementFilter(el.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm transition-all ${
                    elementFilter === el.key
                      ? 'bg-[#d4af37] text-black font-bold shadow'
                      : 'bg-gray-900 text-gray-300 border border-gray-700 hover:border-[#d4af37]/50'
                  }`}
                >
                  {el.icon} {isZh ? el.zh : el.en}
                </button>
              ))}
            </div>
          </div>

          {/* 卡片清單 */}
          {filteredCards.length === 0 ? (
            <div className="text-center py-16 rounded-2xl bg-gray-900/50 border border-gray-800">
              <p className="text-gray-400 mb-3">
                {isZh ? '找不到符合條件的塔羅牌' : 'No matching tarot cards found'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setElementFilter('all');
                }}
                className="px-4 py-2 rounded-full bg-[#d4af37]/20 text-[#f3e5ab] text-xs"
              >
                {isZh ? '清除篩選條件' : 'Reset filters'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {filteredCards.map((card) => {
                const entry = MAJOR_ARCANA_ENCYCLOPEDIA[card.id];
                const content = isZh ? entry.zh : entry.en;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setSelectedId(card.id)}
                    className="group text-left bg-gray-900/70 rounded-2xl overflow-hidden border border-[#d4af37]/20 hover:border-[#d4af37]/75 transition-all hover:-translate-y-1 shadow-lg flex flex-col"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden bg-black">
                      <img
                        src={getCardImageUrl?.(card.id) || card.image}
                        alt={isZh ? `${card.nameZh}（${card.name}）塔羅牌` : `${card.name} Tarot Card`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25" />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 border border-[#d4af37]/40 text-[#f3e5ab] font-cinzel text-[10px] font-bold">
                        {entry.roman}
                      </span>
                      <span
                        className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/70 flex items-center justify-center text-xs"
                        title={isZh ? entry.element.zh : entry.element.en}
                      >
                        {entry.element.icon}
                      </span>
                    </div>

                    <div className="p-3 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="font-cinzel text-[#f3e5ab] font-bold text-sm truncate">
                          {resolveCardTitle(card)}
                        </p>
                        {resolveCardTitle(card).trim().toLowerCase() !== card.name.trim().toLowerCase() && (
                          <p className="text-[#d4af37]/55 font-cinzel text-[10px] tracking-wider uppercase truncate">
                            {card.name}
                          </p>
                        )}
                      </div>
                      <p className="text-gray-400 text-[11px] line-clamp-2 mt-2 leading-snug">
                        {content.keywordsUpright.slice(0, 3).join(' · ')}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 塔羅知識與 SEO 深度介紹區 */}
          <section className="mt-14 p-6 sm:p-8 rounded-2xl bg-gray-900/60 border border-[#d4af37]/15 space-y-4">
            <h2 className="font-cinzel text-xl text-[#f3e5ab] font-bold">
              {isZh ? '✦ 什麼是大阿爾卡納（Major Arcana）與「愚者之旅」？' : '✦ What Is the Major Arcana & The Fool’s Journey?'}
            </h2>
            <p className="text-gray-300 text-sm sm:text-base leading-relaxed">
              {isZh
                ? '大阿爾卡納是塔羅牌中最核心的 22 張主牌，從編號 0（愚者）一路延伸至 21（世界），象徵人類靈魂成長的完整生命弧線：最初我們如愚者般懷抱純真啟程，學習魔術師的專注顯化、女教皇的直覺傾聽、戀人的真心抉擇與戰車的自我駕馭；在中段經歷命運之輪的起落、倒吊人的視角翻轉、死神的蛻變斷捨離與高塔的破妄覺醒；最終在星星的療癒、太陽的喜悅與審判的召喚中，抵達世界牌的圓滿整合。'
                : 'The Major Arcana comprises the 22 archetypal trump cards of the tarot, journeying from 0 (The Fool) to XXI (The World). Together they map the full arc of human maturation—beginning with innocent curiosity, building mastery and conscious choice, enduring transformative turning points, and culminating in deep wholeness.'}
            </p>
            <p className="text-gray-400 text-sm leading-relaxed">
              {isZh
                ? '解讀正位與逆位時，請記得逆位並不代表「厄運」，而是同一股能量的內化、延遲、過度或提醒你停下來檢視盲點。若想針對你眼前的具體問題獲得結合牌陣位置的個人化深度解讀，歡迎點擊下方立即開啟占卜。'
                : 'When reading reversed cards, remember that reversals do not signal doom—they simply reveal where a card’s energy is turned inward, delayed, overextended, or inviting honest reflection.'}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleGoReading}
                className="px-6 py-2.5 rounded-full bg-[#d4af37] hover:bg-amber-400 text-black font-bold text-sm transition-colors"
              >
                🔮 {isZh ? '前往 Aetheris 免費占卜 →' : 'Try a Free Tarot Reading →'}
              </button>
            </div>
          </section>
        </main>
      )}
    </div>
  );
};

export default TarotLibrary;
