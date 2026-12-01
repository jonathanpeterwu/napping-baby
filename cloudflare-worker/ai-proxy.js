/**
 * NurtureRhythm Secure Hosted AI Proxy (Cloudflare Worker)
 *
 * Keeps your ANTHROPIC_API_KEY or GEMINI_API_KEY 100% hidden on the server
 * while serving GitHub Pages (https://jonathanpeterwu.github.io) and
 * Capacitor iOS/Android mobile builds.
 *
 * Quick deploy (60 sec, free Cloudflare tier):
 *   cd cloudflare-worker
 *   npx wrangler secret put GEMINI_API_KEY       # or ANTHROPIC_API_KEY
 *   npx wrangler deploy
 */

const ALLOWED_ORIGINS = new Set([
  'https://jonathanpeterwu.github.io',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
  'http://localhost:5173'
]);

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : 'https://jonathanpeterwu.github.io';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin'
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }

    try {
      const { systemPrompt = '', userText = '' } = await request.json();
      if (!userText.trim()) {
        return new Response(JSON.stringify({ error: 'Empty prompt' }), {
          status: 400,
          headers: { ...headers, 'Content-Type': 'application/json' }
        });
      }

      // Prefer Anthropic if ANTHROPIC_API_KEY is configured, otherwise Gemini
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
            system: String(systemPrompt).slice(0, 2000),
            messages: [{ role: 'user', content: String(userText).slice(0, 1500) }]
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
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: String(systemPrompt).slice(0, 2000) }] },
            contents: [{ role: 'user', parts: [{ text: String(userText).slice(0, 1500) }] }]
          })
        });
        if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
        const data = await res.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const answerPart = parts.find(p => !p.thought && typeof p.text === 'string') || parts[0];
        const text = answerPart?.text || '';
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
