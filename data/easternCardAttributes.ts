/**
 * 22 張大阿爾卡納的東方易理屬性表與梅花易數「體用五行」推演引擎
 *
 * 設計目標：讓「東方智慧視角」真正立足於易經六十四卦、陰陽消長、五行生剋與梅花易數體用，
 * 而非單純將西方塔羅文案換皮改寫。
 */

export type FiveElement = '木' | '火' | '土' | '金' | '水';
export type YinYang = '陽' | '陰';

export interface EasternCardAttribute {
  cardId: number;
  cardName: string;
  /** 陰陽：陽 = 主動/顯化/向外；陰 = 靜守/內觀/向內 */
  yinYang: YinYang;
  /** 五行歸屬 */
  element: FiveElement;
  /** 易經六十四卦名 */
  hexagram: string;
  /** 上下卦象結構 */
  trigrams: string;
  /** 東方核心意象（一句話） */
  image: string;
  /** 正位・得時當位的易理精義 */
  uprightEssence: string;
  /** 逆位・失位過亢／反轉藏象的易理精義 */
  reversedEssence: string;
  /** 道家／易經核心心法 */
  taoistPrinciple: string;
}

export const EASTERN_CARD_ATTRIBUTES: EasternCardAttribute[] = [
  {
    cardId: 0, cardName: '愚者', yinYang: '陽', element: '木',
    hexagram: '水雷屯卦', trigrams: '上坎下震・雲雷屯',
    image: '破土新芽，草昧初開',
    uprightEssence: '「剛柔始交而難生」，萬物萌動之初，利於立志啟程、先築根基而勿求速成。',
    reversedEssence: '屯而失序——心浮氣躁或畏難裹足，尚未辨明方向就想動身，宜先「經綸」理清頭緒。',
    taoistPrinciple: '始生不居・先立根基',
  },
  {
    cardId: 1, cardName: '魔術師', yinYang: '陽', element: '火',
    hexagram: '乾為天卦', trigrams: '上乾下乾・天行健',
    image: '執掌四象，自強不息',
    uprightEssence: '「元亨利貞」，陽氣剛健、資源俱足，正是化念為行、主動創局的黃金時機。',
    reversedEssence: '「亢龍有悔」或才華散逸——心念分散、過猶不及，需收束鋒芒，專注一事。',
    taoistPrinciple: '大巧若拙・收放自如',
  },
  {
    cardId: 2, cardName: '女教皇', yinYang: '陰', element: '水',
    hexagram: '坎為水卦', trigrams: '上坎下坎・習坎重險',
    image: '深潭映月，靜水流深',
    uprightEssence: '「水流而不盈，行險而不失其信」，表面靜止而內在清明，宜靠直覺與沉潛看穿表象。',
    reversedEssence: '水波起霧、心神未定——思慮過多或刻意遮掩實情，先讓情緒沉澱再做判斷。',
    taoistPrinciple: '致虛極・守靜篤',
  },
  {
    cardId: 3, cardName: '皇后', yinYang: '陰', element: '土',
    hexagram: '坤為地卦', trigrams: '上坤下坤・厚德載物',
    image: '沃土滋長，含弘光大',
    uprightEssence: '「至哉坤元，萬物資生」，不爭而能承載一切，透過滋養、包容與耐心讓成果自然豐收。',
    reversedEssence: '土厚壅塞或過度付出——忽略自身滋養、掌控欲轉強，先回到自身休養生息。',
    taoistPrinciple: '生而不有・厚德載物',
  },
  {
    cardId: 4, cardName: '皇帝', yinYang: '陽', element: '金',
    hexagram: '風火家人／乾剛立制', trigrams: '金剛斷決・立綱陳紀',
    image: '剛健中正，立規建制',
    uprightEssence: '秩序、邊界與承擔是破局關鍵；明定規矩、果決擔責，局面自然穩固可控。',
    reversedEssence: '剛愎過硬或失於約束——執念於掌控反使氣機僵硬，需懂得以柔濟剛、授權留白。',
    taoistPrinciple: '治大國若烹小鮮',
  },
  {
    cardId: 5, cardName: '教皇', yinYang: '陽', element: '土',
    hexagram: '艮為山卦', trigrams: '上艮下艮・兼山艮',
    image: '重山鎮定，止其所止',
    uprightEssence: '「時止則止，時行則行」，循正道、借鑑前人經驗與師友指引，穩紮穩打最得天時。',
    reversedEssence: '墨守成規或外求過度——舊框框已不合當下時位，該放下教條，傾聽真實內心。',
    taoistPrinciple: '知止不殆・道法自然',
  },
  {
    cardId: 6, cardName: '戀人', yinYang: '陰', element: '木',
    hexagram: '澤山咸卦', trigrams: '上兌下艮・山澤通氣',
    image: '山澤通氣，感而遂通',
    uprightEssence: '「咸，感也」，心意相通、陰陽和合；真正的選擇不在權衡利弊，而在是否與本心共振。',
    reversedEssence: '氣機未通、心口不一——在兩端之間猶豫拉扯，先誠實面對內在真實渴望，別勉強迎合。',
    taoistPrinciple: '同聲相應・和而不同',
  },
  {
    cardId: 7, cardName: '戰車', yinYang: '陽', element: '火',
    hexagram: '火天大有卦', trigrams: '上離下乾・火在天上',
    image: '烈火乘風，御勢而行',
    uprightEssence: '「剛健文明，應乎天而時行」，目標明確、動能強盛，駕馭矛盾力量一致向前便能克捷。',
    reversedEssence: '車急馬散、方向失衡——盲目硬衝只會耗損元氣，先勒馬調向，辨清主次再發力。',
    taoistPrinciple: '善行無轍跡・馭勢不躁',
  },
  {
    cardId: 8, cardName: '力量', yinYang: '陰', element: '土',
    hexagram: '地山謙卦', trigrams: '上坤下艮・地中有山',
    image: '內剛外柔，以靜馭猛',
    uprightEssence: '「謙亨，君子有終」，真正的強大是不動聲色的定力；以柔克剛、溫和堅持，反能降伏難關。',
    reversedEssence: '內氣耗弱或強撐硬忍——不必靠壓抑自己來證明堅強，先接納疲憊、養足底氣。',
    taoistPrinciple: '天下之至柔・馳騁天下之至堅',
  },
  {
    cardId: 9, cardName: '隱士', yinYang: '陰', element: '水',
    hexagram: '山水蒙卦', trigrams: '上艮下坎・山下出泉',
    image: '孤燈照夜，返照內明',
    uprightEssence: '「果行育德」，暫離喧囂向內求索；答案不在外界眾說紛紜之中，而在獨處沉澱後的澄明。',
    reversedEssence: '閉門自困、過於孤絕——過度退縮會讓思緒鑽牛角尖，適度打開一扇窗，讓活水流入。',
    taoistPrinciple: '自知者明・返璞歸真',
  },
  {
    cardId: 10, cardName: '命運之輪', yinYang: '陽', element: '木',
    hexagram: '地雷復卦', trigrams: '上坤下震・雷在地中',
    image: '一陽來復，天道循環',
    uprightEssence: '「反復其道，七日來復」，氣運正逢轉折點，舊循環退場、新機緣浮現，順勢接住變化即吉。',
    reversedEssence: '逆勢拉扯、執著舊局——想把已過時的狀態強留只會添累，先放手讓循環自然翻頁。',
    taoistPrinciple: '物極必反・順時應變',
  },
  {
    cardId: 11, cardName: '正義', yinYang: '陽', element: '金',
    hexagram: '風澤中孚卦', trigrams: '上巽下兌・澤上有風',
    image: '持衡立斷，因果不爽',
    uprightEssence: '「中孚，豚魚吉」，誠信與公允是最高護城河；攤開事實、不偏不倚做決斷，必得長遠安穩。',
    reversedEssence: '天平失準、心存偏執——若刻意迴避責任或被情緒遮眼，問題只會延後反噬，宜回歸客觀。',
    taoistPrinciple: '天網恢恢・中正無偏',
  },
  {
    cardId: 12, cardName: '倒吊人', yinYang: '陰', element: '水',
    hexagram: '水山蹇卦', trigrams: '上坎下艮・山上有水',
    image: '見險能止，反觀自照',
    uprightEssence: '「見險而能止，知矣哉」，此刻停滯不是失敗，而是老天逼你換個角度看局；以退為進方見新路。',
    reversedEssence: '無謂空耗、拖延不決——若只是在舊困境裡原地打轉卻不願調整看法，該主動鬆開無用的執著。',
    taoistPrinciple: '反者道之動・以退為進',
  },
  {
    cardId: 13, cardName: '死亡', yinYang: '陽', element: '金',
    hexagram: '澤火革卦', trigrams: '上兌下離・澤中有火',
    image: '革故鼎新，蛻殼重生',
    uprightEssence: '「天地革而四時成」，舊葉不落、新芽不生；乾脆俐落地告別已耗盡氣數的階段，新生就在門後。',
    reversedEssence: '當斷不斷、滯留殘局——害怕改變而死守空殼，只會拉長陣痛，順著收尾的勢頭輕輕放手。',
    taoistPrinciple: '窮則變・變則通',
  },
  {
    cardId: 14, cardName: '節制', yinYang: '陰', element: '水',
    hexagram: '水火既濟卦', trigrams: '上坎下離・水在火上',
    image: '水火既濟，調和致中',
    uprightEssence: '「剛柔正而位當」，對立的兩種力量正找到最美平衡點；不急不徐、細水長流，自然水到渠成。',
    reversedEssence: '水火失調、操之過急——一邊太燥、一邊太冷，先調回日常節奏，避免極端決定。',
    taoistPrinciple: '致中和・無為而無不為',
  },
  {
    cardId: 15, cardName: '惡魔', yinYang: '陰', element: '土',
    hexagram: '澤水困卦', trigrams: '上兌下坎・澤無水',
    image: '執念為鎖，困中求覺',
    uprightEssence: '「困而不失其所亨」，真正綁住你的往往不是外境，而是恐懼、慾望或慣性依賴；看見鎖鏈就已開始鬆動。',
    reversedEssence: '破繭出困、覺醒鬆綁——你已隱約看穿舊執念的代價，趁此契機切斷消耗型關係或習慣。',
    taoistPrinciple: '少私寡欲・見素抱樸',
  },
  {
    cardId: 16, cardName: '高塔', yinYang: '陽', element: '火',
    hexagram: '火雷噬嗑卦', trigrams: '上離下震・雷電噬嗑',
    image: '雷霆破障，破而後立',
    uprightEssence: '「雷電合而章」，突如其來的震盪其實是在劈開早已失真的舊結構；不必害怕崩塌，真相現前才能重建穩固之基。',
    reversedEssence: '餘震未平或強壓警訊——暗流已在底下湧動，與其硬撐粉飾太平，不如主動小幅拆解重整。',
    taoistPrinciple: '破執見真・不破不立',
  },
  {
    cardId: 17, cardName: '星星', yinYang: '陰', element: '水',
    hexagram: '風水渙卦', trigrams: '上巽下坎・風行水上',
    image: '風散陰霾，清泉滌心',
    uprightEssence: '「剛來而不窮」，風行水上、鬱結漸散；經過低谷後的清朗之氣正緩緩回升，保持純粹信念前行即可。',
    reversedEssence: '心光暫暗、信心微弱——不是希望消失，而是你太久沒讓心喘口氣，先補回內在寧靜。',
    taoistPrinciple: '上善若水・明心見性',
  },
  {
    cardId: 18, cardName: '月亮', yinYang: '陰', element: '水',
    hexagram: '地火明夷卦', trigrams: '上坤下離・明入地中',
    image: '晦而藏明，霧中辨真',
    uprightEssence: '「內文明而外柔順」，外境霧重、資訊未明，此刻切忌憑臆測貿然下注，宜藏鋒斂芒、靜待天亮。',
    reversedEssence: '迷霧漸散、真相浮面——原本令你不安的模糊地帶正逐漸清晰，直面疑問反能安心。',
    taoistPrinciple: '和其光・同其塵',
  },
  {
    cardId: 19, cardName: '太陽', yinYang: '陽', element: '火',
    hexagram: '火地晉卦', trigrams: '上離下坤・明出地上',
    image: '旭日東昇，明德昭彰',
    uprightEssence: '「順而麗乎大明」，陽氣開朗、陰霾盡掃，坦率展現真實實力與善意，易獲貴人賞識與明確進展。',
    reversedEssence: '日午微雲、過度在意目光——成果其實仍在，只是因急於被認可或自我懷疑而遮住光彩，放鬆即明。',
    taoistPrinciple: '光而不耀・赤子之心',
  },
  {
    cardId: 20, cardName: '審判', yinYang: '陽', element: '金',
    hexagram: '澤天夬卦', trigrams: '上兌下乾・澤上於天',
    image: '晨鐘暮鼓，決斷覺醒',
    uprightEssence: '「夬，決也」，過去累積的因果來到清算與躍升的臨界點；聽從內在召喚果斷翻篇，格局將截然不同。',
    reversedEssence: '猶豫自責、錯失時機——把目光一直鎖在過去的遺憾裡無法邁步，原諒舊我才能迎向新局。',
    taoistPrinciple: '當斷則斷・日日新',
  },
  {
    cardId: 21, cardName: '世界', yinYang: '陰', element: '土',
    hexagram: '地天泰卦', trigrams: '上坤下乾・天地交泰',
    image: '天地交泰，圓融歸一',
    uprightEssence: '「小往大來，吉亨」，內外氣機圓融通暢，一個重要階段正步向收成與圓滿，也預示更高維度的新起點。',
    reversedEssence: '功虧一簣、臨門收尾——大局已成九分，只差最後一塊拼圖與耐性，別在終點前匆忙鬆手。',
    taoistPrinciple: '大成若缺・圓融自在',
  },
];

/** 依 cardId 查東方屬性 */
export function getEasternAttribute(cardId: number): EasternCardAttribute | undefined {
  return EASTERN_CARD_ATTRIBUTES.find(a => a.cardId === cardId);
}

/**
 * 五行相生：木→火→土→金→水→木
 */
export const ELEMENT_GENERATES: Record<FiveElement, FiveElement> = {
  木: '火', 火: '土', 土: '金', 金: '水', 水: '木',
};

/**
 * 五行相剋：木剋土、土剋水、水剋火、火剋金、金剋木
 */
export const ELEMENT_CONTROLS: Record<FiveElement, FiveElement> = {
  木: '土', 土: '水', 水: '火', 火: '金', 金: '木',
};

/**
 * 通關五行：當 A 剋 B 時，能化解衝突的橋樑五行（A 生 C，C 生 B）
 */
export const MEDIATING_ELEMENT: Record<string, { element: FiveElement; desc: string }> = {
  '金剋木': { element: '水', desc: '金生水、水生木——以「水」之柔順與溝通化解剛硬衝突' },
  '木剋土': { element: '火', desc: '木生火、火生土——以「火」之熱情與明朗化解拉扯停滯' },
  '土剋水': { element: '金', desc: '土生金、金生水——以「金」之原則與清晰界線疏通阻礙' },
  '水剋火': { element: '木', desc: '水生木、木生火——以「木」之成長與彈性調和冷熱對立' },
  '火剋金': { element: '土', desc: '火生土、土生金——以「土」之沉穩與耐心緩衝急躁壓力' },
};

export type TiYongRelation = '用生體' | '比和' | '體剋用' | '體生用' | '用剋體';

export interface EasternSpreadAnalysis {
  cards: Array<{
    position: string;
    cardName: string;
    isReversed: boolean;
    attr: EasternCardAttribute;
    effectiveYinYang: YinYang;
  }>;
  yangCount: number;
  yinCount: number;
  yinYangTrend: string;
  elementCounts: Partial<Record<FiveElement, number>>;
  generatePairs: string[];
  controlPairs: string[];
  tiElement: FiveElement;
  yongElement: FiveElement;
  tiYongRelation: TiYongRelation;
  tiYongMeaning: string;
  mediator?: { pair: string; element: FiveElement; desc: string };
}

/**
 * 梅花易數「體用五行」＋「陰陽消長」整局分析
 * - 體（主體／現狀）：取核心牌（單張取第0張，多張取中間/現狀牌或首牌）
 * - 用（外境／結果）：取末牌（未來／結果）
 */
export function analyzeEasternSpread(
  cards: Array<{ cardId: number; cardName: string; isReversed: boolean; position: string }>
): EasternSpreadAnalysis | null {
  const enriched = cards
    .map(c => {
      const attr = getEasternAttribute(c.cardId);
      if (!attr) return null;
      const effectiveYinYang: YinYang = c.isReversed
        ? (attr.yinYang === '陽' ? '陰' : '陽')
        : attr.yinYang;
      return { ...c, attr, effectiveYinYang };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (enriched.length === 0) return null;

  const yangCount = enriched.filter(c => c.effectiveYinYang === '陽').length;
  const yinCount = enriched.length - yangCount;

  // 陰陽轉勢判斷（看首尾變化與整體比例）
  const firstYY = enriched[0].effectiveYinYang;
  const lastYY = enriched[enriched.length - 1].effectiveYinYang;
  let yinYangTrend: string;
  if (enriched.length >= 2 && firstYY === '陰' && lastYY === '陽') {
    yinYangTrend = '由陰轉陽（剝極而復）：局勢正從沉潛蓄勢步入顯化破局。';
  } else if (enriched.length >= 2 && firstYY === '陽' && lastYY === '陰') {
    yinYangTrend = '由陽轉陰（動極返靜）：前期動能強，後續宜收斂沉澱、守成養氣。';
  } else if (yangCount === enriched.length) {
    yinYangTrend = '純陽剛健（防亢龍有悔）：推進力極強，但須留三分餘地，以柔濟剛。';
  } else if (yinCount === enriched.length) {
    yinYangTrend = '純陰靜守（靜極待動）：內在洞察深厚，莫陷猶豫，挑一件小事以動破靜。';
  } else if (yangCount > yinCount) {
    yinYangTrend = '陽盛陰輔：主導權在外在行動，行動之餘保持覺察即可成事。';
  } else if (yinCount > yangCount) {
    yinYangTrend = '陰盛陽藏：重在內修、佈局與看準時位，順勢而發比硬碰更有效。';
  } else {
    yinYangTrend = '陰陽相濟（致中和）：動靜平衡，依循本心節奏穩步推進即可。';
  }

  // 五行統計（完整比對所有兩兩組合，修正原本 sort() 漏判相生的 Bug）
  const elementCounts: Partial<Record<FiveElement, number>> = {};
  for (const c of enriched) {
    elementCounts[c.attr.element] = (elementCounts[c.attr.element] || 0) + 1;
  }
  const uniqueElements = Object.keys(elementCounts) as FiveElement[];

  const generatePairs: string[] = [];
  const controlPairs: string[] = [];
  for (let i = 0; i < uniqueElements.length; i++) {
    for (let j = 0; j < uniqueElements.length; j++) {
      if (i === j) continue;
      const a = uniqueElements[i];
      const b = uniqueElements[j];
      if (ELEMENT_GENERATES[a] === b) {
        generatePairs.push(`${a}生${b}`);
      }
      if (ELEMENT_CONTROLS[a] === b) {
        controlPairs.push(`${a}剋${b}`);
      }
    }
  }

  // 體用推演：多牌時以中位（現狀/自己）為體、末位（未來/結果）為用
  const tiCard = enriched.length >= 3 ? enriched[Math.floor((enriched.length - 1) / 2)] : enriched[0];
  const yongCard = enriched[enriched.length - 1];
  const tiElement = tiCard.attr.element;
  const yongElement = yongCard.attr.element;

  let tiYongRelation: TiYongRelation;
  let tiYongMeaning: string;
  if (tiElement === yongElement) {
    tiYongRelation = '比和';
    tiYongMeaning = `體用同屬「${tiElement}」（比和之象）：內外同氣相求，阻力較小，順著原本步調推進最為穩妥。`;
  } else if (ELEMENT_GENERATES[yongElement] === tiElement) {
    tiYongRelation = '用生體';
    tiYongMeaning = `外勢「${yongElement}」生主體「${tiElement}」（用生體・得助之象）：大環境與外緣對你有利，善用貴人與資源可事半功倍。`;
  } else if (ELEMENT_CONTROLS[tiElement] === yongElement) {
    tiYongRelation = '體剋用';
    tiYongMeaning = `主體「${tiElement}」剋外勢「${yongElement}」（體剋用・可成之象）：事情成敗握在你手中，雖需花費心力主動推進，但只要聚焦即可克成。`;
  } else if (ELEMENT_GENERATES[tiElement] === yongElement) {
    tiYongRelation = '體生用';
    tiYongMeaning = `主體「${tiElement}」生外勢「${yongElement}」（體生用・耗洩之象）：你投入的心力或資源比回報快，需設好界線、避免過度消耗，先保元氣。`;
  } else {
    tiYongRelation = '用剋體';
    tiYongMeaning = `外勢「${yongElement}」剋主體「${tiElement}」（用剋體・受制之象）：外在壓力或條件限制較強，切忌正面硬撞，應借「通關五行」以柔化剛、迂迴破局。`;
  }

  // 若有相剋（優先看用剋體），找出通關五行
  let mediator: EasternSpreadAnalysis['mediator'];
  const priorityClash = tiYongRelation === '用剋體'
    ? `${yongElement}剋${tiElement}`
    : controlPairs[0];
  if (priorityClash && MEDIATING_ELEMENT[priorityClash]) {
    mediator = {
      pair: priorityClash,
      ...MEDIATING_ELEMENT[priorityClash],
    };
  }

  return {
    cards: enriched,
    yangCount,
    yinCount,
    yinYangTrend,
    elementCounts,
    generatePairs,
    controlPairs,
    tiElement,
    yongElement,
    tiYongRelation,
    tiYongMeaning,
    mediator,
  };
}
