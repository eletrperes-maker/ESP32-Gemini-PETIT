# PETIT com AI — PETI VOICE 1.1.0
## Plano de migração para Gemini Live direto e registro de estado

**Data:** 05/12/2026  
**Projeto:** PETIT com AI  
**Hardware:** SparkleIoT XH-S3E-AI V1.0 — ESP32-S3-WROOM N16R8  
**Baseline preservada:** PETI VOICE 1.0.6  
**Versão-alvo de desenvolvimento:** PETI VOICE 1.1.0  
**Estado deste documento:** plano técnico aprovado para execução; a migração direta ainda não está implementada.

---

## 1. Objetivo da 1.1.0

Retirar a dependência do computador pessoal e da ponte Python para o funcionamento normal da PETIT. O ESP32-S3 deverá:

1. conectar-se a uma rede Wi-Fi 2,4 GHz;
2. autenticar-se no token broker Cloudflare por HTTPS;
3. receber um token efêmero Gemini;
4. abrir uma conexão WSS/TLS diretamente com a Gemini Live API;
5. enviar o áudio do microfone e receber o áudio de resposta diretamente;
6. manter os controles locais, a interface e a recuperação de sessão;
7. continuar funcionando em redes diferentes, após provisionamento.

O Worker Cloudflare emite credenciais. **Ele não deve transportar o áudio da conversa.** O fluxo de áudio será ESP32-S3 ↔ Gemini Live.

## 2. Baseline técnica confirmada — PETI VOICE 1.0.6

Os arquivos de trabalho foram localizados no Box dentro de `Petit gemini/PETI_VOICE_STAGE_02_GEMINI_LIVE`.

### Firmware 1.0.6

A inspeção do arquivo `firmware/PETI_VOICE_LIVE/PETI_VOICE_LIVE.ino` confirma:

- versão declarada no próprio código: PETI VOICE 1.0.6;
- placa XH-S3E-AI / ESP32-S3-WROOM N16R8;
- captura I²S em tarefa separada;
- reprodução em tarefa separada;
- buffer de playback de 1 MB na PSRAM e pré-buffer de 240 ms;
- áudio do microfone PCM16 a 16 kHz;
- saída Gemini PCM16 a 24 kHz, reproduzida pelo caminho I²S atual com slot de 32 bits;
- SET/BOOT GPIO0 pausa/retoma escuta contínua;
- volume + GPIO40 e volume − GPIO39;
- LED RGB GPIO48;
- OLED SSD1306 128x64, SDA GPIO41, SCL GPIO42, endereço 0x3C;
- consulta de estado Wi-Fi por ferramenta;
- touch GPIO43 sem função de PTT nesta versão.

**Limite atual confirmado no código:** o firmware usa `WebSocketsClient` e inicia a conexão para `PETI_SERVER_HOST:PETI_SERVER_PORT`, caminho `/peti`. Portanto, a 1.0.6 ainda depende da ponte local; não contém o cliente Gemini WSS direto nem o fluxo de token efêmero.

### Ponte Python 1.0.6

O arquivo `server/peti_live_bridge.py` declara PETI VOICE 1.0.6 e continua sendo o servidor local entre ESP32 e Gemini. Ele:

- lê `GEMINI_API_KEY` e `PETI_DEVICE_KEY` do ambiente/arquivo `.env`;
- autentica a conexão local do dispositivo;
- conecta ao Gemini usando `google-genai` e API `v1beta`;
- mantém filas limitadas para áudio e divide os blocos de saída em pacotes de até 8 KiB;
- encaminha áudio recebido do Gemini ao ESP32.

A chave Gemini permanente continua fora do firmware. Os segredos locais e os arquivos de configuração privada não devem ser versionados.

### Funcionalidades e validação relatadas

O histórico desta etapa registra compilação e upload bem-sucedidos da 1.0.6, além de funcionamento dos controles de volume e consulta de estado Wi-Fi por voz. A instalação e os testes de áudio devem continuar sendo registrados separadamente: um upload confirmado não equivale, por si só, a uma conversa de voz completa validada.

## 3. Token broker Cloudflare — situação em 05/12/2026

**Worker:** `petit-token-broker`  
**Endpoint público:** `https://petit-token-broker.eletrperes-f47.workers.dev`

Variáveis Secret esperadas no ambiente Production:

- `GEMINI_API_KEY`: chave permanente do projeto Petit no Google AI Studio;
- `PETI_DEVICE_KEY`: chave independente usada para autenticar o dispositivo no Worker.

Não confundir essas duas credenciais. Nenhum valor secreto deve aparecer neste documento, em logs, no firmware, no Box ou no GitHub.

### Evidências existentes

- A rota de saúde `/health` já retornou estado pronto no teste relatado anteriormente.
- Em 05/12/2026, o usuário informou o resultado: token Gemini emitido com sucesso; modelo `gemini-4-live`; API `v1beta`; indicador de token válido `SIM`.

**Interpretação correta:** a emissão do token pelo broker foi testada com sucesso segundo o resultado informado. Isso ainda não comprova que o ESP32 abriu o WebSocket Gemini com esse token, transmitiu áudio ou recebeu fala. Esses testes estão na etapa seguinte.

## 4. Regras atuais da Gemini Live API

Pesquisa na documentação oficial do Google consultada em 05/12/2026:

- A criação de token efêmero usa `POST /v1beta/auth_tokens`.
- O exemplo oficial usa `uses: 1`; por padrão, o token tem aproximadamente 1 minuto para iniciar uma nova sessão (`newSessionExpireTime`) e 30 minutos de validade de uso (`expireTime`).
- O exemplo REST de restrição da sessão usa `bidiGenerateContentSetup`, modelo `models/gemini-4-live`, `sessionResumption: {}` e `generationConfig.responseModalities: ["AUDIO"]`.
- Para a conexão raw WebSocket com token efêmero, o guia oficial apresenta o endpoint `BidiGenerateContentConstrained` em `v1beta` e o parâmetro `access_token`. A documentação de tokens também admite o cabeçalho HTTP `Authorization: Token <token>` para clientes que não usam SDK. Na implementação, preferir cabeçalho quando a biblioteca Arduino suportar cabeçalhos personalizados com segurança; confirmar isso antes de codificar. Não registrar o token na URL nem nos logs.
- A primeira mensagem WebSocket deve ser a configuração `setup`.
- Áudio de entrada: PCM16, mono, little-endian, 16 kHz, com `mimeType: audio/pcm;rate=16000`.
- Áudio de saída: PCM16, mono, little-endian, 24 kHz.
- A conexão pode ser encerrada periodicamente em torno de 10 minutos. É necessário tratar `GoAway`, armazenar o último `SessionResumptionUpdate.newHandle` utilizável e reconectar com esse handle.
- Handles de retomada são documentados como válidos por até 2 horas após o término da sessão. Sessões somente de áudio têm limite de 15 minutos sem compressão de contexto; avaliar `contextWindowCompression` com janela deslizante para conversas longas.

A documentação é a referência para o protocolo. Não presumir que o comportamento do cliente Arduino é idêntico ao SDK Python/JavaScript; cada mensagem e evento precisa ser testado no firmware.

## 5. Arquitetura-alvo

```text
ESP32-S3 PETIT
   |
   | HTTPS + x-peti-device-key
   v
Cloudflare Worker (token broker)
   |
   | chama POST /v1beta/auth_tokens usando GEMINI_API_KEY
   v
Google Gemini token provisioning
   |
   | token efêmero limitado a gemini-4-live / AUDIO
   v
ESP32-S3 PETIT
   |
   | WSS/TLS direto — Gemini Live v1beta
   | áudio PCM16 16 kHz -> Gemini
   | áudio PCM16 24 kHz <- Gemini
   v
Gemini Live API
```

O Cloudflare não atua como proxy de áudio. A chave Gemini permanente nunca é entregue à placa. O token efêmero fica somente em RAM e deve ser descartado ao expirar ou terminar a sessão.

## 6. Escopo funcional a preservar

- Escuta contínua com VAD do Gemini.
- SET/BOOT GPIO0 para pausar e retomar a escuta.
- Suspender uplink durante a reprodução para reduzir realimentação acústica e retomar após TTS.
- Microfone e reprodução em tarefas independentes.
- Buffer PSRAM, pré-buffer e métricas de overflow/underrun.
- Volume físico e por voz, inclusive ferramentas de consulta e ajuste.
- LED RGB e ferramentas autorizadas de LED, com allowlist de cores.
- OLED SSD1306 com estado, volume e transcrições/estado de rede.
- Ferramenta de consulta Wi-Fi sem revelar senha.
- Diagnóstico de desconexão, motivo de reset e latência por etapa.

Não alterar GPIOs, clocks, taxa PCM ou enquadramento I²S sem teste controlado na XH-S3E-AI.

## 7. Wi-Fi portátil

O ESP32-S3 desta placa opera em Wi-Fi 2,4 GHz 802.11 b/g/n; redes somente 5 GHz não são compatíveis.

A implementação de provisionamento deverá incluir:

- modo de configuração SoftAP temporário;
- página web local para cadastrar SSID e senha;
- armazenamento protegido das redes conhecidas em NVS;
- tentativa ordenada de conexão às redes salvas;
- opção de apagar/alterar credenciais;
- retorno automático ao modo de configuração quando não houver rede conhecida;
- indicador de estado no OLED e LED.

Redes com captive portal, autenticação empresarial especial, proxy restritivo ou login web podem exigir etapas adicionais e não devem ser prometidas como compatíveis até serem testadas.

## 8. Plano de implementação e validação

### Fase 0 — preservar o ponto conhecido
- manter a 1.0.6 e sua ponte como fallback;
- manter backups íntegros;
- congelar a pinagem e a configuração de áudio atuais;
- não apagar nem desativar a ponte Python.

### Fase 1 — validar o broker
- testar `/health`;
- testar autenticação com chave válida e rejeição de chave inválida;
- confirmar resposta de token sem imprimir o conteúdo;
- validar modelo, API, expirações e restrições do token;
- aplicar limites de requisição e proteção contra abuso.

### Fase 2 — validar o protocolo fora do ESP32
- conectar um cliente de teste raw WebSocket com token efêmero;
- enviar a mensagem `setup`;
- enviar uma pequena entrada de áudio/texto;
- receber e interpretar `serverContent`, transcrição, `toolCall`, `GoAway` e atualizações de retomada;
- medir o tempo até a primeira resposta.

Este teste é de bancada e não substitui o teste embarcado.

### Fase 3 — ESP32 direto, conexão mínima
- implementar HTTPS para obter token;
- implementar WSS/TLS com validação real de certificado;
- enviar `setup` e confirmar a mensagem de configuração aceita;
- tratar JSON fragmentado/recebido em partes e limites de memória;
- não incluir chave permanente no firmware.

### Fase 4 — áudio de ponta a ponta
- converter cada bloco PCM16 de 16 kHz em mensagem `realtimeInput.audio` com Base64 e MIME correto;
- dimensionar quadros/batches para latência e uso de RAM aceitáveis;
- receber `inlineData` Base64 em mensagens do Gemini;
- decodificar e alimentar o buffer de playback;
- respeitar PCM16 24 kHz e o caminho I²S atual;
- manter captura, rede e reprodução desacopladas;
- registrar drops, fila, underruns, tamanho de mensagem e atraso até primeiro áudio.

### Fase 5 — sessão e recuperação
- renovar token ao criar uma nova sessão;
- tratar `GoAway`;
- guardar o último handle de retomada válido;
- reconectar usando session resumption quando possível;
- se a retomada falhar ou o handle expirar, abrir nova sessão de forma controlada;
- não perder o estado de escuta/pausa, volume, LED ou configuração do usuário.

### Fase 6 — portabilidade
- adicionar portal SoftAP;
- salvar múltiplas redes Wi-Fi 2,4 GHz;
- testar em rede residencial, hotspot móvel e uma segunda rede independente;
- testar perda e retorno de Wi-Fi, reinicialização e queda temporária do serviço.

### Fase 7 — retirada da ponte
A ponte Python só pode ser retirada da operação normal depois de todos os critérios de aceitação abaixo serem aprovados. Manter uma cópia de recuperação durante o período de estabilização.

## 9. Critérios de aceitação da 1.1.0

- [ ] ESP32 obtém token sem expor a chave Gemini.
- [ ] Token inválido/expirado é tratado e renovado.
- [ ] ESP32 conecta diretamente ao endpoint Gemini Live por WSS/TLS.
- [ ] Não precisa iniciar o servidor Python para conversar.
- [ ] Microfone é ouvido corretamente pelo modelo.
- [ ] Resposta de voz é reproduzida inteligivelmente, sem cortes persistentes.
- [ ] Latência por etapa é medida e registrada.
- [ ] SET pausa/retoma; VAD conclui turnos; escuta retorna após TTS.
- [ ] Volume, LED e OLED continuam funcionando.
- [ ] Consulta Wi-Fi por voz continua sem revelar credenciais.
- [ ] GoAway, session resumption e nova sessão após expiração são tratados.
- [ ] Troca entre redes conhecidas funciona sem recompilar.
- [ ] Testes passam sem PC ligado e em pelo menos duas redes distintas.
- [ ] Segredos ausentes do firmware, logs, Box e GitHub.

## 10. Custos e limites — pesquisa em 05/12/2026

- Cloudflare Workers Free informa limite de 100.000 requisições por dia e 10 ms de CPU por invocação. Um broker pequeno que só emite tokens deve ser compatível com esse perfil, mas precisa ser medido em produção.
- O custo/limite do Gemini é independente do plano Cloudflare. A página atual de preços do Google lista Gemini 4 Live no nível gratuito como sem cobrança para entrada e saída; também indica uso de dados para melhoria de produtos no nível gratuito. No nível pago, a tabela atual indica aproximadamente US$ 0,005/min de áudio de entrada e US$ 0,018/min de áudio de saída. Quotas, elegibilidade, termos e preços podem mudar; confirmar na conta antes de uso contínuo.
- Não prometer uso ilimitado ou custo total zero.

## 11. Segurança e gestão de segredos

- `GEMINI_API_KEY`: somente Secret do Worker Cloudflare.
- `PETI_DEVICE_KEY`: Secret de autenticação do dispositivo no Worker; independente da chave Gemini.
- Token efêmero: somente RAM do ESP32, sem Serial, OLED, URL de log ou persistência.
- `.env` e `peti_secrets.h`: arquivos locais protegidos, fora do versionamento.
- Não usar `tls.setInsecure()` em versão permanente.
- Validar certificado TLS e tratar falha de relógio/validade de certificado.
- O broker deve validar método, caminho, origem e credencial, limitar taxa, rejeitar corpos excessivos e responder com erro genérico sem vazar detalhes.
- Planejar rotação/revogação da chave de dispositivo. Se houver várias PETIT, cada unidade deve receber credencial individual e ser revogável sem afetar as demais.

## 12. Registro GitHub / Box

A documentação da arquitetura e o registro mestre estão no GitHub. Os arquivos de trabalho da 1.0.6 foram localizados no Box. Na consulta de 05/12/2026, a listagem da raiz do GitHub mostrava README e pasta `docs`; o firmware e a ponte 1.0.6 inspecionados estavam no Box e não apareceram como código versionado no GitHub. Antes de qualquer publicação do código, fazer revisão de segredos e manter apenas exemplos sem valores reais.

O código-fonte do Worker implantado também deverá ser salvo em um arquivo versionado sem os valores Secret, para que a implantação seja reproduzível e auditável.

## 13. Fontes oficiais consultadas

- Gemini Live API: https://ai.google.dev/gemini-api/docs/live-api
- Ephemeral tokens: https://ai.google.dev/gemini-api/docs/live-api/ephemeral-tokens
- WebSocket raw: https://ai.google.dev/gemini-api/docs/live-api/get-started-websocket
- Session management: https://ai.google.dev/gemini-api/docs/live-api/session-management
- Gemini API pricing: https://ai.google.dev/gemini-api/docs/pricing
- Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/

---

**Regra de evolução:** PETIT permanece independente de CARAMELO, XiaoZhi oficial e BLEU. Toda alteração deve ter versão/data, código completo, backup, teste de compilação e validação física. Não gravar firmware no ESP32 sem autorização explícita para a versão correspondente.
