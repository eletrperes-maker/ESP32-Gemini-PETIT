# PETIT 1.1.0 — arquitetura proposta

Data: 06/12/2026  
Estado: documentação e Worker candidato; firmware direto ainda não compilado nem validado em hardware.

## Baseline
A fonte viva localizada no Box é PETI_VOICE_LIVE.ino, Box ID 2634584491164, ETag 4, cabeçalho 1.0.6. O backup antigo tinha 1.0.4; não utilizá-lo como baseline.

A 1.0.6 já contém captura/reprodução I2S em tarefas FreeRTOS, fila de mic, buffer playback de 1 MB em PSRAM, botões, volume por voz, consulta Wi-Fi, RGB e OLED. A ponte Python local ainda atende /peti e deve permanecer como fallback.

## Arquitetura
- Firmware: estado local, I2S, FreeRTOS, OLED, RGB, botões, Wi-Fi e execução limitada de skills.
- Gemini Live gemini-4-live: conversa bidirecional e áudio; WSS/TLS direto entre ESP32 e Google.
- Cloudflare Worker: autenticação e token efêmero; pesquisa web sob demanda. Não retransmitir áudio.
- Gemini Research gemini-4-neon: pesquisa textual via Google Search Grounding e citações.
- Ponte Python: fallback até aprovação do caminho direto.

## Dois modelos, duas tarefas
gemini-4-live permanece na conversa por voz para baixa latência. gemini-4-neon roda a pesquisa em endpoint separado, numa tarefa que não bloqueia áudio. O resultado volta ao modelo Live como resposta da função.

## Contrato do Worker
POST /api/v1/token:
- Header X-PETI-DEVICE-KEY.
- Resposta: {ok, token, expireTime, newSessionExpireTime, model}.
- Token deve ficar apenas em RAM.

POST /api/v1/research:
- Header X-PETI-DEVICE-KEY.
- JSON {query, mode:"quick"|"deep"}.
- Resposta {ok, model, mode, answer, queries, citations, generatedAt}.

GET /health não expõe secrets.

## Wi-Fi portátil
Adicionar várias redes 2,4 GHz em NVS, seleção/failover, reconexão não bloqueante e SoftAP temporário com senha forte para provisionamento. Encerrar portal após configuração/timeout. Não enviar senhas ao Gemini. ESP32-S3 suporta Wi-Fi 2,4 GHz 802.11 b/g/n; não anunciar 5 GHz nativo.

## Gemini Live
- API v1beta, modelo gemini-4-live.
- Token efêmero e endpoint BidiGenerateContentConstrained.
- Primeira mensagem: setup.
- Entrada: PCM16 little-endian mono 16 kHz, MIME audio/pcm;rate=16000.
- Saída: serverContent.modelTurn.parts[].inlineData.data, Base64; validar MIME antes de decodificar.
- Tratar transcrições, toolCall/toolResponse, GoAway e sessionResumptionUpdate.
- Handle de retomada somente em RAM; nunca registrar token em logs.
- Rever limite padrão de 15 KiB por frame e alocação de payload da biblioteca ArduinoWebSockets. Testar heap, frames grandes e fragmentação. Para mensagens fragmentadas, considerar cliente ESP-IDF WebSocket com CA bundle.
- TLS precisa validar cadeia de certificados; não usar setInsecure nem presumir uma cadeia Google estática.

## Skills
Já existentes: voz, volume, estado Wi-Fi, LED e OLED. Próximas: wifi_network_manager, research_web, device_status, session_recovery, display_expression. Servo não está validado e fica fora da allowlist.

## Segurança e custo
GEMINI_API_KEY somente no secret do Worker; PETI_DEVICE_KEY em arquivo local não versionado e secret do Worker; token Live em RAM; nada disso em Box/GitHub/Serial/OLED. Function calls somente por allowlist, sem GPIO arbitrário ou shell. Google Search pode executar várias consultas por pedido e gerar custo por consulta. Rate Limiting padrão Workers é aproximado e por região; quotas globais estritas exigem Durable Objects.

## Ordem
1. Preservar 1.0.6 e ponte Python.
2. Implantar Worker candidato separado, sem sobrescrever o atual.
3. Validar contrato de token e pesquisa.
4. Implementar e compilar WSS/TLS em branch candidata.
5. Validar setup Live, mic, playback, skills, Wi-Fi e retomada em placa.
6. Só então alterar o caminho padrão; manter Python como rollback.

## Fontes
- https://ai.google.dev/gemini-api/docs/live-api/get-started-websocket
- https://ai.google.dev/gemini-api/docs/live-api/ephemeral-tokens
- https://ai.google.dev/gemini-api/docs/live-api/session-management
- https://ai.google.dev/gemini-api/docs/models/gemini-4-live
- https://ai.google.dev/gemini-api/docs/models/gemini-4-neon
- https://ai.google.dev/gemini-api/docs/google-search
- https://docs.espressif.com/projects/arduino-esp32/en/latest/libraries/wifi.html
- https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/protocols/esp_crt_bundle.html
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/

Esta entrega não é firmware 1.1.0 compilado ou gravado. Não há acesso à COM5 nem ao ambiente Arduino/ESP-IDF local do usuário nesta tarefa.