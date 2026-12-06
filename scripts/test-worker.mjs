import worker from "../cloudflare-worker/src/index.js";
import assert from "node:assert/strict";

const originalFetch = globalThis.fetch;
const outbound = [];

try {
  globalThis.fetch = async (url, init) => {
    outbound.push({ url: String(url), init });
    if (String(url).includes("/auth_tokens")) {
      return Response.json({
        name: "TOKEN_FAKE_ONLY_FOR_TEST_1234567890",
        expireTime: "2026-12-06T01:00:00Z",
        newSessionExpireTime: "2026-12-06T00:10:00Z"
      });
    }
    if (String(url).includes("/interactions")) {
      return Response.json({
        output_text: "Resumo de teste com fontes.",
        steps: [
          { type: "google_search_call", arguments: { queries: ["pergunta teste"] } },
          {
            type: "model_output",
            content: [{
              type: "text",
              text: "Resumo de teste com fontes.",
              annotations: [{
                type: "url_citation",
                title: "Documentacao oficial",
                url: "https://example.com/docs",
                start_index: 0,
                end_index: 10
              }]
            }]
          }
        ]
      });
    }
    return Response.json({ error: "unexpected mock URL" }, { status: 404 });
  };

  const env = {
    GEMINI_API_KEY: "fake-live-key-not-a-real-secret",
    GEMINI_RESEARCH_API_KEY: "fake-research-key-not-a-real-secret",
    GOOGLE_CLOUD_PROJECT: "petit-test-project",
    PETI_DEVICE_KEY: "fake-device-secret-not-a-real-secret",
    PETI_LIMITER: { limit: async ({ key, delta }) => ({ success: true, key, delta }) }
  };

  let response = await worker.fetch(new Request("https://worker.test/health"), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);

  response = await worker.fetch(new Request("https://worker.test/api/v1/token", {
    method: "POST",
    headers: { "X-PETI-DEVICE-KEY": env.PETI_DEVICE_KEY, "Content-Type": "application/json" },
    body: "{}"
  }), env);
  assert.equal(response.status, 200);
  const token = await response.json();
  assert.equal(token.token, "TOKEN_FAKE_ONLY_FOR_TEST_1234567890");

  response = await worker.fetch(new Request("https://worker.test/api/v1/research", {
    method: "POST",
    headers: { "X-PETI-DEVICE-KEY": env.PETI_DEVICE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ query: "pergunta de teste", mode: "deep" })
  }), env);
  assert.equal(response.status, 200);
  const research = await response.json();
  assert.equal(research.answer, "Resumo de teste com fontes.");
  assert.equal(research.citations[0].url, "https://example.com/docs");
  assert(research.queries.includes("pergunta teste"));

  assert(outbound.some(item => item.url.includes("/v1beta/auth_tokens")));
  assert(outbound.some(item => item.url.includes("/v1beta1/projects/petit-test-project/locations/global/interactions")));

  const noLimiter = { ...env };
  delete noLimiter.PETI_LIMITER;
  response = await worker.fetch(new Request("https://worker.test/api/v1/token", {
    method: "POST",
    headers: { "X-PETI-DEVICE-KEY": env.PETI_DEVICE_KEY, "Content-Type": "application/json" },
    body: "{}"
  }), noLimiter);
  assert.equal(response.status, 503);

  response = await worker.fetch(new Request("https://worker.test/api/v1/token", {
    method: "POST",
    headers: { "X-PETI-DEVICE-KEY": "invalid", "Content-Type": "application/json" },
    body: "{}"
  }), env);
  assert.equal(response.status, 401);

  console.log("Worker mock tests: PASS (health, token, research citations, device auth, rate-limit fail-closed).");
} finally {
  globalThis.fetch = originalFetch;
}