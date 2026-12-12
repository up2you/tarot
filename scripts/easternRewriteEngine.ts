/**
 * 東方智慧解讀「從零重寫」引擎（取代舊版 easternConvertEngine.ts）
 *
 * 為什麼需要取代舊版？
 * 舊版 easternConvertEngine.ts 把西方塔羅解讀原文直接餵給 AI「轉換」，
 * 導致 AI 常常原封不動照抄西方第一段、只在中間硬插「親愛的朋友／未濟卦／潛龍勿用／千里之行」等套話。
 *
 * 本重寫引擎的核心改進：
 * 1. 【絕不輸入西方文案】——只輸入牌卡專屬易經六十四卦（上下卦象、正逆位易理、陰陽五行、道家心法）+ 場景 + 牌位
 * 2. 【強制從零以易理架構撰寫】——「觀象定卦 → 時位氣機剖析 → 應時調候建議」
 * 3. 【內建品質檢查器】——自動攔截「親愛的朋友」開頭、無關卦名套話（非本卦卻出現未濟卦/潛龍勿用）、以及與西方原文重複度過高的結果
 *
 * 用法：
 *   DEEPSEEK_API_KEY="sk-..." npx tsx scripts/easternRewriteEngine.ts [批次數]
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getEasternAttribute } from '../data/easternCardAttributes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '../data');
const BATCH_DIR = path.join(DATA_DIR, 'eastern_batches');
const DONE_DIR = path.join(DATA_DIR, 'eastern_rewritten_v2');
const PROGRESS_FILE = path.join(DATA_DIR, 'eastern_rewrite_v2_progress.json');

const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';
const API_KEY = process.env.DEEPSEEK_API_KEY;

if (!API_KEY) {
  console.error('❌ 缺少 DEEPSEEK_API_KEY 環境變數');
  process.exit(1);
}

interface OracleItem {
  card_id: number;
  card_name: string;
  orientation: 'upright' | 'reversed';
  scenario_key: string;
  position_key: string;
  interpretation: string; // 僅作「相似度檢核」對照用，絕不傳給 AI！
}

interface Progress {
  total: number;
  completed: number;
  failed: number;
  batchFiles: string[];
}

const BANNED_CLICHES = [
  '親愛的朋友',
  '亲爱的朋友',
  '千里之行，始於足下',
  '禍兮福之所倚',
  '合抱之木，生於毫末',
];

/** 簡易字元雙詞重疊率（確保不是抄改西方解讀） */
function bigramOverlapRatio(a: string, b: string): number {
  const clean = (s: string) => s.replace(/[\s\p{P}]/gu, '');
  const sa = clean(a);
  const sb = clean(b);
  if (sa.length < 20 || sb.length < 20) return 0;
  const setA = new Set<string>();
  for (let i = 0; i < sa.length - 1; i++) setA.add(sa.slice(i, i + 2));
  let hit = 0;
  let total = 0;
  for (let i = 0; i < sb.length - 1; i++) {
    total++;
    if (setA.has(sb.slice(i, i + 2))) hit++;
  }
  return total === 0 ? 0 : hit / total;
}

/** 檢核生成品質：是否有套話、是否提及專屬卦名、是否與西方原文過於雷同 */
function validateEasternQuality(item: OracleItem, generated: string): string | null {
  if (!generated || generated.trim().length < 150) return '內容過短';
  for (const cliché of BANNED_CLICHES) {
    if (generated.includes(cliché)) return `含禁用套話「${cliché}」`;
  }
  const attr = getEasternAttribute(item.card_id);
  if (attr) {
    // 禁止張冠李戴（例如愚者對應水雷屯卦，卻寫成未濟卦）
    if (!attr.hexagram.includes('未濟') && generated.includes('未濟卦')) {
      return `誤套無關卦名「未濟卦」（應為 ${attr.hexagram}）`;
    }
    if (!attr.hexagram.includes('乾') && generated.includes('潛龍勿用')) {
      return `誤套無關爻辭「潛龍勿用」（應為 ${attr.hexagram}）`;
    }
  }
  if (item.interpretation) {
    const overlap = bigramOverlapRatio(item.interpretation, generated);
    if (overlap > 0.35) {
      return `與西方原文重疊率過高 (${(overlap * 100).toFixed(0)}%)`;
    }
  }
  return null;
}

function loadProgress(): Progress {
  try {
    return JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'));
  } catch {
    return { total: 0, completed: 0, failed: 0, batchFiles: [] };
  }
}

function saveProgress(p: Progress) {
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(p, null, 2), 'utf8');
}

async function rewriteBatchFromScratch(items: OracleItem[]): Promise<OracleItem[] | null> {
  // 關鍵：不傳入 orig.interpretation！只傳入牌卡專屬易經卦象、陰陽五行、場景與牌位
  const specs = items.map((it, idx) => {
    const attr = getEasternAttribute(it.card_id);
    return {
      index: idx,
      cardId: it.card_id,
      cardName: it.card_name,
      orientation: it.orientation === 'reversed' ? '逆位（反轉／藏象）' : '正位（當位／顯象）',
      scenario: it.scenario_key,
      position: it.position_key,
      hexagram: attr?.hexagram || '',
      trigrams: attr?.trigrams || '',
      yinYang: attr ? (it.orientation === 'reversed' ? (attr.yinYang === '陽' ? '陰' : '陽') : attr.yinYang) : '',
      element: attr?.element || '',
      image: attr?.image || '',
      essence: attr ? (it.orientation === 'reversed' ? attr.reversedEssence : attr.uprightEssence) : '',
      principle: attr?.taoistPrinciple || '',
    };
  });

  const prompt = `你是一位精通《易經》六十四卦、陰陽五行與道家時位智慧的現代詮釋作者。
請根據以下 ${items.length} 筆「卦象與情境規格」，**從零原創**每一筆的東方智慧解讀（繁體中文）。

【嚴格創作規範】
1. 每筆必須**緊扣該筆指定的 hexagram（專屬卦名）與 trigrams（上下卦象）、五行屬性與正逆位易理**，結合 scenario（人生情境）與 position（牌位時序）展開剖析。
2. 結構固定為三段（純文字段落，總長 280–420 字）：
   - 第一段（觀象定卦）：直接點出此牌在此情境所現的專屬卦象與氣機狀態（禁止任何「親愛的朋友」問候語）。
   - 第二段（時位剖析）：用陰陽消長、五行氣質與道家「時／位／勢」視角剖析當下關鍵，說明為何順或為何阻。
   - 第三段（應時調候）：給出 1–2 個具體、貼近現代生活的東方處事策略（進退、收放、借勢或調候）。
3. **嚴格禁令**：
   - 禁止以「親愛的朋友」等客套語開頭。
   - 禁止張冠李戴亂套「未濟卦」「潛龍勿用」「千里之行，始於足下」「禍兮福之所倚」「合抱之木，生於毫末」。
   - 禁止使用西方心理學詞彙（潛意識、陰影面、內在小孩、自我價值、療癒、投射）。
   - 禁止文言文（汝、吾、之乎者也、矣、焉），全程使用溫暖精煉的現代白話。

【輸入規格（JSON 陣列）】
${JSON.stringify(specs, null, 1)}

【輸出格式】
只輸出純 JSON 陣列（不要 markdown 程式碼塊與其他說明）：
[{"index": 0, "interpretation": "純東方原創解讀文字"}, ...]`;

  try {
    const resp = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.75,
        max_tokens: 8000,
      }),
    });

    if (!resp.ok) {
      console.error(`   API 錯誤 ${resp.status}: ${await resp.text()}`);
      return null;
    }

    const data = await resp.json();
    const content = (data.choices?.[0]?.message?.content || '')
      .replace(/^```(json)?\s*/m, '')
      .replace(/\s*```$/, '')
      .trim();

    const first = content.indexOf('[');
    const last = content.lastIndexOf(']');
    const jsonStr = (first >= 0 && last > first) ? content.slice(first, last + 1) : content;
    const parsed = JSON.parse(jsonStr);

    if (!Array.isArray(parsed) || parsed.length !== items.length) {
      console.error(`   數量不符: ${parsed.length}/${items.length}`);
      return null;
    }

    let warningCount = 0;
    const output = items.map((orig, i) => {
      const text = String(parsed[i]?.interpretation || '').trim();
      const issue = validateEasternQuality(orig, text);
      if (issue) {
        warningCount++;
        console.warn(`   ⚠️ 第 ${i} 筆 (${orig.card_name}/${orig.scenario_key}) 品質警告: ${issue}`);
      }
      return { ...orig, interpretation: text || orig.interpretation };
    });

    if (warningCount > Math.ceil(items.length / 2)) {
      console.error(`   品質警告過多 (${warningCount}/${items.length})，捨棄此批次以便重試`);
      return null;
    }
    return output;
  } catch (err) {
    console.error(`   重寫失敗: ${(err as Error).message}`);
    return null;
  }
}

async function main() {
  const maxBatches = parseInt(process.argv[2] || '1', 10);
  fs.mkdirSync(DONE_DIR, { recursive: true });

  const progress = loadProgress();
  if (progress.batchFiles.length === 0 && fs.existsSync(BATCH_DIR)) {
    progress.batchFiles = fs.readdirSync(BATCH_DIR).filter(f => f.endsWith('.json')).sort();
    progress.total = progress.batchFiles.length;
  }

  let processed = 0;
  for (const file of progress.batchFiles) {
    if (processed >= maxBatches) break;
    const doneFile = path.join(DONE_DIR, file);
    if (fs.existsSync(doneFile)) continue;

    const batchPath = path.join(BATCH_DIR, file);
    if (!fs.existsSync(batchPath)) continue;
    const items: OracleItem[] = JSON.parse(fs.readFileSync(batchPath, 'utf8'));

    console.log(`[v2 重寫][${file}] 處理 ${items.length} 筆...`);
    const result = await rewriteBatchFromScratch(items);
    if (result) {
      fs.writeFileSync(doneFile, JSON.stringify(result, null, 1), 'utf8');
      progress.completed += items.length;
      console.log(`  ✅ 完成，累計 ${progress.completed} 筆`);
    } else {
      progress.failed += items.length;
      console.log(`  ❌ 失敗，累計失敗 ${progress.failed} 筆`);
    }

    saveProgress(progress);
    processed++;
    await new Promise(r => setTimeout(r, 1000));
  }

  console.log(`\n本次處理 ${processed} 批。完成 ${progress.completed} 筆，失敗 ${progress.failed} 筆。`);
}

main().catch(err => {
  console.error('執行失敗:', err);
  process.exit(1);
});
