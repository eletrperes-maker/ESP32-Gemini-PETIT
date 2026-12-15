# PETIT com AI

## Estado mais recente — 14/12/2026

O firmware diagnóstico PETI VOICE 1.1.0 foi gravado na ESP32-S3 pela COM5. O log confirma verificação de hash dos segmentos pelo esptool e reset via RTS. **Ainda não estão confirmados** o token Cloud, a conexão WSS Gemini ou o fluxo de áudio. Próximo passo: Monitor Serial 115200 baud e coleta dos logs HTTPS/TLS de `requestLiveToken()`.

Detalhes: [Registro de continuidade 1.1.0](docs/REGISTRO_CONTINUIDADE_PETI_VOICE_1_1_0_2026-12-14.md).

## Atualização mais recente — 14/12/2026

A compilação Arduino da versão diagnóstica PETI VOICE 1.1.0 foi concluída no PC do projeto. Flash: 1.242.787 / 1.310.720 bytes (94%); variáveis globais: 49.996 bytes. A Arduino CLI 1.6.0 foi localizada no diretório do Arduino IDE e reconhecida após ajuste temporário do PATH no PowerShell.

**Estado pendente:** a gravação desta versão diagnóstica na COM5 ainda não foi confirmada. O sintoma “Buscando token Cloud” persiste como questão em investigação; a próxima etapa é a leitura dos detalhes HTTPS/TLS de `POST /api/v1/token`. Não declarar WSS ou áudio direto aprovados ainda.

Registro detalhado: [Continuidade PETI VOICE 1.1.0 — 14/12/2026](docs/REGISTRO_CONTINUIDADE_PETI_VOICE_1_1_0_2026-12-14.md).

Assistente de voz embarcado com Gemini Live em uma placa SparkleIoT XH-S3E-AI V1.0 / ESP32-S3-WROOM N16R8.

> **Estado em 05/12/2026:** a versão de trabalho instalada é **PETI VOICE 1.0.6**, usando uma ponte Python local. O Worker Cloudflare `petit-token-broker` está configurado e o usuário informou emissão bem-sucedida de token efêmero para `gemini-4-live` em `v1beta`. **A ligação WSS direta do ESP32 ao Gemini ainda não foi implementada.** A próxima versão-alvo é PETI VOICE 1.1.0.

## Objetivo

Fazer a PETIT funcionar em redes Wi-Fi diferentes sem depender do PC pessoal. O ESP32 deve obter um token efêmero por HTTPS no Cloudflare Worker e conectar-se diretamente à Gemini Live API por WSS/TLS. O Worker emite a credencial; não retransmite o áudio.

## Hardware

- ESP32-S3-WROOM N16R8: 16 MB Flash / 8 MB PSRAM.
- Microfone I²S: WS GPIO4, BCLK GPIO5, DIN GPIO6; PCM16 16 kHz.
- Alto-falante I²S: DOUT GPIO7, BCLK GPIO15, LRCK GPIO16; PCM16 24 kHz.
- Amplificador: GPIO17.
- LED RGB: GPIO48.
- SET/BOOT: GPIO0 — pausa/retoma escuta.
- Volume + GPIO40; volume − GPIO39.
- OLED SSD1306 128x64: SDA GPIO41, SCL GPIO42, endereço 0x3C.
- Touch GPIO43 sem função de PTT na versão 1.0.6.

## Estado atual — 1.0.6

### Arquitetura em uso

1. ESP32 captura áudio PCM16 a 16 kHz.
2. O ESP32 conecta-se à ponte Python local em `/peti`.
3. A ponte lê `GEMINI_API_KEY` e `PETI_DEVICE_KEY` do ambiente local e comunica-se com Gemini Live usando `google-genai`, API `v1beta`.
4. A ponte envia o áudio de resposta ao ESP32 em blocos limitados de até 8 KiB.
5. O firmware reproduz PCM16 a 24 kHz pelo I²S.

A inspeção do código 1.0.6 confirma que o firmware ainda usa o host/porta local definidos em `peti_secrets.h`; ele ainda não usa Cloudflare nem WSS direto para o Gemini.

### Validações relatadas

- [x] PETI VOICE 1.0.6 compilado e carregado na placa.
- [x] Controles de volume por voz e consulta de Wi-Fi confirmados nos testes relatados.
- [x] Worker Cloudflare criado, com Secrets `GEMINI_API_KEY` e `PETI_DEVICE_KEY`.
- [x] Usuário informou token Gemini emitido com sucesso; modelo `gemini-4-live`, API `v1beta`.
- [ ] ESP32 conectado diretamente à Gemini Live API.
- [ ] Conversa de voz completa validada sem ponte local.
- [ ] Portal SoftAP e múltiplas redes Wi-Fi.
- [ ] GoAway, renovação de token e session resumption no firmware.
- [ ] Testes sem PC em redes diferentes.

## Próxima versão-alvo — PETI VOICE 1.1.0

Ver o plano detalhado em [PETI VOICE 1.1.0 — Plano e registro](docs/PETI_VOICE_1_1_0_PLANO_E_REGISTRO_2026-12-05.md).

Fases: validar o broker; testar o protocolo WebSocket com token efêmero; implementar o cliente WSS/TLS no ESP32; integrar áudio PCM16/Base64 e reprodução; implementar reconexão e session resumption; provisionar Wi-Fi por SoftAP; testar em duas ou mais redes; retirar a ponte somente após a aceitação.

## Segurança

- `GEMINI_API_KEY` permanece como Secret no Cloudflare Worker.
- `PETI_DEVICE_KEY` é uma credencial distinta para autenticar o dispositivo.
- Nunca versionar `.env`, `peti_secrets.h`, senhas Wi-Fi, chaves ou tokens reais.
- Não imprimir tokens ou segredos nos logs ou na OLED.
- Usar validação TLS; não usar `tls.setInsecure()` na versão permanente.
- A ponte Python continua como fallback até o cliente direto passar nos testes.

## Ambiente de desenvolvimento

- Windows; Arduino CLI 1.6.0.
- ESP32 Arduino Core 3.3.12.
- ArduinoJson 7.4.3.
- FQBN `esp32:esp32:esp32s3`.
- Flash 16M; PSRAM OPI.
- Porta de teste: COM5; Serial: 115200 baud.

## Separação de projetos

PETIT é independente de CARAMELO, XiaoZhi oficial e BLEU. A evolução deve preservar as funções existentes, registrar versão/data, incluir código completo, validar antes de avançar e não gravar firmware sem autorização explícita para aquela versão.

## Histórico e documentos

- [Registro mestre](docs/REGISTRO_MESTRE_PETIT_COM_AI.md)
- [Decisão de arquitetura portátil](docs/DECISAO_ARQUITETURA_PETIT_PORTATIL_WIFI_2026-12-05.md)
- [Diagnóstico de áudio 1.0.0](docs/DIAGNOSTICO_AUDIO_LATENCIA_PETI_VOICE_1_0_0_2026-12-05.md)
- [Diagnóstico do hotfix 1.0.5](docs/PETI_VOICE_1_0_5_DIAGNOSTICO_1009_2026-12-05.md)

Os arquivos completos de firmware e da ponte 1.0.6 foram localizados no Box. Antes de publicá-los no GitHub, é necessária uma revisão de segredos e a inclusão de arquivos de exemplo sem valores reais.
