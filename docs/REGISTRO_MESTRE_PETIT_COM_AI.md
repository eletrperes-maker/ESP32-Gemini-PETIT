# Registro mestre — PETIT com AI

**Repositório:** https://github.com/eletrperes-maker/ESP32-Gemini-PETIT  
**Data do registro:** 05/12/2026  
**Plataforma:** ESP32-S3 + Gemini  
**Nome oficial do projeto:** PETIT com AI

## 1. Identidade e separação

PETIT com AI é o projeto de assistente de voz embarcado com Gemini no ESP32-S3. Deve permanecer separado de CARAMELO, Xiaozhi oficial e BLEU. Não reutilizar nomes, versões, requisitos ou artefatos desses projetos sem decisão explícita.

## 2. Objetivo funcional

Criar um dispositivo que:
- capte voz por microfone I²S;
- envie áudio para uma ponte local em Python;
- conecte a ponte ao Gemini Live;
- receba áudio gerado e reproduza no alto-falante I²S;
- execute ferramentas locais estritamente permitidas, começando pelo controle do LED RGB.

## 3. Hardware de referência

| Elemento | Referência |
|---|---|
| Placa | SparkleIoT XH-S3E-AI V1.0 (revisão física a confirmar) |
| Módulo | ESP32-S3-WROOM N16R8 |
| Flash / PSRAM | 16 MB / 8 MB |
| Microfone I²S | WS 4, BCLK 5, DIN 6 |
| Alto-falante I²S | DOUT 7, BCLK 15, LRCK 16 |
| Amplificador | Enable 17 |
| LED RGB | GPIO48 |
| Touch | GPIO43 — não validado |
| OLED | SDA 41, SCL 42 |

A pinagem deve ser confirmada com a revisão física e documentação da placa antes de qualquer alteração elétrica.

## 4. Arquitetura da voz

Fluxo implementado na Stage 02:
1. ESP32 captura PCM16/16 kHz pelo microfone I²S.
2. Envia blocos binários de áudio via WebSocket para a ponte Python na rede local.
3. Ponte mantém a credencial Gemini fora do microcontrolador.
4. Ponte conecta ao modelo Live configurado no arquivo local `.env`.
5. Áudio de resposta PCM16/24 kHz retorna à placa para saída I²S.
6. A transmissão do microfone fica pausada durante a fala do PETI para reduzir realimentação acústica.
7. Function Calling inicial fica limitado a `set_led` e à paleta autorizada.

A autenticação e a abertura da sessão Gemini Live foram confirmadas em 05/12/2026. A reprodução de áudio ainda não está aprovada.

## 5. Comandos locais autorizados

Ferramenta inicial `set_led`, restrita a:
- `white`
- `red`
- `green`
- `blue`
- `off`

O firmware deve validar os valores recebidos antes de executar qualquer ação.

## 6. Histórico técnico confirmado

### Teste GPIO/texto 1.0.1
- Compilado, carregado na COM5 e testado fisicamente.
- Wi-Fi conectou e obteve endereço de rede.
- Gemini texto retornou ações para o LED interno.
- LED RGB GPIO48 respondeu a comandos de ligar e selecionar vermelho.
- O protótipo utilizou configuração TLS insegura; não usar assim em uma versão de produção.

### Teste de microfone 0.1.0
- Compilação e upload concluídos na COM5.
- I²S retornou repetidamente blocos com 4096 amostras.
- Valores RMS/média absoluta na faixa aproximada de 3100–5500 em registros observados; picos observados até 28716.
- Isso confirma aquisição de amostras I²S não nulas. Ainda é necessário comparar silêncio, ruído ambiente e fala para caracterizar a qualidade de captura.
- Touch GPIO43 apresentou leitura 0 nos registros; não considerar touch validado.

### Etapa PETI VOICE 1.0.0 — Stage 02
- Firmware compilado e carregado com sucesso na ESP32-S3/COM5.
- Em 05/12/2026, o servidor registrou conexão WebSocket vinda de `192.168.100.77`, autenticação do PETI e sessão estabelecida com o modelo configurado como `gemini-4-live`.
- Isso confirma conectividade e autenticação, mas não valida a integridade do fluxo de áudio.
- Sintomas relatados: latência de aproximadamente 5–10 segundos e áudio de resposta picotado/ininteligível.
- Diagnóstico estático da Stage 02 e comparação com XiaoZhi foram registrados em `docs/DIAGNOSTICO_AUDIO_LATENCIA_PETI_VOICE_1_0_0_2026-12-05.md`.
- Nenhuma correção foi aplicada até 05/12/2026; a qualidade do áudio permanece reprovada.

## 7. Ambiente de desenvolvimento

- Windows.
- Arduino IDE em `C:\Program Files\Arduino IDE`.
- Arduino CLI 1.6.0.
- ESP32 Arduino Core 3.3.12.
- ArduinoJson 7.4.3.
- FQBN `esp32:esp32:esp32s3`.
- Board options `UploadSpeed=921600,USBMode=hwcdc,CDCOnBoot=cdc,FlashSize=16M,FlashMode=qio,PSRAM=opi`.
- Porta serial de referência COM5; monitor 115200 baud.
- Pasta local registrada: `C:\Users\eletr\Box\Petit gemini`.

## 8. Segurança e gestão de credenciais

- A chave Gemini deve permanecer somente no computador, no arquivo local `.env`.
- Wi-Fi e chave local do dispositivo permanecem em `peti_secrets.h`, fora do controle de versão.
- `.env`, `peti_secrets.h`, chaves, senhas e arquivos similares não podem ser commitados.
- A chave de dispositivo deve ser aleatória, compartilhada apenas entre firmware e ponte, e não deve ser exibida nos logs.
- WebSocket sem TLS deve permanecer restrito à rede privada confiável; nunca encaminhar a porta 8765 para a internet.
- Não utilizar `tls.setInsecure()` em firmware de produção.

## 9. Procedimento de desenvolvimento

1. Entregar sempre o sketch completo.
2. Registrar versão, data e alterações.
3. Comentários do código em português.
4. Preservar funcionalidades já testadas.
5. Manter credenciais fora do repositório.
6. Compilar antes de qualquer upload.
7. Não fazer upload sem autorização explícita para a versão específica.
8. Registrar resultados reais, separando claramente validado, preparado e pendente.

## 10. Próximos passos

1. Gravar a resposta Gemini em WAV na ponte, antes do envio ao ESP32, em PCM mono/16-bit/24 kHz.
2. Ouvir o WAV no computador para separar defeito na fonte/ponte de defeito no transporte/reprodução local.
3. Separar captura I²S, rede/WebSocket e reprodução em tarefas independentes no ESP32.
4. Criar fila limitada entre rede e playback, com buffer dimensionado por medições; avaliar PSRAM.
5. Usar pré-buffer configurável (primeiro ensaio de 200–300 ms) antes de iniciar a reprodução.
6. Tratar escrita I²S parcial, timeout e erro; medir underrun e overflow separadamente.
7. Drenar o microfone numa tarefa própria durante TTS, sem bloquear o loop de rede/reprodução.
8. Desacoplar `session.receive()` do envio binário ao ESP32 usando filas assíncronas limitadas.
9. Medir fim da fala, primeiro áudio recebido do Gemini, primeiro bloco enviado ao ESP32 e primeira escrita I²S.
10. Validar slot/alinhamento I²S com o amplificador XH-S3E-AI a 24 kHz, sem mudar GPIOs e sem duplicar canais sem evidência.

## 11. Diagnóstico técnico consolidado

Achados confirmados pela leitura do código:
- `sendMicrophoneFrame()` faz `i2s_channel_read()` com espera de até 25 ms dentro do mesmo loop que atende WebSocket e saída de áudio.
- A leitura continua sendo feita e descartada durante a fala do PETI, portanto pode continuar bloqueando o loop.
- O buffer de saída tem 32.768 bytes, aproximadamente 0,68 s de PCM mono/24 kHz/16-bit, e não tem pré-buffer mínimo.
- Um bloco recebido é descartado inteiro quando não cabe no buffer.
- A escrita I²S usa timeout zero; underruns e erros de escrita não são medidos.
- A ponte Python envia os blocos dentro da tarefa que lê o Gemini, sem fila independente de reprodução.

Causas mais prováveis: competição temporal entre captura, rede e playback; falta de pré-buffer; escrita I²S sem espera/telemetria; backpressure na ponte.

Ainda não comprovado: se o áudio já chega defeituoso do Gemini/ponte; se o amplificador exige slot I²S de 32 bits; e a contribuição individual de Wi-Fi, Python, SDK Gemini e hardware para a latência.

A configuração XiaoZhi arquivada para XH-S3E-AI usa 16 kHz, slots de 32 bits, escrita I²S com `portMAX_DELAY` e tarefas/filas separadas. O PETIT usa 24 kHz (taxa nativa de saída do Gemini Live), slots de 16 bits e timeout zero. A taxa 24 kHz não deve ser tratada como erro; o enquadramento I²S precisa de validação física.

## 12. Pesquisa externa

- Google Gemini Live — formatos PCM de entrada 16 kHz e saída 24 kHz: https://ai.google.dev/gemini-api/docs/live-api/capabilities
- Google Cloud Live API: https://cloud.google.com/vertex-ai/generative-ai/docs/live-api
- RIO — referência pública de tarefas independentes, buffer PSRAM e métricas de drops/underruns/overflows: https://github.com/mk14ray/RIO-XIAO-ESP32-S3-Gemini-Live-Voice-Assistant

RIO usa outra placa e amplificador; é referência de arquitetura/telemetria, não uma configuração para copiar na XH-S3E-AI.

## 13. Estado das correções

Nenhuma alteração de firmware/servidor foi aplicada nesta etapa. WAV de isolamento, reestruturação do pipeline e validação física de áudio permanecem pendentes. A Etapa 02 está conectada ao Gemini, mas a qualidade de áudio não foi aprovada.

---
Este documento registra o estado conhecido em 04/12/2026. Atualizar conforme novos testes forem efetivamente realizados.


## 14. PETI VOICE 1.0.1 — correção inicial preparada em 05/12/2026
- Preparado pacote de atualização do firmware e da ponte Python.
- Firmware passa a separar captura I²S, rede/WebSocket e reprodução em tarefas FreeRTOS distintas.
- Buffer de playback de 1 MB alocado na PSRAM, com pré-buffer inicial de 240 ms.
- Saída I²S usa slot mono de 32 bits e amostras PCM16 alinhadas no slot, mantendo 24 kHz para corresponder ao áudio de saída Gemini.
- Telemetria acrescentada para perdas da fila de microfone, overflow, underrun e erros/parciais de escrita I²S.
- Ponte Python passa a ter fila independente para transmissão ao dispositivo e fila limitada para encaminhar áudio do microfone.
- Os GPIOs e as credenciais locais são preservados.
- A sintaxe do servidor Python passou em `python -m py_compile`.
- **Compilação Arduino, upload e teste físico da 1.0.1 ainda pendentes.** Não afirmar que a correção resolveu o problema antes da validação no equipamento.


## 15. PETI VOICE 1.0.3 — estabilidade e interface física (05/12/2026)

### Evidência recebida da 1.0.2
- O usuário confirmou a aplicação da correção 1.0.2 e apresentou logs de múltiplas sessões autenticadas no Gemini Live.
- O servidor encaminhou blocos de áudio de resposta (entre 11 e 29 quadros nos exemplos apresentados), mas a conexão do ESP32 caiu e foi restabelecida diversas vezes.
- A causa exata do fechamento permaneceu indeterminada porque os logs anteriores não registravam close code/reason, reset do ESP32 ou motivo de desconexão Wi-Fi.

### Alterações preparadas na 1.0.3
- Heartbeat WebSocket do cliente: 30 s de intervalo, timeout de 15 s e três falhas consecutivas.
- Keepalive do servidor: ping a cada 30 s, timeout de 45 s e close timeout de 10 s.
- Diagnóstico melhorado: código/motivo de fechamento, duração da conexão, filas e contadores; firmware registra motivo de reset e motivo do evento de desconexão Wi-Fi.
- Captura PTT no GPIO43: pressionar e manter para captar fala; soltar para finalizar.
- O firmware envia o marcador audio_end depois dos últimos quadros PCM; a ponte encaminha audio_stream_end=True ao Gemini, respeitando a ordem da fila.
- SET/BOOT GPIO0 alterna escuta por toque habilitada/pausada.
- Volume + GPIO40 e volume - GPIO39; clique altera 10%, pressão longa define 100% ou 0%.
- Volume aplicado digitalmente às amostras PCM antes da saída I²S.
- OLED SSD1306 128x64: SDA GPIO41, SCL GPIO42, endereço 0x3C; apresenta estado, volume, texto do usuário e resposta da PETI.
- LED RGB GPIO48 sinaliza conexão, escuta, fala, pausa e falha.

### Fontes da pinagem
O mapeamento foi confrontado com os arquivos originais da XH-S3E-AI arquivados no Box: config.h e xh_s3e_ai.cc. Em particular, GPIO43 é o touch ativo em nível alto, GPIO0 é o botão BOOT, GPIO40/39 são volume +/− e GPIO41/42 são I²C do OLED.

### Estado de validação
- Pacote 1.0.3 criado; ZIP íntegro.
- Sintaxe Python validada com py_compile.
- Estrutura de delimitadores C/C++ revisada.
- API atual do SDK google-genai confirma suporte a send_realtime_input(audio_stream_end=True).
- **Pendente:** compilação Arduino, upload, operação física dos botões/OLED e teste prolongado de voz.
- Não declarar conexão estabilizada ou áudio aprovado até analisar os novos códigos de fechamento e os testes reais.

### Segurança e preservação
O atualizador cria backup do firmware, ponte e script de compilação. Não inclui nem modifica server/.env ou peti_secrets.h. A GPIO0 não deve ficar pressionada durante reset/energização para evitar selecionar modo de gravação.


## 16. PETI VOICE 1.0.4 — escuta contínua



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


## 17. PETI VOICE 1.0.6 — baseline confirmada e token broker Cloudflare (05/12/2026)

### Firmware e ponte inspecionados no Box
- O arquivo `firmware/PETI_VOICE_LIVE/PETI_VOICE_LIVE.ino` declara versão 1.0.6 e preserva a pinagem da XH-S3E-AI.
- A 1.0.6 mantém captura e reprodução em tarefas independentes, buffer PSRAM de 1 MB, pré-buffer de 240 ms, controles físicos, OLED, LED e ferramentas de volume/consulta Wi-Fi.
- A conexão do firmware ainda aponta para `PETI_SERVER_HOST:PETI_SERVER_PORT`, caminho `/peti`; portanto, é a ponte local, e não a Gemini, que recebe a conexão do dispositivo.
- `server/peti_live_bridge.py` declara versão 1.0.6 e continua usando `google-genai`, API `v1beta`, chave Gemini no ambiente do PC e fila de áudio. Não é o Worker e não foi substituído pelo broker.
- O usuário confirmou compilação e upload 1.0.6 e informou funcionamento de controles de volume e consulta Wi-Fi.

### Cloudflare
- Worker criado: `petit-token-broker`.
- Endpoint: `https://petit-token-broker.eletrperes-f47.workers.dev`.
- Secrets de Production esperados: `GEMINI_API_KEY` (chave do projeto Petit) e `PETI_DEVICE_KEY` (chave própria do dispositivo). Não registrar os valores.
- A rota `/health` respondeu pronta em teste anterior.
- Em 05/12/2026, o usuário informou: “TOKEN GEMINI EMITIDO COM SUCESSO”, modelo `gemini-4-live`, API `v1beta`, token válido `SIM`.

### Interpretação
A emissão do token no broker está confirmada pelo resultado informado pelo usuário. Ainda não há evidência de conexão WSS direta do ESP32 ao Gemini com esse token, nem de áudio completo sem o servidor local. Não desativar a ponte Python 1.0.6.

### Próximo marco
Iniciar PETI VOICE 1.1.0 pelo plano `docs/PETI_VOICE_1_1_0_PLANO_E_REGISTRO_2026-12-05.md`: prova raw WebSocket com token efêmero, cliente WSS/TLS no ESP32, áudio, sessão/reconexão e SoftAP para redes múltiplas. Manter os segredos somente em Secret/arquivos locais ignorados pelo Git.


## 18. PETI VOICE 1.1.0 — continuidade do diagnóstico do token Cloud (14/12/2026)

- A tela da PETIT continua associada ao sintoma “Buscando token Cloud”.
- O Worker `petit-token-broker` respondeu à rota `/health` com `ok=true`, `liveTokenConfigured=true`, `researchConfigured=false`, modelo Live `gemini-4-live` e modelo de pesquisa `gemini-4-neon`. Isso confirma saúde/configuração reportada pelo Worker, não a emissão bem-sucedida de token pela ESP32.
- Os logs anteriores do dispositivo mostraram Wi-Fi conectado, leituras do microfone avançando, `erros_i2s=0`, `overflows=0`, porém `mic_enviados=0`, `Live=aguardando` e retorno `HTTP -1` ao tentar o broker.
- Foi instrumentada somente a função `requestLiveToken()` no sketch diagnóstico: estado Wi-Fi/IP/RSSI; horário Unix e sincronização NTP; falha de `https.begin()`; descrição `HTTPClient::errorToString()`; código/detalhe de `getLastSSLError()`; parsing JSON e presença do token sem imprimir valor secreto.
- A validação TLS com `PETI_ROOT_CA_BUNDLE` foi mantida. Não foi introduzido `setInsecure()`. Chave permanente, token e conteúdo de segredos não são impressos.
- O PC localizou Arduino CLI em `C:\\Program Files\\Arduino IDE\\resources\\app\\lib\\backend\\resources\\arduino-cli.exe`. O PATH foi ajustado apenas na sessão atual do PowerShell e `arduino-cli version` confirmou 1.6.0, commit `50a0e80da`.
- Compilação real no PC aprovada: sketch 1.242.787 bytes (94% de 1.310.720); variáveis globais 49.996 bytes (15%), com 277.684 bytes indicados livres. Binário gerado em `PETI_VOICE_LIVE\\build`.
- **Pendente:** não há confirmação do upload da compilação diagnóstica na COM5 após a correção do PATH. Também permanecem pendentes POST de token bem-sucedido, WSS/`setupComplete`, uplink de áudio e playback.
- Próximo comando no mesmo PowerShell com PATH ajustado, após fechar o Monitor Serial: `& "C:\\Users\\eletr\\Box\\Petit gemini\\PETIT_1_1_0_DIRECT_GEMINI\\scripts\\COMPILAR_E_UPLOAD_COM5.ps1" -Upload -Port COM5`.
- Manter a ponte Python 1.0.6 como fallback; não apagar NVS, não usar `erase-all`, não mudar pinagem nem enfraquecer TLS.

Ver registro completo em `docs/REGISTRO_CONTINUIDADE_PETI_VOICE_1_1_0_2026-12-14.md`.


## 19. Upload do firmware diagnóstico PETI VOICE 1.1.0 — 14/12/2026

O log enviado pelo usuário comprova a execução de `COMPILAR_E_UPLOAD_COM5.ps1 -Upload -Port COM5`.

- Arduino CLI 1.6.0, commit `50a0e80da`; ESP32 Arduino Core 3.3.12.
- Compilação: 1.243.203 bytes de Flash (94% de 1.310.720); 50.004 bytes de variáveis globais; 277.676 bytes restantes.
- Avisos não bloqueantes: `neopixelWrite()` deprecated (recomendação `rgbLedWrite()`) e `sendFunctionResponses()` não utilizada.
- `esptool v5.3.1` reconheceu ESP32-S3 QFN56 rev. 0.2 e PSRAM de 8 MB na COM5.
- Bootloader, partições, boot_app0 e aplicação gravados; hash verificado em cada segmento.
- Aplicação gravada em `0x00010000`; tamanho de escrita reportado: 1.243.344 bytes.
- Reset via RTS e COM5 reapareceu como porta serial.
- **Resultado comprovado:** gravação do firmware diagnóstico concluída e hashes verificados.
- **Pendente:** observar boot/Wi-Fi, POST de token Cloud, sessão WSS/`setupComplete` e áudio.
- Próximo passo: Monitor Serial 115200 baud; obter o bloco `DIAGNOSTICO TOKEN PETIT`, preservando segredos.
- A ponte Python 1.0.6 permanece como fallback; não apagar NVS nem usar `erase-all`.

Registro detalhado: `docs/REGISTRO_CONTINUIDADE_PETI_VOICE_1_1_0_2026-12-14.md`.


## 20. Correção da identificação do firmware gravado — 14/12/2026

O upload COM5 registrado na seção 19 foi concluído tecnicamente e os hashes foram verificados, mas a inspeção posterior do arquivo local mostrou que a gravação NÃO usou a rotina de diagnóstico. O `Select-String` executado pelo usuário no caminho `PETI_VOICE_LIVE/PETI_VOICE_LIVE.ino` encontrou a antiga mensagem `Cloudflare token broker respondeu HTTP` na linha 1388 e não encontrou `DIAGNOSTICO TOKEN PETIT`, `Resultado da requisicao` ou `TLS codigo`.

O sketch instrumentado completo permanece salvo separadamente no Box como `PETI_VOICE_LIVE_1_1_0_DIAGNOSTICO.txt` (arquivo ID 2651337587683). Ele contém logs de NTP, HTTPClient e TLS e mantém a validação de certificados. O arquivo local efetivamente compilado ainda precisa ser substituído por essa versão com nome exato `PETI_VOICE_LIVE.ino`.

**Estado correto:** COM5 flash confirmado; firmware instrumentado ainda NÃO gravado. Não concluir causa TLS/Cloudflare antes de executar a versão instrumentada.
