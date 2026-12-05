# PETI VOICE 1.0.3 — estabilidade e interface física

**Data:** 05/12/2026  
**Projeto:** PETIT com AI  
**Hardware de referência:** SparkleIoT XH-S3E-AI V1.0 / ESP32-S3-WROOM N16R8

## Evidências da 1.0.2

Os registros fornecidos após a aplicação da 1.0.2 mostram sessões Gemini autenticadas e quadros de áudio de resposta encaminhados ao ESP32. Foram observadas sessões encerradas e restabelecidas repetidamente. Como o servidor ainda não registrava close code/reason, a origem exata do encerramento ficou pendente.

## Correções preparadas na 1.0.3

- Heartbeat WebSocket no ESP32 alterado de 15 s / timeout 3 s / duas falhas para 30 s / timeout 15 s / três falhas.
- Keepalive do servidor Python configurado em 30 s / timeout 45 s.
- Log do servidor passa a registrar código e motivo do fechamento, duração da sessão, quadros enviados e tamanhos das filas.
- Firmware registra motivo de reset e eventos de desconexão Wi-Fi.
- Mantém a recepção por turnos do Gemini Live introduzida na 1.0.2.

## Interface física recuperada da documentação original da XH-S3E-AI

| Recurso | GPIO | Função preparada |
|---|---:|---|
| Touch / PTT | 43 | Manter pressionado para escutar; soltar para finalizar áudio |
| SET / BOOT | 0 | Clique curto habilita/pausa escuta por toque |
| Volume + | 40 | Clique +10; pressão longa 100% |
| Volume - | 39 | Clique -10; pressão longa 0% |
| LED RGB | 48 | Estados de conexão, escuta, fala, pausa e erro |
| OLED SSD1306 | SDA 41 / SCL 42 | 128x64, I²C 0x3C; mostra estado, volume, transcrição e resposta |

**Atenção:** GPIO0 também é o pino BOOT. Não manter o botão pressionado durante reset/energização.

## Sequenciamento do áudio PTT

O firmware mantém quadros PCM numa fila. Após soltar o PTT, termina de enviar os quadros binários pendentes e então envia o marcador audio_end. A ponte insere o marcador na mesma fila de entrada e chama session.send_realtime_input(audio_stream_end=True) somente depois de encaminhar os quadros anteriores ao Gemini.

## Arquivos do pacote

A atualização 1.0.3 foi preparada como pacote ZIP distribuído nesta conversa. O pacote contém firmware completo, ponte Python, script de aplicação com backup, script de compilação/upload, pinagem e instruções.

## Estado de validação

- [x] Sintaxe Python validada com py_compile.
- [x] Estrutura e integridade do ZIP verificadas.
- [x] Mapeamento de GPIO confrontado com config.h e xh_s3e_ai.cc arquivados no Box.
- [x] Marcador audio_stream_end confirmado na API atual do SDK google-genai.
- [ ] Compilação Arduino da 1.0.3.
- [ ] Upload na COM5.
- [ ] Validação física de PTT, volume, LED e OLED.
- [ ] Confirmar que as desconexões cessaram e que histórias longas terminam sem cortes.

**Não declarar a 1.0.3 aprovada até completar os testes pendentes.** A alteração de heartbeat é uma correção de tolerância; a causa original das desconexões será confirmada pelos novos close codes, logs Wi-Fi e motivo de reset.
