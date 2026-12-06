# PETIT — instruções para agentes

Escopo: firmware PETIT com AI na SparkleIoT XH-S3E-AI V1.0 / ESP32-S3-WROOM-N16R8. Não misturar com CARAMELO, BLEU ou Xiaozhi oficial.

## CLAUDE.md fornecido em 06/12/2026
O arquivo recebido identifica o repositório XIAOZHI-SERVER e limita seu escopo ao servidor Python em main/xiaozhi-server. Ele proíbe alterações no firmware e nos projetos PETIT/CARAMELO/BLEU/Xiaozhi oficial. Portanto, não é a instrução-raiz do repositório PETIT. Suas regras de preservar projetos, não expor secrets e não fazer operações destrutivas continuam sendo boas práticas.

## Fonte de verdade
Baseline vivo localizado no Box em 06/12/2026: Petit gemini/PETI_VOICE_STAGE_02_GEMINI_LIVE/firmware/PETI_VOICE_LIVE.ino, Box ID 2634584491164, ETag 4, cabeçalho 1.0.6 — CONTROLES POR VOZ + DIAGNÓSTICO WI-FI. Não usar o backup antigo 1.0.4 como base.

Hardware:
- ESP32-S3-WROOM-N16R8; 16 MB Flash, 8 MB PSRAM.
- Mic I2S: WS 4, BCLK 5, DIN 6; PCM mono 16 kHz/16 bits.
- Speaker I2S: DOUT 7, BCLK 15, LRCK 16; PCM mono 24 kHz/16 bits em slots 32 bits.
- Amplificador 17; RGB 48; SET/BOOT 0; volume + 40; volume - 39.
- OLED SSD1306 128x64: SDA 41, SCL 42, I2C 0x3C.
- Touch GPIO43 não usado pela 1.0.6; não atribuir função sem validar hardware.

A 1.0.6 já contém tarefas FreeRTOS de áudio, fila de mic, buffer playback 1 MB PSRAM, controles físicos, set/adjust/get volume por voz, consulta Wi-Fi, RGB e OLED. Preservar.

## Regras
1. Inspecionar o sketch completo e apontar caminhos/evidências antes de alterar.
2. Entregar arquivos completos, comentários em português, versão/data e changelog.
3. Manter alterações pequenas, reversíveis, em branch própria.
4. Preservar a ponte Python /peti como fallback até validar WSS e áudio físico.
5. Nunca incluir peti_secrets.h, .env, Gemini API keys, PETI_DEVICE_KEY, tokens Live, senhas Wi-Fi, certificados privados ou logs nos commits.
6. GEMINI_API_KEY fica no Cloudflare Worker. PETI_DEVICE_KEY no secret Worker e arquivo local não versionado.
7. Token Live apenas em RAM; nunca Serial, OLED, NVS, arquivo, Box ou GitHub.
8. Não usar TLS insecure. Validar certificado com trust bundle atualizado.
9. Áudio segue diretamente ESP32-S3 ↔ Gemini Live; Cloudflare só autentica e executa pesquisa sob demanda.
10. Function calls precisam de allowlist e validação dos argumentos. Nunca liberar GPIO arbitrário, shell ou acesso irrestrito.
11. Servo não é capacidade validada; não disponibilizar até documentar alimentação, pinagem, limites e segurança mecânica.
12. Não declarar compilado/testado/gravado sem evidência. Não apagar NVS, bootloader ou firmware nem gravar COM5 sem autorização explícita.

## Códigos do projeto
Aplicar quando invocados: /EXPERT, /CRITIC, /DEEP, /RISK, /CHANCE, /DEVIL, /DECISION, /COMPARE, /ALT3, /PLAN, /REVIEW, /ASK3, /TEACHER, /SOURCE, /RESEARCH, /CHECKLIST, /CANVAS, /VISUAL, /HANDOFF, /NATURAL.

## Validação obrigatória
Worker/contratos → compilação no ambiente real → WSS/TLS → setup Live → mic 16 kHz → speaker 24 kHz → skills/function calls → Wi-Fi failover → GoAway/session resumption → áudio físico. Não retirar a ponte Python antes da aprovação.