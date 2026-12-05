# Diagnóstico técnico — latência e áudio picotado no PETIT VOICE 1.0.0

**Data:** 05/12/2026  
**Projeto:** PETIT com AI (firmware identificado como PETI VOICE 1.0.0)  
**Hardware:** SparkleIoT XH-S3E-AI V1.0 / ESP32-S3-WROOM N16R8  
**Escopo:** análise estática do firmware Stage 02, da ponte Python e comparação com a implementação XiaoZhi arquivada no Box.  
**Estado:** diagnóstico registrado; correções ainda não aplicadas.

## 1. Sintomas e evidências observadas

### Sintomas relatados
- Resposta de voz demora aproximadamente **5 a 10 segundos** para começar.
- O áudio reproduzido durante a conversa fica **picotado e difícil de compreender**.
- O usuário informou que a comunicação com o firmware XiaoZhi, na mesma placa, era fluida.

O relato de áudio picotado ainda não foi isolado por um teste WAV independente. Portanto, este relatório identifica causas prováveis no caminho de saída e na coordenação do áudio, mas não declara que a origem foi definitivamente localizada em um único componente.

### Conectividade confirmada em 05/12/2026
O log do servidor apresentou:
- WebSocket aceito em `192.168.100.77`;
- autenticação local do PETI concluída;
- sessão estabelecida com o modelo configurado `gemini-4-live`.

Log registrado:
```text
connection open
Conexão local recebida de ('192.168.100.77', 56433)
PETI autenticado; sessão ('192.168.100.77', 56433) estabelecida com gemini-4-live
```

Isso confirma Wi-Fi, WebSocket, autenticação do dispositivo e abertura de sessão com o Gemini. **Não confirma** que os blocos PCM estão chegando completos, em ritmo contínuo, nem que o I²S os reproduz sem interrupções.

O firmware PETI VOICE 1.0.0 também foi compilado e carregado com sucesso na placa, conforme o registro operacional desta etapa.

## 2. Arquivos efetivamente analisados

No Box, dentro de `Petit gemini/PETI_VOICE_STAGE_02_GEMINI_LIVE`:
- `firmware/PETI_VOICE_LIVE/PETI_VOICE_LIVE.ino`;
- `server/peti_live_bridge.py`;
- `README.md`;
- `docs/ARQUITETURA.md`;
- `docs/PINAGEM_XH_S3E_AI.md`;
- `CHANGELOG.md`.

Na base XiaoZhi arquivada no Box:
- `XIAOZHI_OFICIAL/main/boards/sparkleiot/xh-s3e-ai/config.h`;
- `XIAOZHI_OFICIAL/main/boards/sparkleiot/xh-s3e-ai/xh_s3e_ai.cc`;
- `XIAOZHI_OFICIAL/main/audio/codecs/no_audio_codec.cc`;
- `XIAOZHI_OFICIAL/main/audio/audio_service.cc`;
- `XIAOZHI_OFICIAL/main/audio/audio_service.h`.

Nenhum segredo foi lido, copiado ou incluído neste documento. Os arquivos `.env` e `peti_secrets.h` permanecem privados.

## 3. Achados no firmware PETI VOICE 1.0.0

### 3.1 Captura de microfone bloqueia o loop de rede e reprodução — prioridade crítica

No `PETI_VOICE_LIVE.ino`, a função `sendMicrophoneFrame()` chama:

```cpp
i2s_channel_read(
  mic_rx_handle, rawBuffer, sizeof(rawBuffer), &bytesRead, pdMS_TO_TICKS(25)
);
```

O bloco contém 256 amostras a 16 kHz, equivalentes a **16 ms de áudio**. O timeout permite que a chamada espere até 25 ms.

A função é chamada diretamente pelo `loop()`, depois de `webSocket.loop()` e `pumpSpeaker()`. Logo, quando a leitura I²S aguarda dados, a execução do loop deixa de atender o WebSocket e de alimentar o alto-falante nesse intervalo.

Há outro detalhe: durante a fala do PETI, o firmware ainda faz a leitura do microfone e só depois descarta o bloco por causa de `assistantAudioActive`. A intenção é drenar o DMA e evitar áudio antigo, mas a leitura continua ocupando o mesmo loop responsável pela rede e pela reprodução.

**Conclusão:** existe um bloqueio estrutural confirmado no desenho do firmware. A captura não deve bloquear a mesma rotina que mantém a rede e a saída I²S em andamento.

### 3.2 Buffer de saída pequeno e sem pré-buffer — prioridade crítica

O firmware declara:

```cpp
static constexpr size_t AUDIO_RING_CAPACITY = 32768;
static uint8_t audioRing[AUDIO_RING_CAPACITY];
```

Em PCM mono de 24 kHz e 16 bits, a vazão é 48.000 bytes/s. Portanto, 32.768 bytes representam cerca de **0,68 segundo de áudio**.

O código começa a esvaziar o buffer assim que há dados; não espera um nível inicial mínimo para absorver a variação de chegada dos blocos pela rede.

Em `pushSpeakerAudio()`, quando o bloco recebido não cabe no espaço livre, o bloco inteiro é descartado e `audioDrops` é incrementado. Não existe inserção parcial do restante.

A declaração é um array global estático comum, sem alocação explícita em PSRAM. A localização final deve ser confirmada no mapa de memória da compilação; o firmware ainda não usa explicitamente os 8 MB de PSRAM para este buffer.

### 3.3 Escrita I²S não bloqueante e erros sem telemetria — prioridade alta

A função `pumpSpeaker()` envia no máximo 1.024 bytes por chamada e usa timeout zero:

```cpp
i2s_channel_write(
  speaker_tx_handle, audioRing + ringTail, toWrite, &bytesWritten, 0
);
```

Com timeout zero, a escrita não espera espaço no DMA. O buffer só avança quando a função retorna `ESP_OK` e `bytesWritten > 0`, mas falhas e escritas sem progresso não são contabilizadas nem exibidas.

O contador `audioDrops` só mede o descarte quando o bloco novo não cabe no buffer. Ele **não mede underrun**, erro/timeout do I²S, nem períodos em que o alto-falante fica sem dados.

Assim, o log atual pode mostrar `descartes=0` mesmo que ocorram pausas audíveis na reprodução.

### 3.4 Rede, captura e reprodução não estão isoladas em tarefas — prioridade crítica

O fluxo principal é:

```cpp
webSocket.loop();
pumpSpeaker();
sendMicrophoneFrame();
delay(1);
```

O firmware não possui tarefas FreeRTOS independentes para captura, rede e reprodução. A callback de WebSocket também insere os dados recebidos no buffer de reprodução dentro do processamento do loop.

Essa estrutura torna a temporização de áudio dependente da duração das outras operações. O gargalo não é simplesmente falta de velocidade do ESP32-S3: é a falta de isolamento entre operações com prazos diferentes.

### 3.5 Métricas insuficientes

O status serial informa `frames_mic`, `buffer_audio` e `descartes`. Faltam:
- erros e timeouts de escrita I²S;
- underruns (buffer vazio enquanto a resposta ainda deveria tocar);
- ocupação mínima/máxima do buffer;
- quantidade e tamanho dos blocos recebidos;
- intervalos entre blocos recebidos;
- tempo de bloqueio de leitura do microfone;
- instante do primeiro bloco do Gemini;
- instante da primeira amostra enviada ao I²S.

Sem essas medidas, o diagnóstico fica limitado à leitura estática do código e ao relato do usuário.

## 4. Achados na ponte Python

Arquivo: `server/peti_live_bridge.py`.

### 4.1 Envio do áudio ao dispositivo é feito dentro do leitor do Gemini

Em `read_gemini()`, cada parte de áudio recebida é enviada diretamente:

```python
await send_binary(bytes(audio))
```

`send_binary()` aguarda `websocket.send()` sob um `send_lock`. Não há uma fila limitada independente entre o leitor do Gemini e o transmissor local.

Se o envio ao ESP32 ficar lento ou sofrer backpressure, a tarefa que lê o fluxo Gemini também fica aguardando a transmissão local.

### 4.2 Entrada do microfone também é encaminhada sequencialmente

Em `read_device()`, cada pacote binário recebido do ESP32 chama e aguarda `session.send_realtime_input()`. Não há fila limitada nem métricas de duração dessa operação.

Esses pontos não provam isoladamente a causa dos cortes, mas mostram que a ponte não desacopla os ritmos de recepção e envio. Devem ser corrigidos com filas assíncronas limitadas, política de backpressure e métricas de latência, sem permitir acúmulo ilimitado de áudio antigo.

## 5. Comparação com a implementação XiaoZhi da mesma placa

A adaptação XiaoZhi XH-S3E-AI arquivada no Box usava:
- entrada e saída configuradas em 16 kHz;
- I²S simplex com barramentos separados para microfone e alto-falante;
- configuração I²S de 32 bits de largura de dados/slot automático;
- escrita do alto-falante convertendo PCM16 para amostras de 32 bits;
- `i2s_channel_write(..., portMAX_DELAY)`, ou seja, a rotina de escrita aguardava o I²S;
- tarefas dedicadas no `AudioService` para entrada, saída e codificação/decodificação;
- filas separadas para codificação, decodificação e reprodução.

O PETIT alterou dois aspectos importantes da saída:
1. usa a taxa nativa do áudio de retorno do Gemini, 24 kHz, em vez dos 16 kHz da configuração XiaoZhi da placa;
2. usa dados/slots I²S de 16 bits e escrita sem espera, em vez do caminho de saída com amostras de 32 bits e escrita bloqueante do XiaoZhi.

A taxa de 24 kHz **não é, por si só, um erro**: é a taxa de saída PCM16 little-endian documentada para o Gemini Live. O que permanece pendente é validar o enquadramento de slots, alinhamento e temporização de I²S a 24 kHz com o amplificador físico da XH-S3E-AI.

A principal lição a preservar do XiaoZhi é a arquitetura: entrada, processamento e saída de áudio em tarefas/filas separadas, em vez de depender de um único loop cooperativo.

## 6. Confronto com a sugestão recebida do Claude

| Sugestão | Resultado desta análise |
|---|---|
| Gravar retorno do Gemini em WAV antes do WebSocket | **Aprovada como teste de isolamento.** Ainda não executada. |
| I²S de saída em 24 kHz / PCM16 | Já está configurado no PETIT; não é uma correção nova. Precisa validar o slot físico. |
| `WiFi.setSleep(false)` | Já está presente no `connectWiFi()`. Não repetir como primeira correção. |
| Buffer de 200–300 ms antes de começar a tocar | Correto como valor inicial de pré-buffer para ensaio, mas deve ser medido; não define sozinho o tamanho total do ring. |
| Duplicar mono em estéreo | Não aplicar sem evidência do formato exigido pelo amplificador. O perfil XiaoZhi da placa usa modo mono. |
| Ping como diagnóstico | Pode ser informação auxiliar; não mede underrun de I²S nem continuidade do buffer de áudio. |

## 7. Pesquisa externa e referências técnicas

### Formatos oficiais do Gemini Live
A documentação do Google especifica:
- entrada: PCM bruto, 16 bits, little-endian, 16 kHz;
- saída: PCM bruto, 16 bits, little-endian, 24 kHz;
- reprodução em streaming com gestão cuidadosa de buffers para baixa latência.

Referências:
- https://ai.google.dev/gemini-api/docs/live-api/capabilities
- https://cloud.google.com/vertex-ai/generative-ai/docs/live-api

### Implementação pública de referência: RIO
O projeto público RIO para ESP32-S3/Gemini Live documenta:
- tarefas separadas para microfone, alto-falante e rede;
- buffer de áudio em PSRAM;
- contadores distintos de drops, playback underruns e overflows;
- necessidade de não bloquear a recepção de rede enquanto o alto-falante reproduz.

Repositório: https://github.com/mk14ray/RIO-XIAO-ESP32-S3-Gemini-Live-Voice-Assistant

**Limite da comparação:** RIO usa XIAO ESP32-S3 Sense e MAX98357A, não a placa XH-S3E-AI. Sua arquitetura e telemetria são referências conceituais; pinagem, circuitos, buffers e valores de calibração não devem ser copiados para o PETIT.

## 8. Diagnóstico consolidado

Achados confirmados pela leitura do código:
1. Captura de microfone faz leitura I²S com espera de até 25 ms dentro do mesmo loop que atende WebSocket e saída.
2. A leitura continua sendo executada e descartada durante a fala do assistente.
3. O buffer de saída tem capacidade para aproximadamente 0,68 s de PCM a 24 kHz/16 bits.
4. Não há pré-buffer mínimo antes do início da reprodução.
5. Um bloco recebido é descartado inteiro quando não cabe no buffer.
6. A escrita I²S usa timeout zero e falhas/underruns não são contabilizados.
7. A ponte Python aguarda o envio de cada bloco ao ESP32 dentro da mesma tarefa que lê o Gemini.

Causas mais prováveis:
- competição temporal entre captura, WebSocket e playback no loop do firmware;
- falta de pré-buffer para absorver jitter/rajadas;
- escrita I²S sem espera e sem telemetria de falhas;
- backpressure entre recebimento Gemini e envio WebSocket na ponte.

Ainda não comprovado:
- se o áudio já chega defeituoso do Gemini/ponte;
- se o amplificador da placa exige slots I²S de 32 bits;
- o percentual de contribuição de Wi-Fi, Python, SDK Gemini ou hardware para os 5–10 s de latência.

## 9. Plano de correção proposto

### Fase A — Isolar origem do áudio
1. Gravar a resposta de áudio recebida do Gemini em WAV, antes de `send_binary()`, usando PCM mono, 16 bits, little-endian, 24 kHz.
2. Ouvir o WAV no computador.
3. Se o WAV estiver limpo, concentrar correção no transporte local, buffer, I²S e amplificador. Se também estiver picotado, investigar o fluxo recebido do Gemini/ponte.

### Fase B — Reestruturar o firmware
1. Separar captura I²S, rede/WebSocket e reprodução em tarefas independentes.
2. Criar fila limitada entre rede e reprodução; usar PSRAM para o buffer de áudio se a medição justificar.
3. Começar playback somente após pré-buffer configurável (primeiro ensaio: 200–300 ms).
4. Fazer a tarefa de reprodução alimentar o I²S continuamente, com espera/timeout finito apropriado e tratamento de escritas parciais.
5. Drenar o microfone numa tarefa própria durante a fala, sem bloquear WebSocket nem reprodução.
6. Manter o comportamento half-duplex atual até validar AEC/barge-in; não introduzir full-duplex sem teste.

### Fase C — Reestruturar a ponte
1. Adicionar filas assíncronas limitadas nos dois sentidos.
2. Desacoplar `session.receive()` do envio binário ao ESP32.
3. Registrar duração de leitura, envio, tamanho dos blocos e profundidade das filas.
4. Definir política explícita de backpressure sem acumular áudio antigo.

### Fase D — Validar I²S na XH-S3E-AI
1. Comparar saída atual (24 kHz, PCM16/slot atual) com uma configuração compatível de slot de 32 bits mantendo a amostra PCM16.
2. Não alterar GPIOs.
3. Não duplicar canais sem comprovação de que o amplificador espera estéreo.
4. Usar WAV conhecido e tom de teste antes de retestar a conversa Gemini.

### Fase E — Critérios de aceitação
- WAV recebido do Gemini limpo e inteligível.
- Sem underruns durante resposta normal.
- Sem overflows/drops durante o teste definido.
- Escritas I²S com erro/timeout contabilizados e sem perda silenciosa.
- Tarefas de rede e reprodução não bloqueadas pela captura.
- Latência medida por etapa, em vez de estimada apenas pela experiência.
- Conversação compreensível e estável em testes repetidos.

## 10. Estado das alterações

**Nenhuma correção foi aplicada nesta etapa.** Não houve alteração do firmware, da ponte Python, dos pinos, da taxa I²S ou do hardware. Nenhum novo upload foi executado.

Este registro descreve uma análise estática e um plano de correção. A hipótese principal está bem fundamentada no código, mas a correção só será considerada concluída após WAV de isolamento, implementação, compilação e teste físico.

## 11. Segurança

- Não incluir `.env`, `peti_secrets.h`, chaves Gemini, chave de dispositivo ou senha Wi-Fi em relatórios públicos.
- Manter a ponte WebSocket somente na rede privada confiável.
- Não publicar o conteúdo do arquivo de configuração privado.
