const LIVE_API = "https://generativelanguage.googleapis.com/v1beta";
const AGENT_API = "https://aiplatform.googleapis.com/v1beta1/projects";
const LIVE_MODEL = "gemini-4-live";
const RESEARCH_MODEL = "gemini-4-neon";
const VERSION = "petit-token-broker-peti-1.1.0";
const MAX_BODY = 12 * 1024;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, no-cache, must-revalidate, private",
      "pragma": "no-cache",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer"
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

async function authenticateDevice(request, env) {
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
  // Fail closed: o broker nao atende requests sem rate limiter configurado.
  if (!env.PETI_LIMITER) return false;
  const result = await env.PETI_LIMITER.limit({ key, delta });
  return Boolean(result && result.success);
}

async function mintLiveToken(env) {
  const now = Date.now();
  const expireTime = new Date(now + 30 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(now + 60 * 1000).toISOString();
  const response = await fetch(LIVE_API + "/auth_tokens", {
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
    console.warn("Gemini Live token service status:", response.status);
    return { status: 502, ok: false, error: "live_token_service_unavailable" };
  }
  const data = await response.json();
  if (!data || typeof data.name !== "string" || !data.name) {
    return { status: 502, ok: false, error: "live_token_response_invalid" };
  }
  // Token retornado ao dispositivo; nunca registrar ou persistir este valor.
  return {
    ok: true,
    token: data.name,
    expireTime: data.expireTime || expireTime,
    newSessionExpireTime: data.newSessionExpireTime || newSessionExpireTime,
    model: LIVE_MODEL
  };
}

function researchPrompt(query, mode) {
  const common = [
    "Responda em portugues do Brasil.",
    "Use Google Search Grounding; pesquise a web em vez de depender apenas da memoria do modelo.",
    "Priorize documentacao oficial, fontes primarias e fontes independentes confiaveis.",
    "Diferencie fatos confirmados, inferencias e pontos sem evidencia suficiente.",
    "Nao invente URLs, titulos, datas, numeros, citacoes ou resultados de busca.",
    "Compare a data de publicacao com a data em que o evento ocorreu.",
    "Aponte divergencias entre fontes e explique limitacoes.",
    "Retorne uma resposta falada, organizada e objetiva, seguida de uma lista curta de fontes com titulo e URL."
  ];
  const deep = [
    "Modo de pesquisa aprofundada: decomponha a pergunta em subquestoes e realize buscas distintas quando forem relevantes.",
    "Compare pelo menos tres fontes independentes quando existirem fontes suficientes; nao force uma quantidade se nao houver evidencias.",
    "Procure a fonte primaria para cada afirmacao central e valide datas, versoes e numeros.",
    "Apresente sintese, evidencias, divergencias, grau de certeza e o que permanece sem confirmacao."
  ];
  const quick = [
    "Modo rapido: faca uma verificacao web objetiva, procure fontes oficiais e responda em ate cinco paragrafos curtos."
  ];
  return common.concat(mode === "quick" ? quick : deep).join(" ") +
    "\n\nPERGUNTA DO USUARIO:\n" + query;
}

function extractResearch(data) {
  let answer = typeof data.output_text === "string" ? data.output_text : "";
  const citations = [];
  const queries = [];
  for (const step of data.steps || []) {
    if (step?.type === "google_search_call") {
      for (const q of step?.arguments?.queries || []) {
        if (typeof q === "string") queries.push(q);
      }
    }
    if (step?.type !== "model_output") continue;
    for (const block of step.content || []) {
      if (block?.type !== "text") continue;
      if (typeof block.text === "string" && block.text.trim()) answer = block.text;
      for (const annotation of block.annotations || []) {
        if (annotation?.type !== "url_citation") continue;
        if (typeof annotation.url !== "string" || !/^https?:\/\//i.test(annotation.url)) continue;
        citations.push({
          title: String(annotation.title || "Fonte consultada").slice(0, 160),
          url: annotation.url
        });
      }
    }
  }
  const seen = new Set();
  const uniqueCitations = citations
    .filter(item => !seen.has(item.url) && seen.add(item.url))
    .slice(0, 8);
  return {
    answer,
    citations: uniqueCitations,
    queries: [...new Set(queries)].slice(0, 8)
  };
}

async function research(env, body) {
  const query = typeof body.query === "string" ? body.query.trim() : "";
  const mode = body.mode === "quick" ? "quick" : "deep";
  if (!query) return { status: 400, ok: false, error: "query_required" };
  if (query.length > 1300) return { status: 413, ok: false, error: "query_too_long" };
  if (!env.GOOGLE_CLOUD_PROJECT || !env.GEMINI_RESEARCH_API_KEY) {
    return { status: 503, ok: false, error: "research_agent_platform_not_configured" };
  }

  const endpoint = AGENT_API + "/" + encodeURIComponent(env.GOOGLE_CLOUD_PROJECT) + "/locations/global/interactions";
  const requestBody = {
    model: RESEARCH_MODEL,
    input: researchPrompt(query, mode),
    store: false,
    generation_config: {
      thinking_level: mode === "quick" ? "medium" : "high",
      max_output_tokens: mode === "quick" ? 4096 : 8192
    },
    tools: [{ type: "google_search" }]
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "x-goog-api-key": env.GEMINI_RESEARCH_API_KEY,
      "content-type": "application/json"
    },
    body: JSON.stringify(requestBody)
  });
  if (!response.ok) {
    console.warn("Agent Platform research status:", response.status);
    return { status: 502, ok: false, error: "research_service_unavailable" };
  }
  const data = await response.json();
  const result = extractResearch(data);
  if (!result.answer) return { status: 502, ok: false, error: "research_response_empty" };
  return {
    ok: true,
    model: RESEARCH_MODEL,
    mode,
    answer: result.answer.slice(0, 6000),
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
        liveTokenConfigured: Boolean(env.GEMINI_API_KEY && env.PETI_DEVICE_KEY),
        researchConfigured: Boolean(env.GEMINI_RESEARCH_API_KEY && env.GOOGLE_CLOUD_PROJECT),
        liveModel: LIVE_MODEL,
        researchModel: RESEARCH_MODEL
      });
    }

    const tokenPaths = ["/api/v1/token", "/token", "/api/token"];
    const isToken = tokenPaths.includes(url.pathname);
    const isResearch = url.pathname === "/api/v1/research";
    if (request.method !== "POST" || (!isToken && !isResearch)) {
      return json({ ok: false, error: "not_found" }, 404);
    }
    if (!env.PETI_DEVICE_KEY || (isToken && !env.GEMINI_API_KEY)) {
      return json({ ok: false, error: "worker_secrets_not_configured" }, 503);
    }

    const key = await authenticateDevice(request, env);
    if (!key) return json({ ok: false, error: "unauthorized" }, 401);
    if (!env.PETI_LIMITER) {
      return json({ ok: false, error: "rate_limiter_not_configured" }, 503);
    }
    if (!(await rateLimit(env, key, isResearch ? 5 : 1))) {
      return json({ ok: false, error: "rate_limit_exceeded" }, 429);
    }

    let body;
    try { body = await readJson(request); }
    catch (error) {
      const tooLarge = error.message === "too_large";
      return json({ ok: false, error: tooLarge ? "body_too_large" : "invalid_json" }, tooLarge ? 413 : 400);
    }

    try {
      const result = isResearch ? await research(env, body) : await mintLiveToken(env);
      const status = result.status || 200;
      delete result.status;
      return json(result, status);
    } catch (error) {
      console.error("PETIT Worker error:", error?.message || "unknown");
      return json({ ok: false, error: "internal_error" }, 500);
    }
  }
};