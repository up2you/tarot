/**
 * Supabase Edge Function - DeepSeek AI 安全代理（與 Vercel /api/ai 相同介面）
 *
 * 部署指令（安裝並登入 Supabase CLI 後執行）：
 *   supabase secrets set DEEPSEEK_API_KEY=你的新DeepSeek金鑰
 *   supabase functions deploy ai-proxy --no-verify-jwt
 *
 * 前端切換使用此端點時，於 .env 設定：
 *   VITE_AI_PROXY_URL=https://<你的專案ID>.supabase.co/functions/v1/ai-proxy
 */

// @ts-nocheck — Deno runtime (Supabase Edge Functions)
import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';

const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions';
const ALLOWED_MODELS = new Set(['deepseek-chat']);
const MAX_MESSAGES = 30;
const MAX_TOKENS_CAP = 4096;
const MAX_TOTAL_CHARS = 24000;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const apiKey = Deno.env.get('DEEPSEEK_API_KEY');
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'DEEPSEEK_API_KEY not set in Supabase Secrets' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const rawMessages = body?.messages;
    if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > MAX_MESSAGES) {
      return new Response(JSON.stringify({ error: 'Invalid messages payload' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let totalChars = 0;
    const messages = [];
    for (const item of rawMessages) {
      if (
        !item ||
        (item.role !== 'system' && item.role !== 'user' && item.role !== 'assistant') ||
        typeof item.content !== 'string'
      ) {
        return new Response(JSON.stringify({ error: 'Invalid message item' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      totalChars += item.content.length;
      if (totalChars > MAX_TOTAL_CHARS) {
        return new Response(JSON.stringify({ error: 'Payload too large' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      messages.push({ role: item.role, content: item.content });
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

    const upstream = await fetch(DEEPSEEK_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, temperature, max_tokens, stream }),
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      console.error('[ai-proxy] upstream error:', upstream.status, errText.slice(0, 300));
      return new Response(JSON.stringify({ error: 'Upstream AI request failed' }), {
        status: upstream.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (stream) {
      return new Response(upstream.body, {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
        },
      });
    }

    const data = await upstream.text();
    return new Response(data, {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('[ai-proxy] error:', err);
    return new Response(JSON.stringify({ error: 'Proxy error' }), {
      status: 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
