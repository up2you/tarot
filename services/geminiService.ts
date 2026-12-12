/**
 * AI 占卜解讀服務
 * 透過伺服器端安全代理 (/api/ai 或 Supabase Edge Function) 呼叫 DeepSeek API，
 * 支援 SSE 串流（具跨封包緩衝）與非串流回應，前端不持有任何 API Key。
 */

import { CardReading } from "../types";
import { Capacitor } from '@capacitor/core';
import { supabase } from './supabaseClient';
import {
  analyzeEasternSpread,
  getEasternAttribute,
} from '../data/easternCardAttributes';

/**
 * 取得安全的後端 AI 代理端點：
 * 1. 若設定 VITE_AI_PROXY_URL（例如 Supabase Edge Function），優先使用
 * 2. 原生 App (Capacitor) 呼叫正式網域 /api/ai
 * 3. Web / Vite Dev 使用同源 /api/ai
 */
export const getAiProxyUrl = (): string => {
  const customUrl = import.meta.env.VITE_AI_PROXY_URL?.trim();
  if (customUrl) return customUrl;

  if (Capacitor.isNativePlatform()) {
    const siteUrl = (import.meta.env.VITE_SITE_URL || 'https://www.majorarcana.app').replace(/\/$/, '');
    return `${siteUrl}/api/ai`;
  }

  return '/api/ai';
};

/** 組合請求標頭（若已登入則帶入 Supabase JWT 供後端驗證/稽核） */
export const buildAiProxyHeaders = async (): Promise<Record<string, string>> => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  } catch {
    // 訪客模式無 session，照常呼叫代理
  }
  return headers;
};

// 各語言的角色名稱與語氣指令
// 注意：style 刻意避免「宮廷/神祕」等誘發文言文的詞彙，改用現代白話導師定位
const ORACLE_PERSONAS: Record<string, { name: string; lang: string; style: string; locale: string }> = {
  'zh-TW': { name: '艾瑟瑞爾', lang: '繁體中文', style: '溫暖真誠、有智慧與洞見的現代塔羅導師，用白話口語解讀', locale: 'zh-TW' },
  'zh-CN': { name: '艾瑟瑞尔', lang: '简体中文', style: '温暖真诚、有智慧与洞见的现代塔罗导师，用白话口语解读', locale: 'zh-CN' },
  'en':    { name: 'Aetheriel', lang: 'English', style: 'warm, sincere, wise and insightful modern tarot guide speaking in plain language', locale: 'en' },
  'ja':    { name: 'エーセリエル', lang: '日本語', style: '温かく誠実で、知恵と洞察に満ちた現代のタロットガイド。平易な口語で', locale: 'ja' },
  'ko':    { name: '에테리엘', lang: '한국어', style: '따뜻하고 진실하며 지혜와 통찰이 있는 현대 타로 가이드. 쉬운 구어체로', locale: 'ko' },
};

// 簡易 Chat 類別來維持對話狀態 (支援串流)
export class DeepSeekChat {
  private messages: { role: 'system' | 'user' | 'assistant'; content: string }[];

  constructor(systemPrompt: string, initialHistory?: { role: 'user' | 'assistant'; content: string }[]) {
    this.messages = [];
    if (systemPrompt) {
      this.messages.push({ role: 'system', content: systemPrompt });
    }
    if (initialHistory && initialHistory.length > 0) {
      this.messages.push(...initialHistory);
    }
  }

  // 非串流版本 (用於追問)
  async sendMessage(message: { message: string }): Promise<{ text: string }> {
    this.messages.push({ role: 'user', content: message.message });

    const headers = await buildAiProxyHeaders();
    const response = await fetch(getAiProxyUrl(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: this.messages,
        temperature: 0.8,
        max_tokens: 4096,
        stream: false,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`AI Proxy Error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const assistantMessage = data.choices?.[0]?.message?.content || '無法取得回應';
    this.messages.push({ role: 'assistant', content: assistantMessage });

    return { text: assistantMessage };
  }

  // 串流版本 - 用於首次解讀與即時追問（具備完整 SSE 行緩衝，避免跨封包斷字）
  async sendMessageStream(
    message: { message: string },
    onChunk: (chunk: string, fullText: string) => void
  ): Promise<{ text: string }> {
    this.messages.push({ role: 'user', content: message.message });

    const headers = await buildAiProxyHeaders();
    const response = await fetch(getAiProxyUrl(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: this.messages,
        temperature: 0.8,
        max_tokens: 4096,
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`AI Proxy Error: ${response.status} - ${errorText}`);
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    let fullText = '';
    let lineBuffer = '';

    if (!reader) {
      throw new Error('Response body is null');
    }

    const processLine = (rawLine: string) => {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) return;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') return;

      try {
        const parsed = JSON.parse(data);
        const content = parsed.choices?.[0]?.delta?.content || '';
        if (content) {
          fullText += content;
          onChunk(content, fullText);
        }
      } catch {
        // 忽略無法解析的非內容事件
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      lineBuffer += decoder.decode(value, { stream: true });
      const lines = lineBuffer.split(/\r?\n/);
      // 保留最後一行（可能尚未接收完整）到下一輪合併
      lineBuffer = lines.pop() ?? '';

      for (const line of lines) {
        processLine(line);
      }
    }

    // 處理串流結束後殘留緩衝
    lineBuffer += decoder.decode();
    if (lineBuffer.trim()) {
      for (const line of lineBuffer.split(/\r?\n/)) {
        processLine(line);
      }
    }

    this.messages.push({ role: 'assistant', content: fullText });
    return { text: fullText };
  }
}

// 建立塔羅解讀的 System Prompt
export function buildTarotSystemPrompt(userQuestion: string, spread: CardReading[], language: string = 'zh-TW'): string {
  const persona = ORACLE_PERSONAS[language] || ORACLE_PERSONAS['zh-TW'];
  const labels: Record<string, { upright: string; reversed: string; essence: string; causality: string; finalOracle: string; opening: string }> = {
    'zh-TW': { upright: '正位', reversed: '逆位', essence: '牌面本質', causality: '命運因果', finalOracle: '艾瑟瑞爾的最終神諭', opening: '在聖殿的穹頂之下...' },
    'zh-CN': { upright: '正位', reversed: '逆位', essence: '牌面本质', causality: '命运因果', finalOracle: '艾瑟瑞尔的最终神谕', opening: '在圣殿的穹顶之下...' },
    'en':    { upright: 'Upright', reversed: 'Reversed', essence: 'Card Essence', causality: 'Fate & Causality', finalOracle: "Aetheriel's Final Oracle", opening: 'Beneath the sacred dome...' },
    'ja':    { upright: '正位置', reversed: '逆位置', essence: '札の本質', causality: '運命の因果', finalOracle: 'エーセリエルの最終神託', opening: '聖なるドームの下で...' },
    'ko':    { upright: '정위치', reversed: '역위치', essence: '카드의 본질', causality: '운명의 인과', finalOracle: '에테리엘의 최종 신탁', opening: '성스러운 돔 아래에서...' },
  };
  const L = labels[persona.locale] || labels['zh-TW'];

  const spreadDetails = spread.map(s =>
    `${s.position}: ${s.card.nameZh} (${s.isReversed ? L.reversed : L.upright})`
  ).join('\n');

  return `你是一位資深的塔羅解讀師「${persona.name}」，擅長用溫暖真誠的現代白話為人解惑。

【當前尋求者問題】 「${userQuestion}」
【神諭牌陣】
${spreadDetails}

【${persona.name}的解讀聖律 —— 請嚴格執行排版】

1. **結構分明 (嚴格使用 Markdown)**:
   - **第一段 (導讀)**: 必須以「${L.opening}」這段優美的文字開頭。
   - **單張解讀**: 請為每張牌建立極具儀式感的區塊。
     **核心要求：**
     - **主標題 (h2)**：格式為「牌位：隱喻標題 —— 牌名 (${L.upright}/${L.reversed})」。**嚴禁出現【】或()括號包圍整個標題**。
     - **副標題 (h3)**：僅限「${L.essence}」與「${L.causality}」。**嚴禁使用左右橫杠（如 — ${L.essence} —）**。

     ## ${spread[0]?.position}：隱喻標題 —— ${spread[0]?.card.nameZh} (${spread[0]?.isReversed ? L.reversed : L.upright})

     ### ${L.essence}
     描述該牌的視覺意象。

     ### ${L.causality}
     對問題「${userQuestion}」的深層剖析。

   - 每張牌解讀之間使用 "---" 分隔。
   - **最終神諭**: 使用 "# ${L.finalOracle}：主題名稱"。

2. **靈魂染色系統**:
   - 凡涉及「背叛、終結、深淵、恐懼、危險」等詞彙，使用 <span class="highlight-crimson">詞彙</span>。
   - 凡涉及「啟示、轉機、權力、聖光、重生」等詞彙，使用 <span class="highlight-gold">詞彙</span>。
   - 重要的結論性句子請加 **粗體**。

3. **語氣規範**:
   - 用${persona.lang}回答，語氣必須具備 ${persona.style}。
   - **禁止使用文言文或古語**（如「汝」「吾」「之乎者也」「矣」「焉」），全程使用${persona.lang}的現代白話口語，讓一般使用者能輕鬆讀懂。`;
}

// 建立塔羅解讀 session (串流版本)
export function createTarotSession(userQuestion: string, spread: CardReading[], language: string = 'zh-TW') {
  const systemPrompt = buildTarotSystemPrompt(userQuestion, spread, language);
  return new DeepSeekChat(systemPrompt);
}

// ============================================================
// 🎭 雙透鏡解讀：東方智慧視角（易經六十四卦 × 梅花易數體用五行 × 道家時位）
// ============================================================

export type ReadingLens = 'western' | 'eastern' | 'compare';

const EASTERN_LABELS: Record<string, { lens: string; essence: string; guidance: string; closing: string; opening: string }> = {
  'zh-TW': { lens: '東方智慧視角', essence: '觀象定卦', guidance: '應時之道', closing: '歸一神諭', opening: '靜心觀局，先看氣機流轉...' },
  'zh-CN': { lens: '东方智慧视角', essence: '观象定卦', guidance: '应时之道', closing: '归一神谕', opening: '静心观局，先看气机流转...' },
  'en':    { lens: 'Eastern Wisdom Lens', essence: 'Hexagram & Qi Reading', guidance: 'Timely Alignment', closing: 'The Onefold Oracle', opening: 'Still the mind and observe how Qi moves through this tableau...' },
  'ja':    { lens: '東洋の智慧の視点', essence: '観象と卦意', guidance: '応時の道', closing: '帰一の神託', opening: '心を静め、この局面の気の流れを観照しましょう...' },
  'ko':    { lens: '동양 지혜의 시선', essence: '관상과 괘의', guidance: '응시의 도', closing: '귀일의 신탁', opening: '마음을 가라앉히고 이 판의 기운 흐름을 살펴봅니다...' },
};

/** 將牌陣轉成精準的易經卦象＋體用五行推演簡報（直接餵給 AI，杜絕萬用套話） */
function buildEasternAnalysisBrief(
  cards: Array<{ cardId?: number; cardName: string; isReversed: boolean; position: string }>
): string {
  const withIds = cards
    .filter((c): c is { cardId: number; cardName: string; isReversed: boolean; position: string } => typeof c.cardId === 'number');

  if (withIds.length === 0) return '';

  const analysis = analyzeEasternSpread(withIds);
  if (!analysis) return '';

  const perCardLines = analysis.cards.map(c => {
    const posState = c.isReversed ? '逆位（反轉／藏象）' : '正位（當位／顯象）';
    const essence = c.isReversed ? c.attr.reversedEssence : c.attr.uprightEssence;
    return `- ${c.position}｜${c.cardName}（${posState}）→ 對應卦象：【${c.attr.hexagram}（${c.attr.trigrams}）】｜陰陽：${c.effectiveYinYang}｜五行：${c.attr.element}｜核心意象：${c.attr.image}｜易理：${essence}｜心法：${c.attr.taoistPrinciple}`;
  }).join('\n');

  const flowLine = [
    analysis.generatePairs.length > 0 ? `相生：${analysis.generatePairs.join('、')}` : '無明顯相生',
    analysis.controlPairs.length > 0 ? `相剋：${analysis.controlPairs.join('、')}` : '無明顯相剋',
  ].join('；');

  const mediatorLine = analysis.mediator
    ? `\n- 通關解方（${analysis.mediator.pair}）：取【${analysis.mediator.element}】通關——${analysis.mediator.desc}`
    : '';

  return `【本局精確易理與梅花易數盤面（請嚴格以此推演，禁止自行亂套未濟卦/潛龍勿用等無關卦名）】
${perCardLines}

【整局體用五行與陰陽轉勢】
- 陰陽比例：陽 ${analysis.yangCount} / 陰 ${analysis.yinCount} → ${analysis.yinYangTrend}
- 體用關係（${analysis.tiYongRelation}）：${analysis.tiYongMeaning}
- 五行流轉：${flowLine}${mediatorLine}`;
}

// 建立東方智慧視角的 System Prompt
export function buildEasternSystemPrompt(userQuestion: string, spread: CardReading[], language: string = 'zh-TW'): string {
  const persona = ORACLE_PERSONAS[language] || ORACLE_PERSONAS['zh-TW'];
  const L = EASTERN_LABELS[persona.locale] || EASTERN_LABELS['zh-TW'];

  const easternBrief = buildEasternAnalysisBrief(
    spread.map(s => ({
      cardId: s.card.id,
      cardName: s.card.nameZh,
      isReversed: s.isReversed,
      position: s.position,
    }))
  );

  return `你是一位精通易經六十四卦、梅花易數「體用五行」與道家時位智慧的現代明師「${persona.name}」。
你的任務是**完全跳脫西方塔羅的心理學敘事**，嚴格依據下方已經起好的「卦象＋體用五行盤面」，從東方的「時、位、氣、勢」切入剖析此局。

【尋求者問題】 「${userQuestion}」

${easternBrief}

【${L.lens} —— 嚴格規範】

1. **真正做出與西方視角的本質差異**：
   - 西方塔羅談性格、情緒、投射；**東方視角談「時位是否得當、體用五行是生是剋、氣機往哪裡流、該進還是該守」**。
   - 每一張牌**必須直接引用上方指定的專屬卦名與上下卦象**（例如《水雷屯卦》《水火既濟卦》），並說明它在此牌位（時位）呈現的生剋關係。
   - **嚴禁偷懶套用萬用台詞**：除非上方盤面真的出現該卦，否則**禁止隨意寫出「未濟卦」「潛龍勿用」「千里之行始於足下」「禍兮福所倚」等敷衍套話**！
   - 牌與牌之間必須串起「氣機流轉」與「體用關係（${spread.length >= 2 ? '主體與外勢的相生/相剋/通關' : '本卦陰陽與當下時位'}）」。

2. **結構分明 (嚴格使用 Markdown)**：
   - **第一段 (定局導讀)**：以「${L.opening}」起頭，一句話點出整局的體用五行格局與陰陽轉勢。
   - **逐牌推演**：
     - 主標題 (h2)：'牌位：卦名意象 —— 牌名 (正位/逆位)'
     - 副標題 (h3)：僅使用「${L.essence}」與「${L.guidance}」
     - ${L.essence}：以該牌專屬卦象、五行氣質與上下卦象切入，直接回應問題「${userQuestion}」。
     - ${L.guidance}：給出具體可執行的東方「應時／調候」策略（若盤面有相剋，明確指出如何運用「通關五行」化阻力為助力）。
   - 每張牌之間使用 "---" 分隔。
   - **結尾神諭**：使用 "# ${L.closing}：[一句話點破局勢的主題]"，寫 2 段收束：先總結體用五行與陰陽轉勢的結論，最後給出一個清晰具體的「順勢行動處方」。

3. **語氣與語言**：
   - 用${persona.lang}現代白話回答，溫暖通透、精煉切題，**嚴禁文言文**（如汝/吾/之乎者也/矣/焉）。
   - **禁止以「親愛的朋友」等客套問候開頭**，直接切入卦象與局勢。
   - **禁止使用西方心理學詞彙**（潛意識、陰影面、自我價值、療癒、內在小孩、投射）。`;
}

// 建立東方視角 session
export function createEasternTarotSession(userQuestion: string, spread: CardReading[], language: string = 'zh-TW') {
  const systemPrompt = buildEasternSystemPrompt(userQuestion, spread, language);
  return new DeepSeekChat(systemPrompt);
}

// 舊版 startTarotSession (保持向後兼容)
export async function startTarotSession(
  userQuestion: string,
  spread: CardReading[],
  _isPremium: boolean = false
) {
  const systemPrompt = buildTarotSystemPrompt(userQuestion, spread);
  const chat = new DeepSeekChat(systemPrompt);
  const response = await chat.sendMessage({ message: "神諭已降臨，請艾瑟瑞爾揭示真相。" });

  return { chat, initialInterpretation: response.text };
}

/**
 * 混合模式專用：為免費用戶生成 AI 總結
 */
export async function generateAISummary(
  userQuestion: string,
  spread: { cardName: string; isReversed: boolean; position: string; interpretation: string }[],
  language: string = 'zh-TW'
): Promise<string> {
  const persona = ORACLE_PERSONAS[language] || ORACLE_PERSONAS['zh-TW'];
  const labels: Record<string, { upright: string; reversed: string; finalOracle: string }> = {
    'zh-TW': { upright: '正位', reversed: '逆位', finalOracle: '艾瑟瑞爾的最終神諭' },
    'zh-CN': { upright: '正位', reversed: '逆位', finalOracle: '艾瑟瑞尔的最终神谕' },
    'en':    { upright: 'Upright', reversed: 'Reversed', finalOracle: "Aetheriel's Final Oracle" },
    'ja':    { upright: '正位置', reversed: '逆位置', finalOracle: 'エーセリエルの最終神託' },
    'ko':    { upright: '정위치', reversed: '역위치', finalOracle: '에테리엘의 최종 신탁' },
  };
  const L = labels[persona.locale] || labels['zh-TW'];

  const cardDetails = spread.map(s =>
    `${s.position} - ${s.cardName} (${s.isReversed ? L.reversed : L.upright}) - ${s.interpretation}`
  ).join('\n\n');

  const prompt = `你是一位資深的塔羅解讀師「${persona.name}」。
現在有一位尋求者提出了問題：「${userQuestion}」

以下是這次占卜抽出的牌面及其基本含義：
${cardDetails}

請根據以上訊息，為尋求者寫一段「最終神諭總結」。
要求：
1. **使用${persona.lang}的白話口語**，就像一位溫暖的朋友在說話，清楚易懂，絕對不要使用文言文或古語（如「汝」「吾」「之乎者也」）。
2. **必須正面回答尋求者的問題**，絕對不能答非所問。請將牌面能量轉化為對問題的直接啟示。
3. 語氣親切而真誠，帶有智慧與洞見，但保持現代白話的敘事感。
4. 使用 Markdown 格式。
5. 結構：先寫 1-2 段深度分析，最後以「# ${L.finalOracle}：[主題名稱]」作為標題結尾。
6. 總長度約 200 字左右。`;

  try {
    const headers = await buildAiProxyHeaders();
    const response = await fetch(getAiProxyUrl(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 1024,
        stream: false,
      }),
    });

    if (!response.ok) {
      console.error('AI Summary Error:', response.status);
      return '';
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  } catch (err) {
    console.error('AI Summary Fetch Error:', err);
    return '';
  }
}

// ============================================================
// 🎭 東方智慧視角：混合模式 AI 個人化總結（注入真實卦象與體用五行推演）
// ============================================================

export async function generateEasternSummary(
  userQuestion: string,
  spread: { cardId?: number; cardName: string; isReversed: boolean; position: string; interpretation: string }[],
  language: string = 'zh-TW'
): Promise<string> {
  const persona = ORACLE_PERSONAS[language] || ORACLE_PERSONAS['zh-TW'];
  const closingLabel: Record<string, string> = {
    'zh-TW': '歸一神諭',
    'zh-CN': '归一神谕',
    'en': 'The Onefold Oracle',
    'ja': '帰一の神託',
    'ko': '귀일의 신탁',
  };
  const closing = closingLabel[persona.locale] || closingLabel['zh-TW'];

  const easternBrief = buildEasternAnalysisBrief(spread);
  const cardDetails = spread.map(s => {
    const attr = typeof s.cardId === 'number' ? getEasternAttribute(s.cardId) : undefined;
    const hexTag = attr ? ` [${attr.hexagram}・${attr.element}]` : '';
    return `${s.position} - ${s.cardName} (${s.isReversed ? '逆位' : '正位'})${hexTag}\n摘要：${s.interpretation.slice(0, 220)}`;
  }).join('\n\n');

  const prompt = `你是一位深諳易經六十四卦、梅花易數體用五行與道家時位心法的明師「${persona.name}」。
尋求者的問題是：「${userQuestion}」

${easternBrief}

【本局各牌東方脈絡】
${cardDetails}

請嚴格依據上方的「體用關係」「陰陽轉勢」「五行生剋（及通關解方）」，為整個牌局寫一段「${closing}」總結。
要求：
1. **使用${persona.lang}的現代白話**，精煉通透、直指核心，嚴禁文言文與「親愛的朋友」開頭。
2. **緊扣本局算出的體用關係與專屬卦名**——說明為何外勢生體／剋體／耗洩，以及當下該進、該守還是該借「通關五行」轉化，**禁止套用與本局無關的未濟卦／潛龍勿用／千里之行等陳腔濫調**。
3. **正面回答尋求者的問題「${userQuestion}」**，不要只重複單牌意思，要給出整局綜合判斷與 1 個具體可執行的「應時行動」。
4. **禁止使用西方心理學詞彙**（潛意識、陰影面、自我價值、療癒、內在小孩）。
5. 使用 Markdown 格式：先寫 1-2 段整局體用五行剖析，最後以「# ${closing}：[一句話點破局勢的主題]」結尾並附 1 段具體應時建議。
6. 總長度約 250-350 字。`;

  try {
    const headers = await buildAiProxyHeaders();
    const response = await fetch(getAiProxyUrl(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 1024,
        stream: false,
      }),
    });

    if (!response.ok) {
      console.error('Eastern Summary Error:', response.status);
      return '';
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  } catch (err) {
    console.error('Eastern Summary Fetch Error:', err);
    return '';
  }
}
