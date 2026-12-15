/**
 * 塔羅牌義圖書館元件（22 張大阿爾卡納完整 5 語系百科）
 * 支援：繁體中文 (zh-TW)、简体中文 (zh-CN)、English (en)、日本語 (ja)、한국어 (ko)
 * 各語系百科內容按需動態載入，不增加主 App 初始體積。
 */

import React, { useState, useEffect, useMemo } from 'react';
import { MAJOR_ARCANA } from '../constants';
import {
  EncyclopediaLocale,
  LocalizedCardEncyclopedia,
  MAJOR_ARCANA_META,
  loadEncyclopediaContent,
  normalizeEncyclopediaLocale,
} from '../data/encyclopedia/meta';

interface TarotLibraryProps {
  /** 嵌入 App 時提供返回主畫面回呼 */
  onClose?: () => void;
  /** 點擊「開始占卜」CTA（嵌入 App 時切回占卜；獨立頁則導向 /） */
  onStartReading?: () => void;
  /** 取得目前套用牌組的單張牌圖片 URL（讓圖書館同步顯示已購花樣牌面） */
  getCardImageUrl?: (cardIndex: number) => string | null;
  /** 取得依目前語系翻譯後的牌卡名稱 */
  getLocalizedCardName?: (cardId: number, fallback: string) => string;
  /** 當前語系（支援 zh-TW / zh-CN / en / ja / ko） */
  language?: string;
  /** 是否顯示頁內 5 語系切換器（獨立 /cards 頁面用） */
  showLangToggle?: boolean;
  /** 預設開啟的牌編號（供 SEO 深度連結使用） */
  initialCardId?: number | null;
}

type ElementFilter = 'all' | 'air' | 'fire' | 'water' | 'earth';
type DomainTab = 'love' | 'career' | 'finance';

// 獨立頁（/cards）無 i18n context 時各語系 22 張牌原生名稱
const FALLBACK_CARD_NAMES: Record<EncyclopediaLocale, Record<number, string>> = {
  'zh-TW': {
    0: '愚者', 1: '魔術師', 2: '女教皇', 3: '皇后', 4: '皇帝', 5: '教皇',
    6: '戀人', 7: '戰車', 8: '力量', 9: '隱士', 10: '命運之輪', 11: '正義',
    12: '倒吊人', 13: '死亡', 14: '節制', 15: '惡魔', 16: '高塔', 17: '星星',
    18: '月亮', 19: '太陽', 20: '審判', 21: '世界',
  },
  'zh-CN': {
    0: '愚者', 1: '魔术师', 2: '女教皇', 3: '皇后', 4: '皇帝', 5: '教皇',
    6: '恋人', 7: '战车', 8: '力量', 9: '隐士', 10: '命运之轮', 11: '正义',
    12: '倒吊人', 13: '死亡', 14: '节制', 15: '恶魔', 16: '高塔', 17: '星星',
    18: '月亮', 19: '太阳', 20: '审判', 21: '世界',
  },
  en: {
    0: 'The Fool', 1: 'The Magician', 2: 'The High Priestess', 3: 'The Empress', 4: 'The Emperor', 5: 'The Hierophant',
    6: 'The Lovers', 7: 'The Chariot', 8: 'Strength', 9: 'The Hermit', 10: 'Wheel of Fortune', 11: 'Justice',
    12: 'The Hanged Man', 13: 'Death', 14: 'Temperance', 15: 'The Devil', 16: 'The Tower', 17: 'The Star',
    18: 'The Moon', 19: 'The Sun', 20: 'Judgement', 21: 'The World',
  },
  ja: {
    0: '愚者', 1: '魔術師', 2: '女教皇', 3: '女帝', 4: '皇帝', 5: '法王',
    6: '恋人', 7: '戦車', 8: '力', 9: '隠者', 10: '運命の輪', 11: '正義',
    12: '吊るされた男', 13: '死神', 14: '節制', 15: '悪魔', 16: '塔', 17: '星',
    18: '月', 19: '太陽', 20: '審判', 21: '世界',
  },
  ko: {
    0: '바보', 1: '마법사', 2: '여교황', 3: '여제', 4: '황제', 5: '교황',
    6: '연인', 7: '전차', 8: '힘', 9: '은둔자', 10: '운명의 수레바퀴', 11: '정의',
    12: '매달린 사람', 13: '죽음', 14: '절제', 15: '악마', 16: '탑', 17: '별',
    18: '달', 19: '태양', 20: '심판', 21: '세계',
  },
};

// 日文片假名讀音副標（讓日文介面清晰呈現日式塔羅感，不與中文混淆）
const JA_READINGS: Record<number, string> = {
  0: 'ぐしゃ · The Fool',
  1: 'まじゅつし · The Magician',
  2: 'おんなきょうこう · The High Priestess',
  3: 'じょてい · The Empress',
  4: 'こうてい · The Emperor',
  5: 'ほうおう · The Hierophant',
  6: 'こいびと · The Lovers',
  7: 'せんしゃ · The Chariot',
  8: 'ちから · Strength',
  9: 'いんじゃ · The Hermit',
  10: 'うんめいのわ · Wheel of Fortune',
  11: 'せいぎ · Justice',
  12: 'つるされたおとこ · The Hanged Man',
  13: 'しにがみ · Death',
  14: 'せっせい · Temperance',
  15: 'あくま · The Devil',
  16: 'とう · The Tower',
  17: 'ほし · The Star',
  18: 'つき · The Moon',
  19: 'たいよう · The Sun',
  20: 'しんぱん · Judgement',
  21: 'せかい · The World',
};

interface LibraryUiCopy {
  pageTitle: string;
  cardTitleSuffix: string;
  backToOracle: string;
  backHome: string;
  subtitle: string;
  backToList: string;
  uprightView: string;
  reversedView: string;
  numeral: string;
  element: string;
  astrology: string;
  archetype: string;
  yesNo: string;
  coreMeaning: string;
  symbolism: string;
  uprightTitle: string;
  reversedTitle: string;
  domainTitle: string;
  domainLove: string;
  domainCareer: string;
  domainFinance: string;
  uprightShort: string;
  reversedShort: string;
  adviceTitle: string;
  reflectionTitle: string;
  ctaReading: string;
  browseOthers: string;
  gridIntro: string;
  searchPlaceholder: string;
  allCards: string;
  noResults: string;
  resetFilters: string;
  seoHeading: string;
  seoP1: string;
  seoP2: string;
  seoCta: string;
  loading: string;
}

const UI_COPY: Record<EncyclopediaLocale, LibraryUiCopy> = {
  'zh-TW': {
    pageTitle: '塔羅牌牌義圖書館 - 22 張大阿爾卡納完整百科 | Aetheris',
    cardTitleSuffix: '牌義與正逆位深度解析 | Aetheris 塔羅牌義圖書館',
    backToOracle: '返回占卜',
    backHome: '返回首頁占卜',
    subtitle: '塔羅牌義圖書館 · 22 張大阿爾卡納深度百科',
    backToList: '返回 22 張大阿爾卡納總覽',
    uprightView: '✦ 正位視角',
    reversedView: '↺ 逆位視角',
    numeral: '羅馬編號',
    element: '對應元素',
    astrology: '占星對應',
    archetype: '靈魂原型',
    yesNo: '是非題傾向',
    coreMeaning: '核心牌義與原型故事',
    symbolism: '牌面圖像象徵解析',
    uprightTitle: '正位深度解析',
    reversedTitle: '逆位深度解析',
    domainTitle: '生活領域實務解讀',
    domainLove: '感情關係',
    domainCareer: '事業學業',
    domainFinance: '財運物質',
    uprightShort: '正位解讀',
    reversedShort: '逆位解讀',
    adviceTitle: '抽到此牌的行動建議',
    reflectionTitle: '給自己的靈魂提問',
    ctaReading: '立即進行專屬塔羅占卜 →',
    browseOthers: '瀏覽其他大阿爾卡納 →',
    gridIntro: '點擊任意一張牌，探索完整的圖像象徵、正逆位深度牌義與感情／事業／財運實務指引',
    searchPlaceholder: '🔍 搜尋牌名、關鍵字（如：死神、直覺、愛情）...',
    allCards: '全部 22 張',
    noResults: '找不到符合條件的塔羅牌',
    resetFilters: '清除篩選條件',
    seoHeading: '✦ 什麼是大阿爾卡納（Major Arcana）與「愚者之旅」？',
    seoP1: '大阿爾卡納是塔羅牌中最核心的 22 張主牌，從編號 0（愚者）一路延伸至 21（世界），象徵人類靈魂成長的完整生命弧線：最初我們如愚者般懷抱純真啟程，學習魔術師的專注顯化、女教皇的直覺傾聽、戀人的真心抉擇與戰車的自我駕馭；在中段經歷命運之輪的起落、倒吊人的視角翻轉、死神的蛻變斷捨離與高塔的破妄覺醒；最終在星星的療癒、太陽的喜悅與審判的召喚中，抵達世界牌的圓滿整合。',
    seoP2: '解讀正位與逆位時，請記得逆位並不代表「厄運」，而是同一股能量的內化、延遲、過度或提醒你停下來檢視盲點。若想針對眼前的具體問題獲得結合牌陣位置的個人化深度解讀，歡迎立即開啟占卜。',
    seoCta: '前往 Aetheris 免費占卜 →',
    loading: '正在載入大阿爾卡納牌義百科...',
  },
  'zh-CN': {
    pageTitle: '塔罗牌义图书馆 - 22 张大阿尔卡纳完整百科 | Aetheris',
    cardTitleSuffix: '牌义与正逆位深度解析 | Aetheris 塔罗牌义图书馆',
    backToOracle: '返回占卜',
    backHome: '返回首页占卜',
    subtitle: '塔罗牌义图书馆 · 22 张大阿尔卡纳深度百科',
    backToList: '返回 22 张大阿尔卡纳总览',
    uprightView: '✦ 正位视角',
    reversedView: '↺ 逆位视角',
    numeral: '罗马编号',
    element: '对应元素',
    astrology: '占星对应',
    archetype: '灵魂原型',
    yesNo: '是非题倾向',
    coreMeaning: '核心牌义与原型故事',
    symbolism: '牌面图像象征解析',
    uprightTitle: '正位深度解析',
    reversedTitle: '逆位深度解析',
    domainTitle: '生活领域实务解读',
    domainLove: '感情关系',
    domainCareer: '事业学业',
    domainFinance: '财运物质',
    uprightShort: '正位解读',
    reversedShort: '逆位解读',
    adviceTitle: '抽到此牌的行动建议',
    reflectionTitle: '给自己的灵魂提问',
    ctaReading: '立即进行专属塔罗占卜 →',
    browseOthers: '浏览其他大阿尔卡纳 →',
    gridIntro: '点击任意一张牌，探索完整的图像象征、正逆位深度牌义与感情／事业／财运实务指引',
    searchPlaceholder: '🔍 搜索牌名、关键词（如：死神、直觉、爱情）...',
    allCards: '全部 22 张',
    noResults: '找不到符合条件的塔罗牌',
    resetFilters: '清除筛选条件',
    seoHeading: '✦ 什么是大阿尔卡纳（Major Arcana）与“愚者之旅”？',
    seoP1: '大阿尔卡纳是塔罗牌中最核心的 22 张主牌，从编号 0（愚者）一路延伸至 21（世界），象征人类灵魂成长的完整生命弧线：最初我们如愚者般怀抱纯真启程，学习魔术师的专注显化、女教皇的直觉倾听、恋人的真心抉择与战车的自我驾驭；在中段经历命运之轮的起落、倒吊人的视角翻转、死神的蜕变断舍离与高塔的破妄觉醒；最终在星星的疗愈、太阳的喜悦与审判的召唤中，抵达世界牌的圆满整合。',
    seoP2: '解读正位与逆位时，请记得逆位并不代表“厄运”，而是同一股能量的内化、延迟、过度或提醒你停下来审视盲点。若想针对眼前的具体问题获得结合牌阵位置的个性化深度解读，欢迎立即开启占卜。',
    seoCta: '前往 Aetheris 免费占卜 →',
    loading: '正在加载大阿尔卡纳牌义百科...',
  },
  en: {
    pageTitle: 'Major Arcana Tarot Library - All 22 Card Meanings | Aetheris',
    cardTitleSuffix: 'Tarot Meaning (Upright & Reversed) | Aetheris Tarot Library',
    backToOracle: 'Back',
    backHome: 'Back to Oracle',
    subtitle: 'Major Arcana Encyclopedia · All 22 Archetypes',
    backToList: 'Back to All 22 Cards',
    uprightView: '✦ Upright',
    reversedView: '↺ Reversed',
    numeral: 'Numeral',
    element: 'Element',
    astrology: 'Astrology',
    archetype: 'Archetype',
    yesNo: 'Yes / No Tendency',
    coreMeaning: 'Core Meaning & Archetype',
    symbolism: 'Card Symbolism',
    uprightTitle: 'Upright Interpretation',
    reversedTitle: 'Reversed Interpretation',
    domainTitle: 'Life Domain Guidance',
    domainLove: 'Love',
    domainCareer: 'Career',
    domainFinance: 'Finance',
    uprightShort: 'Upright',
    reversedShort: 'Reversed',
    adviceTitle: 'Actionable Advice',
    reflectionTitle: 'Journal Reflection',
    ctaReading: 'Start a Personalized Reading →',
    browseOthers: 'Browse other cards →',
    gridIntro: 'Select any card to explore full symbolism, upright & reversed meanings, and Love / Career / Finance guidance',
    searchPlaceholder: '🔍 Search card name, keyword, astrology...',
    allCards: 'All 22',
    noResults: 'No matching tarot cards found',
    resetFilters: 'Reset filters',
    seoHeading: '✦ What Is the Major Arcana & The Fool’s Journey?',
    seoP1: 'The Major Arcana comprises the 22 archetypal trump cards of the tarot, journeying from 0 (The Fool) to XXI (The World). Together they map the full arc of human maturation—beginning with innocent curiosity, building mastery and conscious choice, enduring transformative turning points, and culminating in deep wholeness.',
    seoP2: 'When reading reversed cards, remember that reversals do not signal doom—they simply reveal where a card’s energy is turned inward, delayed, overextended, or inviting honest reflection.',
    seoCta: 'Try a Free Tarot Reading →',
    loading: 'Loading Major Arcana Encyclopedia...',
  },
  ja: {
    pageTitle: 'タロット意味図鑑 - 大アルカナ全22枚完全解説 | Aetheris',
    cardTitleSuffix: 'の意味・正位置と逆位置の完全解説 | Aetheris タロット図鑑',
    backToOracle: '占いに戻る',
    backHome: '占いトップへ戻る',
    subtitle: 'タロット意味図鑑 · 大アルカナ全22枚 完全ガイド',
    backToList: '大アルカナ22枚一覧へ戻る',
    uprightView: '✦ 正位置で見る',
    reversedView: '↺ 逆位置で見る',
    numeral: 'カード番号',
    element: 'エレメント',
    astrology: '対応する星・星座',
    archetype: 'アーキタイプ',
    yesNo: 'YES / NO 傾向',
    coreMeaning: 'カードの本質と物語',
    symbolism: '絵柄と象徴の読み解き',
    uprightTitle: '正位置の詳しい意味',
    reversedTitle: '逆位置の詳しい意味',
    domainTitle: 'テーマ別の実践リーディング',
    domainLove: '恋愛・人間関係',
    domainCareer: '仕事・学び',
    domainFinance: '金運・物質面',
    uprightShort: '正位置の解釈',
    reversedShort: '逆位置の解釈',
    adviceTitle: 'このカードが出た時のアドバイス',
    reflectionTitle: '自分への問いかけ',
    ctaReading: 'この直感でタロット占いを始める →',
    browseOthers: '他の大アルカナを見る →',
    gridIntro: '気になるカードをタップすると、絵柄の象徴・正位置／逆位置の詳しい意味・恋愛／仕事／金運のアドバイスをご覧いただけます',
    searchPlaceholder: '🔍 カード名・キーワードで検索（例：死神、直感、恋愛）...',
    allCards: '全22枚',
    noResults: '条件に一致するカードが見つかりませんでした',
    resetFilters: '検索条件をリセット',
    seoHeading: '✦ 大アルカナ（Major Arcana）と「愚者の旅」とは？',
    seoP1: '大アルカナはタロットカードの中核をなす22枚の特別なカードで、0番「愚者」から21番「世界」までが魂の成長物語（愚者の旅）を描いています。無垢な旅立ちから始まり、創造・直感・選択・試練・変容を経て、やがて統合と大成へと至る人生の大切な節目を象徴しています。',
    seoP2: '逆位置は決して「不運」を意味するものではありません。エネルギーの内向化や一時的な停滞、あるいは視点を変えるための優しいサインとして読み解きます。あなたの具体的な悩みに合わせたリーディングは、ぜひ占い画面でお試しください。',
    seoCta: 'Aetheris で無料タロット占いを始める →',
    loading: 'タロット意味図鑑を読み込み中...',
  },
  ko: {
    pageTitle: '타로 카드 의미 도서관 - 메이저 아르카나 22장 완전 백과 | Aetheris',
    cardTitleSuffix: '카드 의미·정위치/역위치 심층 해설 | Aetheris 타로 도서관',
    backToOracle: '점으로 돌아가기',
    backHome: '홈으로 돌아가기',
    subtitle: '타로 카드 의미 도서관 · 메이저 아르카나 22장 심층 백과',
    backToList: '메이저 아르카나 22장 목록으로',
    uprightView: '✦ 정위치 보기',
    reversedView: '↺ 역위치 보기',
    numeral: '로마 숫자',
    element: '대응 원소',
    astrology: '점성술 대응',
    archetype: '영혼의 원형',
    yesNo: 'YES / NO 경향',
    coreMeaning: '핵심 의미와 원형 이야기',
    symbolism: '카드 도상과 상징 해설',
    uprightTitle: '정위치 심층 해석',
    reversedTitle: '역위치 심층 해석',
    domainTitle: '분야별 실전 해석',
    domainLove: '연애·관계',
    domainCareer: '직업·학업',
    domainFinance: '재물·금전',
    uprightShort: '정위치 해석',
    reversedShort: '역위치 해석',
    adviceTitle: '이 카드를 뽑았을 때의 조언',
    reflectionTitle: '나에게 던지는 성찰 질문',
    ctaReading: '지금 나만의 타로 점 보기 →',
    browseOthers: '다른 메이저 아르카나 보기 →',
    gridIntro: '원하는 카드를 눌러 상징 해설, 정위치·역위치 심층 의미와 연애·직업·재물운 가이드를 확인하세요',
    searchPlaceholder: '🔍 카드 이름, 키워드 검색 (예: 죽음, 직관, 사랑)...',
    allCards: '전체 22장',
    noResults: '조건에 맞는 타로 카드를 찾을 수 없습니다',
    resetFilters: '필터 초기화',
    seoHeading: '✦ 메이저 아르카나(Major Arcana)와 ‘바보의 여정’이란?',
    seoP1: '메이저 아르카나는 타로 카드의 핵심을 이루는 22장의 큰 카드로, 0번 바보에서 21번 세계까지 인간 영혼의 성장 서사(바보의 여정)를 담고 있습니다. 순수한 출발에서 시작해 창조와 직관, 선택과 시련, 변화와 각성을 거쳐 마침내 온전한 통합에 이르는 삶의 중요한 전환점을 상징합니다.',
    seoP2: '역위치는 결코 불운을 뜻하지 않습니다. 같은 에너지가 내면으로 향하거나 잠시 지연·과잉되었음을 알려주는 성찰의 신호입니다. 지금 고민 중인 질문에 맞춘 개인 리딩을 원하신다면 바로 타로 점을 시작해 보세요.',
    seoCta: 'Aetheris 무료 타로 점 시작하기 →',
    loading: '메이저 아르카나 백과를 불러오는 중...',
  },
};

const STANDALONE_LANG_OPTIONS: { code: EncyclopediaLocale; label: string }[] = [
  { code: 'zh-TW', label: '繁中' },
  { code: 'zh-CN', label: '简中' },
  { code: 'en', label: 'EN' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
];

const ELEMENT_FILTERS: { key: ElementFilter; icon: string }[] = [
  { key: 'all', icon: '✦' },
  { key: 'fire', icon: '🔥' },
  { key: 'water', icon: '💧' },
  { key: 'air', icon: '🌬️' },
  { key: 'earth', icon: '🌿' },
];

const ELEMENT_LABELS: Record<Exclude<ElementFilter, 'all'>, Record<EncyclopediaLocale, string>> = {
  fire: { 'zh-TW': '火元素', 'zh-CN': '火元素', en: 'Fire', ja: '火', ko: '불' },
  water: { 'zh-TW': '水元素', 'zh-CN': '水元素', en: 'Water', ja: '水', ko: '물' },
  air: { 'zh-TW': '風元素', 'zh-CN': '风元素', en: 'Air', ja: '風', ko: '공기' },
  earth: { 'zh-TW': '土元素', 'zh-CN': '土元素', en: 'Earth', ja: '地', ko: '흙' },
};

const TarotLibrary: React.FC<TarotLibraryProps> = ({
  onClose,
  onStartReading,
  getCardImageUrl,
  getLocalizedCardName,
  language = 'zh-TW',
  showLangToggle = false,
  initialCardId = null,
}) => {
  const [locale, setLocale] = useState<EncyclopediaLocale>(() => normalizeEncyclopediaLocale(language));
  const [contentMap, setContentMap] = useState<Record<number, LocalizedCardEncyclopedia> | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(initialCardId);
  const [searchQuery, setSearchQuery] = useState('');
  const [elementFilter, setElementFilter] = useState<ElementFilter>('all');
  const [previewReversed, setPreviewReversed] = useState(false);
  const [activeDomain, setActiveDomain] = useState<DomainTab>('love');

  useEffect(() => {
    setLocale(normalizeEncyclopediaLocale(language));
  }, [language]);

  // 按需載入當前語系的 22 張牌義百科
  useEffect(() => {
    let active = true;
    loadEncyclopediaContent(locale)
      .then((data) => {
        if (active) setContentMap(data);
      })
      .catch((err) => {
        console.error('[TarotLibrary] Failed to load encyclopedia for', locale, err);
      });
    return () => {
      active = false;
    };
  }, [locale]);

  useEffect(() => {
    if (selectedId !== null) {
      setPreviewReversed(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [selectedId]);

  const ui = UI_COPY[locale];

  const resolveCardTitle = (card: { id: number; name: string; nameZh: string }) => {
    const fallback = FALLBACK_CARD_NAMES[locale]?.[card.id] || card.name;
    if (getLocalizedCardName && !showLangToggle) {
      return getLocalizedCardName(card.id, fallback);
    }
    return fallback;
  };

  const resolveCardSubtitle = (card: { id: number; name: string; nameZh: string }) => {
    if (locale === 'ja') {
      return JA_READINGS[card.id] || card.name;
    }
    const title = resolveCardTitle(card);
    if (title.trim().toLowerCase() === card.name.trim().toLowerCase()) {
      return '';
    }
    return card.name;
  };

  const selectedCard = selectedId !== null ? MAJOR_ARCANA[selectedId] : null;
  const selectedMeta = selectedId !== null ? MAJOR_ARCANA_META[selectedId] || null : null;
  const selectedContent = selectedId !== null && contentMap ? contentMap[selectedId] || null : null;

  // SEO：同步更新網頁標題
  useEffect(() => {
    if (selectedCard) {
      const title = resolveCardTitle(selectedCard);
      document.title = `${title} ${ui.cardTitleSuffix}`;
    } else {
      document.title = ui.pageTitle;
    }
  }, [selectedCard, locale, ui]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MAJOR_ARCANA.filter((card) => {
      const meta = MAJOR_ARCANA_META[card.id];
      if (!meta) return false;

      if (elementFilter !== 'all' && meta.elementKey !== elementFilter) {
        return false;
      }

      if (!q) return true;

      const content = contentMap?.[card.id];
      const haystack = [
        String(card.id),
        meta.roman,
        resolveCardTitle(card),
        card.name,
        card.nameZh,
        JA_READINGS[card.id] || '',
        meta.archetype[locale],
        meta.astrology[locale],
        content?.subtitle || '',
        ...(content?.keywordsUpright || []),
        ...(content?.keywordsReversed || []),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [searchQuery, elementFilter, contentMap, locale]);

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
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:border-[#d4af37]/50 transition-all text-sm"
              >
                <span>←</span> {ui.backToOracle}
              </button>
            ) : (
              <a
                href="/"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:border-[#d4af37]/50 transition-all text-sm"
              >
                <span>←</span> {ui.backHome}
              </a>
            )}

            {showLangToggle && (
              <div className="flex items-center gap-1 p-1 rounded-full bg-black/60 border border-[#d4af37]/30">
                {STANDALONE_LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLocale(opt.code)}
                    className={`px-2.5 py-1 rounded-full text-xs transition-all ${
                      locale === opt.code
                        ? 'bg-[#d4af37] text-black font-bold'
                        : 'text-gray-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="text-center">
            <h1 className="font-cinzel text-3xl md:text-5xl font-black tracking-wider gold-text-shimmer mb-2">
              TAROT LIBRARY
            </h1>
            <p className="font-cinzel text-[#d4af37]/80 text-xs sm:text-sm tracking-[0.2em] uppercase">
              {ui.subtitle}
            </p>
          </div>
        </div>
      </header>

      {!contentMap ? (
        <div className="max-w-4xl mx-auto px-4 py-24 flex flex-col items-center justify-center gap-4">
          <div className="w-10 h-10 border-2 border-[#d4af37]/30 border-t-[#d4af37] rounded-full animate-spin" />
          <p className="text-sm text-[#d4af37]/70">{ui.loading}</p>
        </div>
      ) : selectedCard && selectedMeta && selectedContent ? (
        /* ==================== 單張牌深度解讀頁 ==================== */
        <main className="max-w-5xl mx-auto px-4 py-8 animate-fade-up">
          {/* 頂部導航：返回清單 + 上一張 / 下一張 */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-[#d4af37]/25 text-[#d4af37] hover:bg-[#d4af37]/10 text-sm transition-all"
            >
              <span>←</span> {ui.backToList}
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
                  alt={resolveCardTitle(selectedCard)}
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
                  {ui.uprightView}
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
                  {ui.reversedView}
                </button>
              </div>

              {/* 牌卡核心屬性表 */}
              <div className="w-full mt-6 p-5 rounded-2xl bg-gray-900/80 border border-[#d4af37]/20 space-y-3 text-sm">
                <div className="flex justify-between gap-2 pb-2 border-b border-gray-800">
                  <span className="text-gray-400">{ui.numeral}</span>
                  <span className="text-[#f3e5ab] font-cinzel font-bold">
                    {selectedMeta.roman} ({String(selectedCard.id).padStart(2, '0')})
                  </span>
                </div>
                <div className="flex justify-between gap-2 pb-2 border-b border-gray-800">
                  <span className="text-gray-400">{ui.element}</span>
                  <span className="text-white font-medium">
                    {selectedMeta.elementIcon} {selectedMeta.element[locale]}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pb-2 border-b border-gray-800">
                  <span className="text-gray-400">{ui.astrology}</span>
                  <span className="text-white font-medium">
                    ✦ {selectedMeta.astrology[locale]}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pb-2 border-b border-gray-800">
                  <span className="text-gray-400">{ui.archetype}</span>
                  <span className="text-amber-300 font-medium">
                    {selectedMeta.archetype[locale]}
                  </span>
                </div>
                <div className="pt-1">
                  <p className="text-gray-400 text-xs mb-1">{ui.yesNo}</p>
                  <p className="text-gray-200 text-xs leading-relaxed">
                    {selectedMeta.yesNo[locale]}
                  </p>
                </div>
              </div>
            </div>

            {/* 右欄：深度牌義內容 */}
            <div className="lg:col-span-8 space-y-6">
              {/* 標題區 */}
              <div className="border-b border-[#d4af37]/20 pb-5">
                <p className="font-cinzel text-[#d4af37]/60 text-xs tracking-[0.35em] uppercase mb-1.5">
                  Major Arcana · No.{String(selectedCard.id).padStart(2, '0')} · {selectedMeta.roman}
                </p>
                <h2 className="font-cinzel text-3xl sm:text-4xl font-black text-[#f3e5ab]">
                  {resolveCardTitle(selectedCard)}
                </h2>
                {resolveCardSubtitle(selectedCard) && (
                  <p className="font-cinzel text-[#d4af37]/65 text-sm tracking-[0.15em] mt-1">
                    {resolveCardSubtitle(selectedCard)}
                  </p>
                )}
                <p className="text-amber-200/85 font-lora italic text-base sm:text-lg mt-3">
                  「{selectedContent.subtitle}」
                </p>
              </div>

              {/* 1. 核心牌義與原型故事 */}
              <section className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-[#d4af37]/10 via-gray-900/80 to-gray-900/90 border border-[#d4af37]/25">
                <h3 className="font-cinzel text-[#f3e5ab] text-sm font-bold tracking-widest uppercase mb-3 flex items-center gap-2">
                  <span>📖</span>
                  <span>{ui.coreMeaning}</span>
                </h3>
                <p className="text-gray-200 leading-relaxed text-sm sm:text-base">
                  {selectedContent.overview}
                </p>
              </section>

              {/* 2. 牌面圖像象徵解析 */}
              <section className="p-5 sm:p-6 rounded-2xl bg-gray-900/75 border border-gray-800">
                <h3 className="font-cinzel text-[#d4af37] text-sm font-bold tracking-widest uppercase mb-3 flex items-center gap-2">
                  <span>🔍</span>
                  <span>{ui.symbolism}</span>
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
                    ✦ {ui.uprightTitle}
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
                    ↺ {ui.reversedTitle}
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

              {/* 4. 三大生活領域實務解析 */}
              <section className="p-5 sm:p-6 rounded-2xl bg-gray-900/85 border border-gray-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="font-cinzel text-[#f3e5ab] text-sm font-bold tracking-widest uppercase">
                    🧭 {ui.domainTitle}
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {([
                      { key: 'love', icon: '💕', label: ui.domainLove },
                      { key: 'career', icon: '💼', label: ui.domainCareer },
                      { key: 'finance', icon: '💰', label: ui.domainFinance },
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
                        {tab.icon} {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-black/45 border border-[#d4af37]/20">
                    <p className="text-[#d4af37] text-xs font-bold mb-1.5">
                      ✦ {ui.uprightShort}
                    </p>
                    <p className="text-gray-200 text-sm leading-relaxed">
                      {selectedContent[activeDomain].upright}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-black/45 border border-rose-900/40">
                    <p className="text-rose-300 text-xs font-bold mb-1.5">
                      ↺ {ui.reversedShort}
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
                    💡 {ui.adviceTitle}
                  </h3>
                  <p className="text-gray-200 text-sm leading-relaxed">
                    {selectedContent.advice}
                  </p>
                </section>

                <section className="p-5 rounded-2xl bg-purple-950/25 border border-purple-500/30">
                  <h3 className="font-cinzel text-purple-300 text-xs font-bold tracking-widest uppercase mb-2">
                    🪞 {ui.reflectionTitle}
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
                  className="px-8 py-3.5 rounded-full gold-button text-black font-cinzel font-black tracking-[0.15em] text-sm hover:scale-105 active:scale-95 transition-all shadow-xl"
                >
                  🔮 {ui.ctaReading}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="text-sm text-gray-400 hover:text-[#f3e5ab] transition-colors"
                >
                  {ui.browseOthers}
                </button>
              </div>
            </div>
          </div>
        </main>
      ) : (
        /* ==================== 22 張牌總覽網格 ==================== */
        <main className="max-w-6xl mx-auto px-4 py-8">
          <p className="text-center font-lora italic text-[#d4af37]/70 text-sm sm:text-base mb-6 px-4">
            {ui.gridIntro}
          </p>

          {/* 搜尋與元素篩選列 */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-8">
            <div className="relative w-full md:w-80">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={ui.searchPlaceholder}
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
                  {el.icon} {el.key === 'all' ? ui.allCards : ELEMENT_LABELS[el.key][locale]}
                </button>
              ))}
            </div>
          </div>

          {/* 卡片清單 */}
          {filteredCards.length === 0 ? (
            <div className="text-center py-16 rounded-2xl bg-gray-900/50 border border-gray-800">
              <p className="text-gray-400 mb-3">{ui.noResults}</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setElementFilter('all');
                }}
                className="px-4 py-2 rounded-full bg-[#d4af37]/20 text-[#f3e5ab] text-xs"
              >
                {ui.resetFilters}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {filteredCards.map((card) => {
                const meta = MAJOR_ARCANA_META[card.id];
                const content = contentMap[card.id];
                const title = resolveCardTitle(card);
                const sub = resolveCardSubtitle(card);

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
                        alt={title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25" />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 border border-[#d4af37]/40 text-[#f3e5ab] font-cinzel text-[10px] font-bold">
                        {meta.roman}
                      </span>
                      <span
                        className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/70 flex items-center justify-center text-xs"
                        title={meta.element[locale]}
                      >
                        {meta.elementIcon}
                      </span>
                    </div>

                    <div className="p-3 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="font-cinzel text-[#f3e5ab] font-bold text-sm truncate">
                          {title}
                        </p>
                        {sub && (
                          <p className="text-[#d4af37]/55 font-cinzel text-[10px] tracking-wider truncate">
                            {sub}
                          </p>
                        )}
                      </div>
                      {content && (
                        <p className="text-gray-400 text-[11px] line-clamp-2 mt-2 leading-snug">
                          {content.keywordsUpright.slice(0, 3).join(' · ')}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 塔羅知識與 SEO 深度介紹區 */}
          <section className="mt-14 p-6 sm:p-8 rounded-2xl bg-gray-900/60 border border-[#d4af37]/15 space-y-4">
            <h2 className="font-cinzel text-xl text-[#f3e5ab] font-bold">
              {ui.seoHeading}
            </h2>
            <p className="text-gray-300 text-sm sm:text-base leading-relaxed">
              {ui.seoP1}
            </p>
            <p className="text-gray-400 text-sm leading-relaxed">
              {ui.seoP2}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleGoReading}
                className="px-6 py-2.5 rounded-full bg-[#d4af37] hover:bg-amber-400 text-black font-bold text-sm transition-colors"
              >
                🔮 {ui.seoCta}
              </button>
            </div>
          </section>
        </main>
      )}
    </div>
  );
};

export default TarotLibrary;
