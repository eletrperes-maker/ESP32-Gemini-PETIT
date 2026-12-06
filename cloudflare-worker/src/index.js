const API = "https://generativelanguage.googleapis.com/v1beta";
const LIVE_MODEL = "gemini-4-live";
const RESEARCH_MODEL = "gemini-4-neon";
const VERSION = "petit-ai-edge-1.1.0-candidate";
const MAX_BODY = 12 * 1024;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, no-cache, must-revalidate, private",
      "pragma": "no-cache",
      "x-content-type-options": "nosniff"
    }
  });
}

function equalSecret(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const n = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function auth(request, env) {
  const expected = env.PETI_DEVICE_KEY || "";
  const received = request.headers.get("x-peti-device-key") || "";
  if (!expected || !received || !equalSecret(expected, received)) return null;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(received));
  const tag = [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2, "0")).join("");
  return "peti:" + tag.slice(0, 24);
}

async function readJson(request) {
  const declared = Number(request.headers.get("content-length") || "0");
  if (declared > MAX_BODY) throw new Error("too_large");
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY) throw new Error("too_large");
  try { return raw ? JSON.parse(raw) : {}; }
  catch { throw new Error("invalid_json"); }
}

async function rateLimit(env, key, delta) {
  if (!env.PETI_LIMITER) return true;
  const result = await env.PETI_LIMITER.limit({ key, delta });
  return Boolean(result && result.success);
}

async function token(env) {
  const now = Date.now();
  const expireTime = new Date(now + 30 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(now + 60 * 1000).toISOString();
  const response = await fetch(API + "/auth_tokens", {
    method: "POST",
    headers: {
      "x-goog-api-key": env.GEMINI_API_KEY,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      uses: 1,
      expireTime,
      newSessionExpireTime,
      bidiGenerateContentSetup: {
        model: "models/" + LIVE_MODEL,
        sessionResumption: {},
        generationConfig: { responseModalities: ["AUDIO"] }
      }
    })
  });
  if (!response.ok) {
    console.warn("Gemini token status:", response.status);
    return { status: 502, ok: false, error: "gemini_token_service_unavailable" };
  }
  const data = await response.json();
  if (!data || typeof data.name !== "string" || !data.name) {
    return { status: 502, ok: false, error: "gemini_token_response_invalid" };
  }
  return {
    ok: true,
    token: data.name,
    expireTime: data.expireTime || expireTime,
    newSessionExpireTime: data.newSessionExpireTime || newSessionExpireTime,
    model: LIVE_MODEL
  };
}

function prompt(query, mode) {
  const rules = [
    "Responda em português do Brasil.",
    "Use Google Search para verificar fatos atuais e fontes primárias.",
    "Separe fatos confirmados, inferências e incertezas.",
    "Não invente citações, URLs, datas ou números.",
    "Considere a data de publicação da fonte e a data do evento.",
    "Explique divergências relevantes entre fontes."
  ];
  const deep = [
    "Faça pesquisa aprofundada e abrangente; formule buscas distintas quando isso melhorar a cobertura.",
    "Compare documentação oficial, fontes primárias e fontes independentes confiáveis.",
    "Entregue conclusão, evidências, divergências/limitações e referências.",
    "Prefira 3 a 8 fontes, sem inventar fontes para atingir a quantidade."
  ];
  const quick = [
    "Faça verificação objetiva e concisa.",
    "Entregue a resposta em até 6 parágrafos curtos."
  ];
  return rules.concat(mode === "quick" ? quick : deep).join(" ") +
    "\n\nPERGUNTA DO USUÁRIO:\n" + query;
}

function extract(data) {
  let answer = typeof data.output_text === "string" ? data.output_text : "";
  const citations = [];
  const queries = [];
  for (const step of data.steps || []) {
    if (step?.type === "google_search_call") {
      for (const q of step?.arguments?.queries || []) if (typeof q === "string") queries.push(q);
    }
    if (step?.type !== "model_output") continue;
    for (const block of step.content || []) {
      if (block?.type !== "text") continue;
      if (typeof block.text === "string" && block.text.trim()) answer = block.text;
      for (const a of block.annotations || []) {
        if (a?.type !== "url_citation" || typeof a.url !== "string" || !/^https?:\/\//i.test(a.url)) continue;
        let title = String(a.title || "Fonte").slice(0, 160);
        citations.push({ title, url: a.url });
      }
    }
  }
  const seen = new Set();
  const unique = citations.filter(x => !seen.has(x.url) && seen.add(x.url)).slice(0, 8);
  return { answer, citations: unique, queries: [...new Set(queries)].slice(0, 8) };
}

async function research(env, body) {
  const query = typeof body.query === "string" ? body.query.trim() : "";
  const mode = body.mode === "quick" ? "quick" : "deep";
  if (!query) return { status: 400, ok: false, error: "query_required" };
  if (query.length > 2000) return { status: 413, ok: false, error: "query_too_long" };

  const response = await fetch(API + "/interactions", {
    method: "POST",
    headers: {
      "x-goog-api-key": env.GEMINI_API_KEY,
      "content-type": "application/json",
      "Api-Revision": "2026-05-20"
    },
    body: JSON.stringify({
      model: RESEARCH_MODEL,
      input: prompt(query, mode),
      tools: [{ type: "google_search" }]
    })
  });
  if (!response.ok) {
    console.warn("Gemini research status:", response.status);
    return { status: 502, ok: false, error: "gemini_research_service_unavailable" };
  }
  const data = await response.json();
  const result = extract(data);
  if (!result.answer) return { status: 502, ok: false, error: "gemini_research_response_empty" };
  return {
    ok: true,
    model: RESEARCH_MODEL,
    mode,
    answer: result.answer.slice(0, 9000),
    queries: result.queries,
    citations: result.citations,
    generatedAt: new Date().toISOString()
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({
        ok: true,
        service: VERSION,
        secretsConfigured: Boolean(env.GEMINI_API_KEY && env.PETI_DEVICE_KEY),
        liveModel: LIVE_MODEL,
        researchModel: RESEARCH_MODEL
      });
    }
    if (request.method !== "POST" || !["/api/v1/token", "/api/v1/research"].includes(url.pathname)) {
      return json({ ok: false, error: "not_found" }, 404);
    }
    if (!env.GEMINI_API_KEY || !env.PETI_DEVICE_KEY) {
      return json({ ok: false, error: "worker_secrets_not_configured" }, 503);
    }
    const key = await auth(request, env);
    if (!key) return json({ ok: false, error: "unauthorized" }, 401);
    const isResearch = url.pathname === "/api/v1/research";
    if (!(await rateLimit(env, key, isResearch ? 5 : 1))) {
      return json({ ok: false, error: "rate_limit_exceeded" }, 429);
    }
    let body;
    try { body = await readJson(request); }
    catch (e) {
      const big = e.message === "too_large";
      return json({ ok: false, error: big ? "body_too_large" : "invalid_json" }, big ? 413 : 400);
    }
    try {
      const result = isResearch ? await research(env, body) : await token(env);
      const status = result.status || 200;
      delete result.status;
      return json(result, status);
    } catch (e) {
      console.error("PETIT Worker error:", e?.message || "unknown");
      return json({ ok: false, error: "internal_error" }, 500);
    }
  }
};