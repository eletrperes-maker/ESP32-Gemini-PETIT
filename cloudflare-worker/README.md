# PETIT Token Broker — PETI VOICE 1.1.0

Este Worker candidato amplia o broker que já emitiu tokens. Fazer backup do Worker ativo antes de qualquer implantação. A pesquisa usa uma chave distinta da chave usada pelo Live.

## Rotas
- GET /health
- POST /api/v1/token (aliases /token e /api/token)
- POST /api/v1/research

Todas as rotas POST exigem X-PETI-DEVICE-KEY. O áudio não passa pelo Worker.

## Secrets
Criar como Cloudflare Worker Secrets:
- GEMINI_API_KEY — Gemini Live token broker.
- PETI_DEVICE_KEY — autenticação individual do dispositivo.
- GEMINI_RESEARCH_API_KEY — chave separada para Gemini Enterprise Agent Platform (Express mode).

Para a credencial de pesquisa, criar uma API key associada a uma Service Account com o papel Agent Platform Express User (Beta). Não presumir que a chave Google AI Studio usada para Live é suficiente para a Agent Platform. Definir GOOGLE_CLOUD_PROJECT em vars do Wrangler.

O modelo gemini-4-neon tem acesso condicionado a elegibilidade e região. Confirmar disponibilidade, API e billing no projeto Google Cloud.

## Rate limiting
O binding PETI_LIMITER é obrigatório. Em wrangler.toml, substitua namespace_id por um identificador inteiro exclusivo da sua conta. O Rate Limiting de Workers é aproximado/local por região; não é quota global rígida.

## Implantação
1. Conferir se name aponta para o Worker desejado. Não substituir o Worker em uso sem backup.
2. Configurar os três Secrets e GOOGLE_CLOUD_PROJECT.
3. Definir namespace_id e limite adequados.
4. Fazer backup do código atual do Worker.
5. Executar npx wrangler deploy nesta pasta.
6. Consultar /health e testar /api/v1/token sem registrar o valor do token.
7. Testar /api/v1/research com uma pergunta sem dados pessoais.

## Segurança
- Chaves permanecem nos Worker Secrets.
- Token Live é mantido apenas em RAM pelo dispositivo.
- Respostas usam no-store.
- Não retransmite áudio.
- O código não foi implantado nem chamado com segredos reais nesta entrega.
