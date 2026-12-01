/**
 * NurtureRhythm Hardened Edge AI Proxy (Cloudflare Worker)
 *
 * Keeps GEMINI_API_KEY / ANTHROPIC_API_KEY 100% server-side for:
 *   - GitHub Pages (https://jonathanpeterwu.github.io)
 *   - Capacitor Native iOS / TestFlight (capacitor://localhost)
 *   - Capacitor Native Android (https://localhost / http://localhost)
 *
 * Deploy in 60 seconds (free Cloudflare Workers tier):
 *   npm run proxy:secret:gemini      # paste your AQ. or AIza key once
 *   npm run proxy:deploy             # deploys https://nurturerhythm-ai-proxy.<you>.workers.dev
 */

const DEFAULT_ORIGINS = new Set([
  'https://jonathanpeterwu.github.io',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
  'http://localhost:5173'
]);

// Sliding-window rate limit per isolate (20 requests / 60s / IP)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
const ipHits = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const prev = (ipHits.get(ip) || []).filter(ts => now - ts < RATE_LIMIT_WINDOW_MS);
  if (prev.length >= RATE_LIMIT_MAX) {
    ipHits.set(ip, prev);
    return false;
  }
  prev.push(now);
  ipHits.set(ip, prev);
  if (ipHits.size > 1000) {
    for (const [k, arr] of ipHits) {
      if (arr.every(ts => now - ts >= RATE_LIMIT_WINDOW_MS)) ipHits.delete(k);
    }
  }
  return true;
}

function isOriginAllowed(origin, env) {
  if (!origin) return true; // native iOS/Android URLSession or curl health check
  if (DEFAULT_ORIGINS.has(origin)) return true;
  if (env.EXTRA_ALLOWED_ORIGIN && origin === env.EXTRA_ALLOWED_ORIGIN) return true;
  return false;
}

function corsHeaders(origin, env) {
  const allowed = isOriginAllowed(origin, env) ? origin || '*' : 'https://jonathanpeterwu.github.io';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin'
  };
}

async function callGeminiBackend(apiKey, model, systemPrompt, userText) {
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: String(systemPrompt).slice(0, 2200) }] },
    contents: [{ role: 'user', parts: [{ text: String(userText).slice(0, 1600) }] }]
  });
  const endpoints = [
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(model)}:generateContent`
  ];

  let lastStatus = 500;
  for (const url of endpoints) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: payload
    });
    if (res.ok) {
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const answerPart = parts.find(p => !p.thought && typeof p.text === 'string') || parts[0];
      return answerPart?.text || '';
    }
    lastStatus = res.status;
    if (res.status !== 401 && res.status !== 403) break;
  }
  throw new Error(`Gemini HTTP ${lastStatus}`);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    if (!isOriginAllowed(origin, env)) {
      return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
        status: 403,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }

    const url = new URL(request.url);
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'nurturerhythm-ai-proxy',
          provider: env.ANTHROPIC_API_KEY ? 'anthropic' : env.GEMINI_API_KEY ? 'gemini' : 'unconfigured'
        }),
        { headers: { ...headers, 'Content-Type': 'application/json' } }
      );
    }

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }

    const clientIp = request.headers.get('CF-Connecting-IP') || 'anon';
    if (!checkRateLimit(clientIp)) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded — try again in a minute.' }), {
        status: 429,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }

    try {
      const { systemPrompt = '', userText = '' } = await request.json();
      if (!String(userText).trim()) {
        return new Response(JSON.stringify({ error: 'Empty prompt' }), {
          status: 400,
          headers: { ...headers, 'Content-Type': 'application/json' }
        });
      }

      if (env.ANTHROPIC_API_KEY) {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': env.ANTHROPIC_API_KEY,
            'anthropic-version': '2023-06-01'
          },
          body: JSON.stringify({
            model: env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
            max_tokens: 700,
            system: String(systemPrompt).slice(0, 2200),
            messages: [{ role: 'user', content: String(userText).slice(0, 1600) }]
          })
        });
        if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
        const data = await res.json();
        const text = data?.content?.find(b => b.type === 'text')?.text || '';
        return new Response(JSON.stringify({ text, provider: 'anthropic' }), {
          headers: { ...headers, 'Content-Type': 'application/json' }
        });
      }

      if (env.GEMINI_API_KEY) {
        const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
        const text = await callGeminiBackend(env.GEMINI_API_KEY, model, systemPrompt, userText);
        return new Response(JSON.stringify({ text, provider: 'gemini' }), {
          headers: { ...headers, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify({ error: 'Set ANTHROPIC_API_KEY or GEMINI_API_KEY worker secret' }), {
        status: 500,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Proxy error' }), {
        status: 502,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }
  }
};
