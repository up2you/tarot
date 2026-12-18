/**
 * Vercel Serverless Function - DeepSeek AI 安全代理
 * POST /api/ai
 *
 * 目的：
 * - 將 DEEPSEEK_API_KEY 嚴格保留在伺服器端，避免前端 JS / Android APK 遭反編譯竊取
 * - 支援串流 (SSE) 與非串流回應，供 Web 與 Capacitor Android 共用
 * - 限制允許的 model、max_tokens 與訊息長度，防止被當成開放式代理濫用
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';

const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions';
const ALLOWED_MODELS = new Set(['deepseek-chat']);
const MAX_MESSAGES = 6; // 已移除無限追問聊天，單次占卜僅需 system + user
const MAX_TOKENS_CAP = 4400; // 支援凱爾特十字（10 張）與年度運勢（12 張）完整輸出，同時防止高成本濫用
const MAX_TOTAL_CHARS = 12000;

// 🔒 單實例滑動視窗 Fair-Use 速率限制（防腳本刷爆 VIP / 終身額度）
const PER_MINUTE_LIMIT = 4;
const PER_DAY_LIMIT = 30;
const userRequestTimestamps = new Map<string, number[]>();

function checkFairUseRateLimit(userId: string): { allowed: boolean; reason?: string } {
  const now = Date.now();
  const oneMinuteAgo = now - 60_000;
  const oneDayAgo = now - 86_400_000;

  const history = (userRequestTimestamps.get(userId) || []).filter((ts) => ts > oneDayAgo);
  const recentMinuteCount = history.filter((ts) => ts > oneMinuteAgo).length;

  if (recentMinuteCount >= PER_MINUTE_LIMIT) {
    return { allowed: false, reason: '請求過於頻繁，請稍候片刻再進行下一次占卜' };
  }
  if (history.length >= PER_DAY_LIMIT) {
    return { allowed: false, reason: '今日 AI 深度解讀已達公平使用上限（30 次），明日將自動重置' };
  }

  history.push(now);
  userRequestTimestamps.set(userId, history);

  // 防止 Map 無限增長
  if (userRequestTimestamps.size > 5000) {
    for (const [uid, times] of userRequestTimestamps.entries()) {
      if (times.every((ts) => ts <= oneDayAgo)) {
        userRequestTimestamps.delete(uid);
      }
    }
  }

  return { allowed: true };
}

const ALLOWED_ORIGINS = new Set([
  'https://majorarcana.app',
  'https://www.majorarcana.app',
  'https://localhost',
  'capacitor://localhost',
  'http://localhost:3000',
  'http://localhost:5173',
]);

function applyCors(req: VercelRequest, res: VercelResponse): boolean {
  const origin = req.headers.origin;
  if (origin && (ALLOWED_ORIGINS.has(origin) || origin.endsWith('.vercel.app'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}

interface ChatMsg {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function validateMessages(raw: unknown): ChatMsg[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_MESSAGES) {
    return null;
  }
  let totalChars = 0;
  const cleaned: ChatMsg[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const role = (item as Record<string, unknown>).role;
    const content = (item as Record<string, unknown>).content;
    if (
      (role !== 'system' && role !== 'user' && role !== 'assistant') ||
      typeof content !== 'string'
    ) {
      return null;
    }
    totalChars += content.length;
    if (totalChars > MAX_TOTAL_CHARS) return null;
    cleaned.push({ role, content });
  }
  return cleaned;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // 🔒 強制登入驗證 + Fair-Use 速率限制：必須持有有效 Supabase JWT Token 才能呼叫 AI 解讀
  const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const supabaseAnonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  let verifiedUserId: string | null = null;
  if (supabaseUrl && supabaseAnonKey) {
    const authHeader = String(req.headers.authorization || '').trim();
    const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    try {
      const authResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: supabaseAnonKey,
        },
      });
      if (!authResp.ok) {
        return res.status(401).json({ error: 'Invalid or expired session' });
      }
      const authUser = await authResp.json();
      verifiedUserId = authUser?.id || null;
    } catch (authErr) {
      console.error('[api/ai] Auth verification failed:', authErr);
      return res.status(401).json({ error: 'Unable to verify session' });
    }
  }

  if (verifiedUserId) {
    const rateCheck = checkFairUseRateLimit(verifiedUserId);
    if (!rateCheck.allowed) {
      return res.status(429).json({ error: rateCheck.reason || 'Too Many Requests' });
    }
  }

  const apiKey = (process.env.DEEPSEEK_API_KEY || '').trim().replace(/^['"]|['"]$/g, '');
  if (!apiKey) {
    console.error('[api/ai] Missing DEEPSEEK_API_KEY environment variable');
    return res.status(500).json({ error: 'AI service is not configured on server' });
  }

  const body = (req.body && typeof req.body === 'object') ? req.body : {};
  const messages = validateMessages(body.messages);
  if (!messages) {
    return res.status(400).json({ error: 'Invalid or oversized messages payload' });
  }

  const model = typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
    ? body.model
    : 'deepseek-chat';
  const temperature = typeof body.temperature === 'number'
    ? Math.min(Math.max(body.temperature, 0), 1.3)
    : 0.8;
  const max_tokens = typeof body.max_tokens === 'number'
    ? Math.min(Math.max(Math.floor(body.max_tokens), 64), MAX_TOKENS_CAP)
    : 2048;
  const stream = Boolean(body.stream);

  try {
    const upstream = await fetch(DEEPSEEK_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens,
        stream,
      }),
    });

    if (!upstream.ok) {
      const errorText = await upstream.text();
      console.error('[api/ai] Upstream error:', upstream.status, errorText.slice(0, 300));
      return res.status(upstream.status).json({ error: 'Upstream AI request failed' });
    }

    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');

      const reader = upstream.body?.getReader();
      if (!reader) {
        return res.status(502).json({ error: 'Empty upstream stream' });
      }

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          res.write(Buffer.from(value));
        }
      } finally {
        reader.releaseLock();
        res.end();
      }
      return;
    }

    const data = await upstream.json();
    return res.status(200).json(data);
  } catch (err) {
    console.error('[api/ai] Proxy exception:', err);
    if (!res.headersSent) {
      return res.status(502).json({ error: 'Failed to reach AI service' });
    }
    res.end();
  }
}
