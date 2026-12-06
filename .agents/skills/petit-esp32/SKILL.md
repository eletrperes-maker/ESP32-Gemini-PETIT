---
name: petit-esp32
version: 1.0.0
description: Desenvolver e revisar o PETIT ESP32-S3 preservando hardware, áudio, rede e segurança.
---

# Skill PETIT ESP32

Use somente no projeto PETIT com AI para XH-S3E-AI V1.0 / ESP32-S3-WROOM-N16R8.

## Antes de editar
Leia AGENTS.md e o sketch 1.0.6 completo. A fonte mais recente encontrada no Box é o arquivo ID 2634584491164, ETag 4. Backups anteriores traziam 1.0.4 e não devem substituir o baseline vivo.

## Capacidades já existentes na 1.0.6
- Captura e playback I2S em tarefas FreeRTOS.
- Fila do microfone e buffer playback de 1 MB na PSRAM.
- Botão SET/BOOT pausa/retoma escuta; volume físico +/-.
- set_volume, adjust_volume, get_volume e get_wifi_status por voz.
- set_led, OLED, transcrições e diagnóstico de conectividade.

Não reimplementar nem remover sem comparar comportamento.

## Arquitetura 1.1.0
- Gemini Live gemini-4-live para conversa por voz, em WSS/TLS direto ESP32 ↔ Google.
- Cloudflare Worker para emitir token efêmero e atender pesquisa web.
- Gemini gemini-4-neon com Google Search Grounding para pesquisa aprofundada, em rota independente da conversa.
- Manter a ponte Python /peti como fallback.

## Protocolo
- API v1beta; token Live limitado e de curta duração.
- Endpoint WebSocket BidiGenerateContentConstrained; setup é a primeira mensagem.
- Entrada: PCM16 LE mono 16 kHz, MIME audio/pcm;rate=16000.
- Saída: serverContent.modelTurn.parts[].inlineData.data Base64; conferir MIME e decodificar para o ring buffer.
- Tratar transcrições, toolCall/toolResponse, GoAway, sessionResumptionUpdate, turnComplete e desconexões.
- Guardar handle de retomada em RAM; nunca registrar token em log.

## Wi-Fi
- ESP32-S3: Wi-Fi 2,4 GHz 802.11 b/g/n; não anunciar 5 GHz nativo.
- Implementar várias redes 2,4 GHz em NVS, seleção/failover e reconexão não bloqueante.
- SoftAP de configuração temporário com senha forte; encerrá-lo após provisionamento/timeout.
- Nunca transmitir credenciais Wi-Fi para o modelo.

## Pesquisa
Encaminhar apenas query/mode ao Worker /api/v1/research. Devolver resposta e citações reais; não fabricar fontes. Pesquisa profunda pode executar diversas buscas e gerar custos. Não bloquear o loop de áudio: usar tarefa separada/fila e devolver function response no loop de rede.

## Segurança
Allowlist inicial: volume, LED, status Wi-Fi, diagnóstico e pesquisa. Não liberar GPIO arbitrário, shell, OTA ou servo sem guardas/confirmacões. Segredos nunca em Git/Box. Não usar TLS setInsecure.

## Transporte
A biblioteca ArduinoWebSockets do baseline limita frame a 15 KiB por padrão e aloca o payload inteiro. Avaliar tamanho de frames JSON/Base64, heap e fragmentação; não aumentar limite sem medição. Para payload fragmentado, considerar cliente ESP-IDF WebSocket com bundle TLS.

## Entrega
Sketch completo e exemplo de secrets sem valores reais. Compilação deve ocorrer com o mesmo core, placa e bibliotecas do usuário. Sem teste físico não declarar áudio, WSS ou COM5 validados.