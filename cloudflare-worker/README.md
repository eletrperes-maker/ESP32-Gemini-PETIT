# PETIT AI Edge — Worker candidato 1.1.0

Este Worker é um serviço candidato separado. Não substituir nem desativar o petit-token-broker existente que já emitiu token com sucesso.

## Rotas
- GET /health
- POST /api/v1/token
- POST /api/v1/research

## Secrets
Criar como Worker Secrets, nunca no código:
- GEMINI_API_KEY
- PETI_DEVICE_KEY

Com Wrangler:
~~~~
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put PETI_DEVICE_KEY
~~~~

## Deploy isolado
1. Confirmar name e trocar namespace_id em wrangler.toml por inteiro exclusivo da conta.
2. Executar nesta pasta:
~~~~
npx wrangler deploy
~~~~
3. Guardar a URL gerada no arquivo local peti_secrets.h; não commitar.
4. Verificar /health. Testar token sem guardar o corpo em logs.

## Pesquisa
POST /api/v1/research recebe {query, mode:"quick"|"deep"} e usa gemini-4-neon + google_search. Devolve answer, queries e citations.

Google Search Grounding pode executar múltiplas consultas por pergunta e cada query individual pode gerar cobrança. Acompanhar faturamento do Google AI. O rate limit padrão Workers é aproximado por região; quota global rígida requer Durable Objects.

O código não foi implantado na conta Cloudflare nem chamado com API key real nesta entrega.