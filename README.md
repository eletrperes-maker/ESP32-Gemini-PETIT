# PETIT com AI

Projeto de assistente de voz com inteligência artificial usando Gemini e uma placa ESP32-S3.

> **Estado em 05/12/2026:** PETI VOICE 1.0.0 foi carregado e conectou ao Gemini Live, mas apresentou áudio picotado e latência de 5–10 segundos. A revisão corretiva **PETI VOICE 1.0.1** foi preparada com tarefas separadas, buffer PSRAM e saída I²S alinhada ao caminho XiaoZhi da XH-S3E-AI. A compilação Arduino e o teste físico da 1.0.1 ainda estão pendentes.

## Objetivo

Construir um dispositivo embarcado capaz de captar voz, comunicar-se com o Gemini por meio de uma ponte local no computador, reproduzir áudio de resposta e executar comandos locais autorizados, como controlar o LED RGB integrado.

## Hardware de referência

- Placa: SparkleIoT XH-S3E-AI V1.0 (ESP32-S3-WROOM N16R8; confirmar revisão física da placa).
- Flash: 16 MB.
- PSRAM: 8 MB.
- Microfone I²S: WS GPIO4, BCLK GPIO5, DIN GPIO6.
- Áudio / alto-falante I²S: DOUT GPIO7, BCLK GPIO15, LRCK GPIO16.
- Habilitação do amplificador: GPIO17.
- LED RGB: GPIO48.
- Touch: GPIO43 (ainda não validado).
- OLED: SDA GPIO41, SCL GPIO42.

## Arquitetura atual

1. ESP32-S3 captura áudio PCM16 a 16 kHz pelo microfone I²S.
2. O dispositivo envia áudio por WebSocket a uma ponte Python executada em um computador na rede local.
3. A ponte mantém a chave Gemini no computador e conecta-se ao Gemini Live.
4. O áudio de resposta PCM16 a 24 kHz retorna ao ESP32 para reprodução pelo I²S.
5. Chamadas de ferramenta autorizadas podem controlar o LED RGB, limitadas a branco, vermelho, verde, azul e desligado.

A ponte local usa uma chave de dispositivo independente da chave Gemini. A chave Gemini não deve ser gravada no firmware.

## Estado validado

- [x] Firmware de teste de GPIO/texto compilado, carregado e testado no dispositivo.
- [x] LED RGB no GPIO48 respondeu aos comandos de cor testados.
- [x] Firmware de teste de microfone I²S compilado, carregado e produziu amostras não nulas.
- [x] PETI VOICE 1.0.0 compilado e carregado na ESP32-S3.
- [x] Wi-Fi e WebSocket local conectados em 05/12/2026.
- [x] Dispositivo autenticado na ponte Python.
- [x] Sessão com o modelo Gemini Live configurado como `gemini-4-live` estabelecida.
- [ ] WAV de resposta do Gemini gravado e validado no computador.
- [ ] Áudio reproduzido no alto-falante com qualidade inteligível e sem cortes.
- [ ] Latência medida separadamente por etapa.
- [ ] Corrigir buffer, escalonamento de tarefas e escrita I²S.
- [ ] Validar chamadas de ferramenta para controle do LED.
- [ ] Validar OLED e touch separadamente.

## PETI VOICE 1.0.1 — correção inicial preparada

O pacote de atualização foi preparado nesta etapa. O link de download será compartilhado diretamente nesta conversa; a compilação Arduino e o teste físico ainda estão pendentes.

Principais alterações preparadas:
- captura I²S em tarefa FreeRTOS própria;
- playback em tarefa FreeRTOS própria;
- buffer de 1 MB na PSRAM e pré-buffer de 240 ms;
- saída mono em slot I²S de 32 bits com amostras PCM16 alinhadas, mantendo 24 kHz;
- telemetria de overflow, underrun, erros/parciais I²S e perdas da fila de microfone;
- filas limitadas independentes na ponte Python.

A atualização preserva GPIOs e arquivos locais `.env` e `peti_secrets.h`. O código Python passou por verificação de sintaxe; **a compilação Arduino e o upload da 1.0.1 ainda não foram confirmados**.

## Problema de áudio em investigação

O teste funcional apresentou latência relatada de 5–10 segundos e áudio de resposta picotado/ininteligível.

A análise estática de `PETI_VOICE_LIVE.ino` e `peti_live_bridge.py` identificou pontos de risco concretos:

1. `sendMicrophoneFrame()` realiza leitura I²S com espera de até 25 ms dentro do mesmo `loop()` que executa `webSocket.loop()` e `pumpSpeaker()`.
2. A leitura do microfone continua sendo feita e descartada durante a fala do PETI, mantendo o bloqueio do loop.
3. O buffer de saída tem 32.768 bytes (aproximadamente 0,68 s de PCM mono 24 kHz/16-bit) e não possui pré-buffer mínimo antes de iniciar a reprodução.
4. Se um bloco recebido não couber, o bloco inteiro é descartado.
5. A escrita I²S usa timeout zero; falhas e underruns não são medidos.
6. A ponte Python envia cada bloco dentro da tarefa que lê o Gemini, sem fila independente de saída para o ESP32.

Esses achados tornam a coordenação do áudio a principal hipótese técnica. A origem final dos cortes ainda precisa ser isolada por WAV e telemetria. O formato PCM de saída do Gemini é 24 kHz/16-bit; não alterar a taxa ou duplicar canais sem teste físico.

**Relatório completo:** [Diagnóstico de latência e áudio picotado — PETI VOICE 1.0.0](docs/DIAGNOSTICO_AUDIO_LATENCIA_PETI_VOICE_1_0_0_2026-12-05.md).

## Plano de correção

1. Gravar em WAV a saída do Gemini na ponte, antes do WebSocket, e ouvir no computador.
2. Separar captura, rede e reprodução em tarefas independentes no ESP32.
3. Usar fila limitada e buffer de playback com pré-carregamento medido; avaliar PSRAM.
4. Tratar escritas parciais, timeout e erros do I²S; medir underrun e overflow separadamente.
5. Desacoplar a leitura Gemini e o envio WebSocket com filas assíncronas limitadas.
6. Validar slot/alinhamento I²S com o amplificador XH-S3E-AI a 24 kHz, preservando os GPIOs.
7. Medir fim da fala, primeiro áudio do Gemini, primeiro bloco enviado ao ESP32 e primeira amostra no I²S.

## Ambiente de desenvolvimento conhecido

- Windows.
- Arduino IDE instalado em `C:\Program Files\Arduino IDE`.
- Arduino CLI 1.6.0.
- ESP32 Arduino Core 3.3.12.
- ArduinoJson 7.4.3.
- FQBN: `esp32:esp32:esp32s3`.
- Opções de placa usadas: `UploadSpeed=921600,USBMode=hwcdc,CDCOnBoot=cdc,FlashSize=16M,FlashMode=qio,PSRAM=opi`.
- Porta serial usada nos testes: COM5.
- Monitor serial: 115200 baud.
- Diretório local de trabalho registrado: `C:\Users\eletr\Box\Petit gemini`.

## Segurança

- Nunca versionar `.env`, `peti_secrets.h`, chaves de API, senhas Wi-Fi ou chaves de dispositivo.
- Manter a ponte WebSocket acessível somente na rede privada confiável.
- Não configurar encaminhamento da porta da ponte para a internet.
- Não imprimir segredos nos logs.
- Não usar `tls.setInsecure()` em versão permanente.

## Etapas registradas

- **Etapa 01 — Teste de microfone:** captura I²S verificada por amostras reais não nulas.
- **Etapa 02 — PETI VOICE / Gemini Live:** conexão, autenticação e sessão Live confirmadas; qualidade de áudio pendente e sob diagnóstico.

## Regra de evolução

Manter este projeto independente de CARAMELO, Xiaozhi oficial e BLEU. Toda mudança deve preservar funcionalidades existentes, registrar versão/data, incluir código completo quando aplicável e ser validada antes de avançar. Não carregar firmware no dispositivo sem autorização explícita para aquela versão.


## PETI VOICE 1.0.3 — estabilidade e interface física (05/12/2026)

A 1.0.2 foi aplicada na ponte Python. Os logs seguintes mostraram sessões autenticadas e áudio chegando ao ESP32 (audio_frames de 11 a 29 em sessões registradas), mas com desconexões e reconexões repetidas. A causa exata ainda não estava identificada, pois faltavam logs de close code/reason e eventos de Wi-Fi/reset.

A 1.0.3 foi preparada com heartbeat WebSocket mais tolerante, keepalive ampliado na ponte, diagnóstico de fechamento, captura PTT no GPIO43 com marcador audio_stream_end, botão SET/BOOT GPIO0 para habilitar/pausar escuta, volume nos GPIOs 40/39, LED de estado GPIO48 e OLED SSD1306 128x64 nos GPIOs 41/42.

A pinagem foi recuperada de config.h e xh_s3e_ai.cc da adaptação original da XH-S3E-AI. O pacote completo foi entregue nesta conversa. **A compilação Arduino, upload e validação física da 1.0.3 ainda estão pendentes.** Consulte docs/PETI_VOICE_1_0_3_ESTABILIDADE_INTERFACE_2026-12-05.md.


## PETI VOICE 1.0.4 — escuta contínua (05/12/2026)

A validação do usuário na 1.0.3 confirmou conexão com o Gemini, volume +/−, LED e OLED operacionais. A resposta de voz completa ainda não foi testada. O usuário relatou que o controle de escuta ficou em pausa ao apertar e pediu modo de escuta permanente, com botão apenas para pausar.

A 1.0.4 foi preparada com:
- captura e envio contínuo de áudio PCM enquanto a escuta estiver habilitada;
- VAD automático do Gemini Live explicitamente habilitado para determinar o fim de cada fala;
- botão SET/BOOT GPIO0 alternando entre PAUSADA e ESCUTANDO;
- touch GPIO43 sem função de PTT nesta versão;
- pausa do uplink enquanto a PETIT reproduz áudio, para evitar realimentação acústica, com retomada automática após o playback;
- envio de audio_stream_end ao pausar o microfone ou suspender o uplink para a resposta;
- recuperação do estado caso o servidor finalize um turno TTS sem enviar blocos de áudio.

A taxa e pinagem de áudio, volume, LED, OLED, credenciais locais e demais GPIOs são preservados. O pacote de atualização procura o ZIP automaticamente em Downloads no bloco de PowerShell fornecido.

**Validação da preparação:** sintaxe Python aprovada por py_compile, verificações estáticas das regras de escuta e controles aprovadas e integridade do ZIP aprovada. **Pendente:** compilação Arduino, upload na COM5 e teste real de fala contínua/retomada no equipamento. O microfone não fica enviando áudio enquanto a PETIT fala; a escuta volta automaticamente ao terminar a resposta. 


## Requisito de portabilidade aprovado — 05/12/2026

O usuário definiu que a PETIT deve funcionar em qualquer local com Wi-Fi e internet, sem depender do PC pessoal ou da rede doméstica.

### Arquitetura-alvo
- ESP32-S3 conectado diretamente à Gemini Live API por WSS/TLS.
- Áudio enviado diretamente à Gemini, sem relay local nem proxy de áudio na nuvem.
- Backend cloud mínimo autentica cada dispositivo e emite tokens efêmeros; chave permanente Gemini fica apenas no backend.
- Provisionamento Wi-Fi por SoftAP + portal web, guardando redes conhecidas para uso em locais diferentes.
- Token efêmero renovável e lógica de GoAway/session resumption para reconexões e limite de conexão.
- Modelo-alvo: gemini-4-live via API v1beta, conforme os exemplos atuais de token efêmero.

### Restrições
- ESP32-S3 só oferece Wi-Fi 2,4 GHz (802.11 b/g/n); redes 5 GHz-only não funcionam.
- Wi-Fi com captive portal, autenticação especial ou proxy restritivo pode exigir tratamento adicional.
- A PETIT continuará dependendo de internet, serviço de emissão de tokens e Gemini API; o PC pessoal deixa de ser necessário.
- A ponte Python local não será removida antes da validação do cliente direto no dispositivo.

### Plano de migração
1. Concluir validação 1.0.4.
2. Criar token broker cloud autenticado por dispositivo, com rate limit e revogação.
3. Criar portal de provisionamento e cadastro de redes.
4. Implementar cliente WSS/TLS direto no ESP32-S3.
5. Implementar renovação de token, GoAway, reconexão e session resumption.
6. Validar em rede doméstica, hotspot móvel e Wi-Fi externo.
7. Remover ponte local somente após testes de aceitação.

Documento de decisão: docs/DECISAO_ARQUITETURA_PETIT_PORTATIL_WIFI_2026-12-05.md.


## Resultado de instalação da PETI VOICE 1.0.4 — 05/12/2026

O usuário confirmou:
- `Hard resetting via RTS pin...`
- `New upload port: COM5 (serial)`
- `Upload PETI VOICE 1.0.4 concluido com sucesso.`

Portanto, o firmware 1.0.4 foi gravado na ESP32-S3 e a porta COM5 foi reconhecida. **Isto confirma upload, não validação funcional.** Permanecem pendentes: escuta contínua automática, pausa/retomada pelo SET, identificação automática do fim da fala pelo VAD, áudio de resposta completo e retorno automático à escuta após TTS.


## PETI VOICE 1.0.5 — hotfix de áudio WebSocket preparado (05/12/2026)

Após o usuário instalar a 1.0.4, os logs mostraram fechamentos WebSocket com código 1009 e fila de saída pendente. A RFC 6455 define 1009 como mensagem grande demais; a biblioteca arduinoWebSockets define limite padrão de 15 KiB por mensagem no ESP32/ESP8266. A ponte anterior encaminhava cada bloco de áudio Gemini como uma mensagem única.

Foi preparado um hotfix somente para a ponte Python: dividir cada bloco de áudio em mensagens binárias de até 8 KiB, agrupar dois quadros de microfone em 32 ms e acrescentar métricas de tamanho e latência. Nenhum firmware precisa ser recompilado. O ZIP PETI_VOICE_1_0_5_CORRECAO_AUDIO_WEBSOCKET foi entregue nesta conversa, ainda não aplicado no PC. Consulte docs/PETI_VOICE_1_0_5_DIAGNOSTICO_1009_2026-12-05.md.
