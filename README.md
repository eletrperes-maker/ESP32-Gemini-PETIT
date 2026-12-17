# PETIT com AI

## Bloqueio mais recente de compilação

A compilação DNS-only + PERES1 falhou porque havia uma cópia extra `PETI_VOICE_LIVE1512.ino` dentro da pasta do sketch, provocando redefinições. O script executou sem `-Upload` e confirmou que nenhum upload foi feito. A cópia deve ser movida para fora da pasta do sketch antes de nova compilação.

## Estado mais recente — 16/12/2026

O ESP32-S3 conecta ao Wi-Fi, mas a resolução DNS do Worker falha com retorno `-54`. O computador, no teste registrado, resolveu o mesmo hostname e recebeu HTTP 200 em `/health`. Ainda não há prova de falha independente em TCP/TLS, Worker, token ou Gemini porque o DNS da placa não passou.

Foi preparado um firmware de diagnóstico **DNS-only**: registra DNS/gateway, tenta o DNS DHCP e, se falhar, configura temporariamente `1.1.1.1` e `8.8.8.8` no ESP32 e repete a consulta. A compilação para antes de TCP/TLS/HTTPS/token/WSS. **Compilação, upload e teste físico ainda pendentes; a causa raiz não está confirmada.**

Build de diagnóstico atualizado para tentar exclusivamente **PERES1**. Se as credenciais não estiverem salvas na NVS nem configuradas no arquivo privado como PERES1, o portal local será aberto com SSID fixo PERES1 para provisionamento da senha. As demais redes salvas são preservadas. Testes C++ isolados da lógica de seleção e verificações estáticas passaram; compilação Arduino e teste físico ainda pendentes.

Registro da rede PERES1: [seleção Wi-Fi PERES1](docs/REGISTRO_REDE_PERES1_PETI_VOICE_1_1_0_2026-12-16.md).  
Registro detalhado: [Falhas de rede e diagnóstico DNS — 16/12/2026](docs/REGISTRO_TECNICO_FALHAS_DNS_PETI_VOICE_1_1_0_2026-12-16.md).  
Continuidade: [PETI VOICE 1.1.0](docs/REGISTRO_CONTINUIDADE_PETI_VOICE_1_1_0_2026-12-14.md).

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

- [Registro da rede PERES1 — 16/12/2026](docs/REGISTRO_REDE_PERES1_PETI_VOICE_1_1_0_2026-12-16.md)
- [Registro técnico de falhas DNS — 16/12/2026](docs/REGISTRO_TECNICO_FALHAS_DNS_PETI_VOICE_1_1_0_2026-12-16.md)
- [Registro mestre](docs/REGISTRO_MESTRE_PETIT_COM_AI.md)
- [Decisão de arquitetura portátil](docs/DECISAO_ARQUITETURA_PETIT_PORTATIL_WIFI_2026-12-05.md)
- [Diagnóstico de áudio 1.0.0](docs/DIAGNOSTICO_AUDIO_LATENCIA_PETI_VOICE_1_0_0_2026-12-05.md)
- [Diagnóstico do hotfix 1.0.5](docs/PETI_VOICE_1_0_5_DIAGNOSTICO_1009_2026-12-05.md)

Os arquivos completos de firmware e da ponte 1.0.6 foram localizados no Box. Antes de publicá-los no GitHub, é necessária uma revisão de segredos e a inclusão de arquivos de exemplo sem valores reais.
