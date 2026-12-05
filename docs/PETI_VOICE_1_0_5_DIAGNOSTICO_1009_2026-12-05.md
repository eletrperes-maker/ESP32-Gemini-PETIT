# PETI VOICE 1.0.5 — Diagnóstico 1009 e correção do fluxo de áudio

**Data:** 05/12/2026  
**Base instalada:** PETI VOICE 1.0.4 na ESP32-S3  
**Tipo da atualização:** hotfix da ponte Python; não exige firmware novo

## Evidência do usuário

Na sessão de 02:35:52, a ponte registrou `ConnectionClosedError` com `close_code=1009` e `sent_code=1009`, além de `audio_frames=52` e `fila_saida=14`. O log também registrou respostas PCM do Gemini com 166.082 e 467.042 bytes.

## Interpretação

A RFC 6455 define 1009 como encerramento por recebimento de uma mensagem grande demais para ser processada. A biblioteca arduinoWebSockets define `WEBSOCKETS_MAX_DATA_SIZE` em 15 KiB para ESP32/ESP8266. A ponte anterior enviava cada bloco `inline_data` do Gemini como uma única mensagem binária. Portanto, um único bloco maior que 15 KiB pode causar o fechamento 1009.

O tamanho máximo individual ainda não estava registrado nos logs anteriores; assim, esse é o diagnóstico mais provável e diretamente compatível com o código 1009, não uma medição histórica do tamanho do bloco que causou a queda.

## Alterações preparadas na 1.0.5

1. Divide cada bloco de áudio do Gemini em mensagens WebSocket binárias independentes de no máximo 8 KiB. A ordem PCM é preservada.
2. Agrupa dois quadros de microfone de 16 ms em blocos de 32 ms antes de chamar o SDK Gemini.
3. Adiciona métricas: tamanho máximo de bloco original, quantidade de pacotes divididos, pico e pendência da fila, tempo máximo de envio, primeiro áudio, duração PCM, janela de streaming e maior intervalo entre blocos.
4. Ajusta a mensagem de log de `audio_end`: o evento também ocorre na suspensão automática do microfone durante o TTS e não representa necessariamente uma pausa manual do usuário.

## Por que agrupar 32 ms

O microfone gera quadros de 16 ms. Dois quadros formam 32 ms, dentro da orientação de 20–40 ms de boas práticas para áudio em tempo real, reduzindo chamadas sem introduzir um buffer grande.

## Arquivo afetado

Somente `server/peti_live_bridge.py`. Firmware 1.0.4, Wi-Fi, credenciais, GPIOs, volume, OLED e LED permanecem inalterados.

## Validação de preparação

- [x] Python `py_compile`.
- [x] Teste do particionador com cargas 0, 1, 8.192, 8.193, 15.360, 166.082 e 467.042 bytes; a concatenação preservou todos os bytes e cada pacote ficou <= 8.192 bytes.
- [x] Integridade do ZIP verificada.
- [ ] Aplicação no computador do usuário.
- [ ] Confirmar que não há novos fechamentos 1009.
- [ ] Confirmar resposta completa sem pausas e retorno automático à escuta.

## Critérios de diagnóstico após aplicação

- Se `stream_wall_s` for muito maior que `audio_s`, a geração/entrega de áudio desde o Gemini está lenta.
- Se `queue_peak`, `queue_pending` ou `send_max_ms` forem altos, há backpressure no envio ao ESP32.
- Se a fila estiver baixa e o envio rápido, mas o áudio ainda falhar, investigar o buffer e o playback I²S no firmware.

A 1.0.5 foi preparada, mas ainda não aplicada nem testada no equipamento.
