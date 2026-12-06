# Instruções do agente — PETIT com AI

## Escopo
Este repositório é dedicado ao projeto PETIT com AI na placa SparkleIoT XH-S3E-AI V1.0 / ESP32-S3-WROOM-N16R8. Não misturar com CARAMELO, BLEU ou Xiaozhi oficial.

O CLAUDE.md fornecido como referência em 06/12/2026 é específico do repositório XIAOZHI-SERVER, dedicado ao servidor Python oficial Xiaozhi. Ele não é a instrução-raiz deste projeto PETIT. Suas boas práticas de preservar projetos e proteger segredos continuam válidas.

## Fonte de verdade
- Baseline: PETI VOICE 1.0.6.
- Fonte viva no Box: Petit gemini/PETI_VOICE_STAGE_02_GEMINI_LIVE/firmware/PETI_VOICE_LIVE/PETI_VOICE_LIVE.ino.
- Box file ID 2634584491164, ETag 4.
- Não usar backups 1.0.4 como baseline.

## Hardware a preservar
- Mic I2S: WS GPIO4, BCLK GPIO5, DIN GPIO6; PCM16 mono 16 kHz.
- Speaker I2S: DOUT GPIO7, BCLK GPIO15, LRCK GPIO16; PCM16 24 kHz em slots de 32 bits.
- Amplificador GPIO17; RGB GPIO48.
- SET/BOOT GPIO0; volume + GPIO40; volume - GPIO39.
- OLED SSD1306 128x64: SDA GPIO41, SCL GPIO42, I2C 0x3C.
- Touch GPIO43 não é PTT na 1.0.6.

## Capacidades já existentes
Tarefas FreeRTOS independentes para captura/reprodução I2S, fila de mic, ring buffer de playback 1 MB em PSRAM, pré-buffer 240 ms, escuta contínua com SET pausa/retoma, volume físico e por voz, get/set/adjust volume, consulta Wi-Fi, LED RGB, OLED/transcrições e diagnóstico. Não reimplementar sem comparação.

## Arquitetura
- Gemini Live gemini-4-live por WSS/TLS direto ESP32-S3 ↔ Google.
- Cloudflare emite token efêmero; não transporta áudio.
- Token Live usa cabeçalho Authorization: Token, apenas em RAM, nunca em URL/log/OLED/NVS.
- Pesquisa separada no Cloudflare via Gemini Enterprise Agent Platform gemini-4-neon + Google Search Grounding.
- Pesquisa em tarefa separada, sem bloquear áudio.
- A ponte Python /peti 1.0.6 continua como rollback até a ligação direta ser validada.

## Segurança
- Nunca versionar peti_secrets.h, .env, .dev.vars, chaves, senhas Wi-Fi, tokens, certificados privados, logs ou ambientes virtuais.
- GEMINI_API_KEY e GEMINI_RESEARCH_API_KEY ficam em Cloudflare Worker Secrets. PETI_DEVICE_KEY é individual por dispositivo e não vai para o Git.
- Não usar setInsecure().
- Function calling com allowlist; sem GPIO arbitrário, shell, OTA ou servo sem validação separada.
- Senhas Wi-Fi são guardadas em Preferences/NVS sem criptografia NVS nesta versão.
- SoftAP usa senha aleatória temporária de 16 caracteres ou senha local forte.
- Não usar erase-all, apagar NVS ou gravar firmware sem compilação aprovada e autorização explícita.

## Desenvolvimento
- Sketch completo, comentários em português, versão/data e changelog.
- Trabalhar em branch própria, sem alterar main.
- Não declarar compilação, flash, áudio ou WSS testados sem evidência.
- Validar token, setup, PCM, tools, pesquisa, Wi-Fi, GoAway e session resumption antes de retirar a ponte Python.

## Códigos do projeto
Aplicar quando invocados: /EXPERT, /CRITIC, /DEEP, /RISK, /CHANCE, /DEVIL, /DECISION, /COMPARE, /ALT3, /PLAN, /REVIEW, /ASK3, /TEACHER, /SOURCE, /RESEARCH, /CHECKLIST, /CANVAS, /VISUAL, /HANDOFF e /NATURAL.