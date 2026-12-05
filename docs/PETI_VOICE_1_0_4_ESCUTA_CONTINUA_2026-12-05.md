# PETI VOICE 1.0.4 — Escuta contínua e pausa pelo SET

**Data:** 05/12/2026  
**Projeto:** PETIT com AI  
**Base de hardware:** SparkleIoT XH-S3E-AI V1.0 / ESP32-S3-WROOM N16R8

## Resultados comunicados pelo usuário na 1.0.3

| Recurso | Resultado |
|---|---|
| Conexão Gemini | OK |
| Resposta de voz completa | Ainda não testada |
| Botão de escuta | Comportamento de pausa ao apertar; alteração solicitada |
| Volume +/− | OK |
| LED | OK |
| OLED | OK |

## Requisito novo

A PETIT deve iniciar em escuta contínua assim que a conexão com o Gemini Live estiver pronta. O usuário não deve precisar pressionar o touch para cada frase. O botão SET/BOOT alterna entre PAUSADA e ESCUTANDO.

## Implementação preparada

- Microfone transmite blocos PCM contínuos enquanto a escuta está habilitada.
- VAD automático do Gemini Live fica explicitamente habilitado. O modelo detecta o fim da fala sem depender de PTT ou audio_stream_end a cada frase.
- SET/BOOT GPIO0 alterna pausa e retomada.
- Touch GPIO43 fica sem função PTT nesta versão.
- Durante a fala da PETIT, o uplink do microfone é suspenso para evitar realimentação do alto-falante; após o playback terminar, o firmware reabre automaticamente a escuta.
- O firmware envia audio_stream_end quando pausa ou suspende o microfone, para liberar áudio eventualmente armazenado pelo VAD.
- A tarefa de playback deixa de ficar presa em FALANDO se receber tts_end sem blocos PCM.

## Controles preservados

- SET/BOOT: GPIO0.
- Volume +: GPIO40; volume −: GPIO39.
- LED RGB: GPIO48.
- OLED SSD1306: SDA GPIO41, SCL GPIO42, I²C 0x3C.
- Microfone I²S: WS 4, BCLK 5, DIN 6.
- Alto-falante I²S: DOUT 7, BCLK 15, LRCK 16.
- Amplificador: GPIO17.

GPIO0 também é BOOT: não manter pressionado durante energização/reset.

## Aplicação

O pacote ZIP PETI_VOICE_1_0_4_ESCUTA_CONTINUA foi entregue nesta conversa. O atualizador procura o ZIP em Downloads ou na pasta do projeto, faz backup do firmware, ponte e script de compilação, preserva server/.env e peti_secrets.h, aplica os arquivos e valida sintaxe Python.

## Validação

- [x] Sintaxe Python validada por py_compile.
- [x] Regras estáticas de escuta contínua, pausa/retomada, retomada automática e VAD conferidas.
- [x] Integridade do ZIP verificada.
- [ ] Compilação Arduino.
- [ ] Upload na COM5.
- [ ] Teste de reconhecimento e resposta por voz completos.
- [ ] Teste de SET para pausar/retomar.
- [ ] Confirmar escuta retomada após cada resposta.

A 1.0.4 permanece PREPARADA, não aprovada, até os testes no hardware.
