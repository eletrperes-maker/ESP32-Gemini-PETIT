# PETIT com AI — Registro de continuidade PETI VOICE 1.1.0

**Atualização consolidada:** 14/12/2026 (America/Sao_Paulo)  
**Projeto:** PETIT com AI — PETI VOICE 1.1.0  
**Hardware:** SparkleIoT XH-S3E-AI V1.0 / ESP32-S3-WROOM N16R8  
**Pasta do projeto no Box:** `Petit gemini/PETIT_1_1_0_DIRECT_GEMINI`  
**Firmware:** `PETI_VOICE_LIVE/PETI_VOICE_LIVE.ino`  
**Repositório:** [eletrperes-maker/ESP32-Gemini-PETIT](https://github.com/eletrperes-maker/ESP32-Gemini-PETIT) — branch `main`

> **Estado atual:** o sketch diagnóstico 1.1.0 compilou com sucesso no PC do projeto. O upload desta compilação diagnóstica pela COM5 ainda NÃO foi confirmado. A tela permanece associada ao sintoma “Buscando token Cloud”; a causa técnica exata ainda depende dos novos logs após a gravação.

---

## 1. Objetivo e arquitetura preservada

A PETI VOICE 1.1.0 pretende operar sem depender do PC ou da ponte Python durante o uso normal: a ESP32-S3 solicita um token efêmero ao Worker Cloudflare por HTTPS e abre uma sessão Gemini Live diretamente por WSS/TLS. O Worker emite a credencial; não deve retransmitir o áudio.

A baseline PETI VOICE 1.0.6 e a ponte Python devem permanecer disponíveis como fallback até a 1.1.0 passar pelos testes de aceitação. PETIT continua separado de CARAMELO, BLEU e XiaoZhi oficial.

## 2. Hardware e ambiente de desenvolvimento

- Placa: SparkleIoT XH-S3E-AI V1.0.
- Módulo: ESP32-S3-WROOM N16R8, 16 MB Flash / 8 MB PSRAM.
- Porta de gravação validada anteriormente: COM5.
- Monitor Serial: 115200 baud.
- Arduino CLI: 1.6.0.
- Arduino CLI reportada pelo PC: Commit `50a0e80da`, Date `2026-11-10T15:30:44Z`.
- ESP32 Arduino Core: 3.3.12.
- Script: `scripts/COMPILAR_E_UPLOAD_COM5.ps1`.

Pinagem mantida conforme a versão de trabalho: microfone I²S GPIO4/5/6; alto-falante I²S GPIO7/15/16; amplificador GPIO17; LED RGB GPIO48; SET/BOOT GPIO0; volume + GPIO40; volume − GPIO39; OLED SSD1306 SDA GPIO41 e SCL GPIO42, endereço 0x3C.

## 3. Cloudflare Worker — verificação existente

Worker: `petit-token-broker`  
Endpoint configurado no firmware: `https://petit-token-broker.eletrperes-f47.workers.dev`

A rota `/health` foi testada no navegador e retornou:

```json
{
  "ok": true,
  "service": "petit-token-broker-peti-1.1.0",
  "liveTokenConfigured": true,
  "researchConfigured": false,
  "liveModel": "gemini-4-live",
  "researchModel": "gemini-4-neon"
}
```

Interpretação:
- `ok=true` confirma que o endpoint de saúde do Worker respondeu.
- `liveTokenConfigured=true` indica que a configuração Secret necessária ao fluxo Live está presente no Worker; não comprova que a ESP32 conseguiu concluir o POST e receber um token.
- `researchConfigured=false` refere-se à configuração separada de pesquisa e não é, por si só, prova de falha do token Live.

A rota de emissão utilizada pelo firmware é `POST /api/v1/token`, com JSON `{}`, cabeçalho `Content-Type: application/json` e cabeçalho de autenticação `X-PETI-DEVICE-KEY`. Abrir essa rota no navegador com GET não substitui o teste POST do firmware.

## 4. Sintoma e evidências anteriores ao patch de diagnóstico

Foi relatado que a tela da PETIT fica procurando o token Cloud / exibindo “Buscando token Cloud”.

Nos logs anteriores do firmware:
- Wi-Fi conectava e obtinha endereço IP.
- A inicialização do microfone I²S e do alto-falante I²S era indicada como concluída.
- `mic_lidos` aumentava; `erros_i2s=0` e `overflows=0` nos registros observados.
- `mic_enviados=0` e `Live=aguardando`, coerentes com uma sessão Live ainda não estabelecida.
- A tentativa do broker retornava `HTTP -1`.

`HTTP -1` é um código negativo de erro local de transporte/conexão do cliente HTTP; não é uma resposta HTTP emitida pelo Worker. Antes da instrumentação, o firmware não imprimia detalhes suficientes para separar falha de DNS/conexão, handshake TLS, certificado, tempo de rede ou outra falha de transporte. A causa exata permanece não determinada.

## 5. Ajuste aplicado no código — instrumentação de requestLiveToken()

Foi preparada uma versão completa do sketch com alteração restrita à função `requestLiveToken()`. O objetivo é obter diagnóstico sem expor credenciais.

A instrumentação adicionada:
1. Registra se o Wi-Fi está conectado, IP local e RSSI.
2. Registra o horário Unix antes do NTP e após a sincronização.
3. Mantém o bloqueio seguro: se o relógio não sincronizar dentro do prazo, cancela HTTPS.
4. Mantém a cadeia de certificados raiz `PETI_ROOT_CA_BUNDLE` ativa.
5. Registra se `https.begin()` falha.
6. Registra o resultado do POST e, quando negativo, a descrição de `HTTPClient::errorToString()`.
7. Consulta `WiFiClientSecure::getLastSSLError()` para obter código e detalhe TLS quando disponíveis.
8. Em HTTP 200, registra o resultado da análise JSON e se um token efêmero válido foi recebido, sem imprimir o token.
9. Nunca imprime o valor de `PETI_DEVICE_KEY`, o token efêmero ou o corpo completo da resposta.

**Segurança preservada:** não foi usado `setInsecure()`; a validação TLS não foi removida; o arquivo local `peti_secrets.h` deve continuar separado e não versionado. Não apagar NVS nem usar `erase-all`.

O original `PETI_VOICE_LIVE.ino` no Box foi preservado. Há um artefato de código diagnóstico em texto na pasta do sketch, chamado `PETI_VOICE_LIVE_1_1_0_DIAGNOSTICO.txt`; esse artefato .txt não substitui o arquivo .ino que deve ser compilado localmente.

## 6. Correção do ambiente Arduino CLI no Windows

A tentativa inicial do script a partir de `C:\Users\eletr\Desktop` com caminho relativo falhou porque o PowerShell não estava na pasta do projeto.

A execução pelo caminho absoluto encontrou o script, mas foi interrompida com a mensagem `arduino-cli nao encontrado no PATH`.

O executável foi localizado em:

```text
C:\Program Files\Arduino IDE\resources\app\lib\backend\resources\arduino-cli.exe
```

Foi ajustado o PATH apenas para a sessão atual do PowerShell:

```powershell
$env:Path = "C:\Program Files\Arduino IDE\resources\app\lib\backend\resources;$env:Path"
arduino-cli version
```

O PC confirmou:

```text
arduino-cli Version: 1.6.0 Commit: 50a0e80da Date: 2026-11-10T15:30:44Z
```

Esse ajuste é temporário e vale para a janela atual. Manter essa mesma janela aberta durante o próximo comando, ou repetir a configuração do PATH em outra sessão.

## 7. Resultado de compilação confirmado

O usuário executou a compilação do sketch diagnóstico e compartilhou a saída:

```text
Sketch uses 1242787 bytes (94%) of program storage space. Maximum is 1310720 bytes.
Global variables use 49996 bytes (15%) of dynamic memory, leaving 277684 bytes for local variables. Maximum is 327680 bytes.
Compilacao concluida. Binario gerado em: C:\Users\eletr\Box\Petit gemini\PETIT_1_1_0_DIRECT_GEMINI\PETI_VOICE_LIVE\build
Upload nao solicitado. Para gravar, feche o Monitor Serial e execute com -Upload -Port COM5.
```

Resumo numérico:
- Flash usada: 1.242.787 / 1.310.720 bytes (94%).
- Margem de Flash: 67.933 bytes.
- Variáveis globais: 49.996 / 327.680 bytes (15%).
- RAM dinâmica restante indicada pelo compilador: 277.684 bytes.
- Resultado: compilação concluída, binário gerado.

A compilação comprova que o código passou pelo compilador Arduino nesse ambiente. Ela não comprova upload, obtenção de token, conexão WSS ou conversa de voz.

## 8. Ponto exato de parada

Após a confirmação da versão Arduino CLI 1.6.0, foi orientado executar o script com `-Upload -Port COM5` usando o caminho absoluto. Até a consolidação deste registro, ainda não foi recebido o log dessa execução após a correção do PATH.

Portanto:
- [x] Arduino CLI 1.6.0 localizada e reconhecida.
- [x] PATH temporário corrigido na janela de PowerShell usada.
- [x] Compilação diagnóstica concluída.
- [ ] Upload da compilação diagnóstica pela COM5 confirmado.
- [ ] POST real da ESP32 para `/api/v1/token` concluído e token efêmero recebido.
- [ ] WSS/TLS com Gemini Live estabelecido e `setupComplete` confirmado.
- [ ] Áudio do microfone enviado ao Gemini.
- [ ] Áudio de resposta recebido e reproduzido sem cortes persistentes.
- [ ] Teste completo da sessão, reconexão, GoAway e retomada aprovado.

Não afirmar que a PETIT está conversando com Gemini Live diretamente até validar os itens pendentes no hardware.

## 9. Próximo comando — upload diagnóstico

Pré-condições: manter a mesma janela PowerShell em que o PATH foi corrigido; fechar o Monitor Serial; confirmar que a placa correta está conectada em COM5.

Executar:

```powershell
& "C:\Users\eletr\Box\Petit gemini\PETIT_1_1_0_DIRECT_GEMINI\scripts\COMPILAR_E_UPLOAD_COM5.ps1" -Upload -Port COM5
```

O script recompila e solicita a gravação. Guardar o log completo do upload.

Após gravação bem-sucedida:
1. Abrir o Monitor Serial em 115200 baud.
2. Aguardar a tentativa de token.
3. Copiar as linhas do bloco `DIAGNOSTICO TOKEN PETIT`, em especial horário Unix, resultado da requisição, erro HTTPClient, código TLS e detalhe TLS.
4. Não compartilhar chave, token ou credenciais.

## 10. Interpretação dos próximos resultados

- Se NTP falhar, investigar sincronização de horário e conectividade DNS/NTP; a rotina cancela TLS sem relógio confiável.
- Se o resultado HTTP for negativo, usar a descrição HTTPClient e o detalhe TLS para localizar falha de transporte/handshake.
- Se houver código HTTP positivo, o servidor respondeu; analisar o status (por exemplo, autenticação, rota ou erro do Worker) sem confundi-lo com `HTTP -1`.
- Se vier HTTP 200 e JSON inválido ou sem token, investigar o formato da resposta do Worker.
- Se o token for recebido, avançar para WSS Gemini e confirmação de `setupComplete`; só depois investigar envio de áudio e playback.

## 11. Regras de preservação

- Manter a ponte Python PETI VOICE 1.0.6 como fallback até a 1.1.0 ser aprovada.
- Não substituir ou apagar o sketch original de referência sem backup.
- Não compartilhar nem versionar `peti_secrets.h`, chaves, senhas Wi-Fi ou tokens.
- Não imprimir segredos na Serial ou OLED.
- Não usar `setInsecure()`, `erase-all` ou apagar NVS durante este diagnóstico.
- Não mudar pinagem, clocks ou parâmetros de áudio durante a investigação do token.
- Registrar separadamente compilação, upload, autenticação Cloudflare, sessão Gemini e validação de áudio.

---

**Conclusão:** a compilação do sketch com diagnóstico está aprovada e o ambiente Arduino CLI foi recuperado. O gargalo atual continua sendo a obtenção do token Cloud pela ESP32; o próximo marco é gravar a versão instrumentada na COM5 e coletar os detalhes HTTPS/TLS.

## 12. Upload do firmware diagnóstico na COM5 — confirmado

**Data do registro:** 14/12/2026 (horário local America/Sao_Paulo)  
**Evidência:** log enviado pelo usuário no arquivo `Texto colado(20261215-022846).txt`.

### Ambiente e compilação
- Arduino CLI 1.6.0, commit `50a0e80da`; PATH corrigido temporariamente na sessão PowerShell.
- Script controlado executado com `-Upload -Port COM5`.
- FQBN ESP32-S3 com UploadSpeed 921600, Flash 16M e PSRAM OPI.
- Flash indicada pelo compilador: 1.243.203 bytes (94% de 1.310.720).
- Variáveis globais: 50.004 bytes (15%); restantes 277.676 bytes.
- Avisos não bloqueantes: `neopixelWrite()` deprecated (Core recomenda `rgbLedWrite()`) e `sendFunctionResponses(JsonArrayConst)` definida, mas não usada.

### Gravação na placa
- `esptool v5.3.1` reconheceu ESP32-S3 QFN56, revisão v0.2, com PSRAM embutida de 8 MB.
- Porta reconhecida: COM5; taxa de gravação: 921600 baud.
- Bootloader, tabela de partições, boot_app0 e aplicação foram gravados.
- O esptool reportou `Hash of data verified` para cada segmento gravado.
- Aplicação gravada no endereço `0x00010000`; tamanho reportado pelo esptool: 1.243.344 bytes.
- Finalização: `Hard resetting via RTS pin...` e `New upload port: COM5 (serial)`.
- Script terminou com: `Upload enviado para COM5. Isto nao confirma validacao funcional de audio/WSS.`

### Estado após este log
- [x] Compilação diagnóstica concluída.
- [x] Firmware diagnóstico gravado na ESP32-S3 pela COM5.
- [x] Verificação de hash dos segmentos gravados aprovada.
- [x] Reset da placa solicitado via RTS.
- [ ] Boot funcional e conexão Wi-Fi verificados após o upload.
- [ ] Resultado HTTPS/TLS do POST `/api/v1/token` observado no Monitor Serial.
- [ ] Token efêmero recebido.
- [ ] WSS Gemini e `setupComplete` confirmados.
- [ ] Uplink do microfone e playback confirmados.

**Conclusão:** a pendência de gravação foi encerrada. Próximo diagnóstico: abrir o Monitor Serial em 115200 baud e coletar o bloco `DIAGNOSTICO TOKEN PETIT`, incluindo `Horario Unix validado`, `Resultado da requisicao`, `Descricao HTTP`/erro HTTPClient, `TLS codigo` e `TLS detalhe`. Não compartilhar chaves, tokens ou credenciais. A tela “Buscando token Cloud” deve ser correlacionada com esses logs; upload não comprova que o token ou a sessão Gemini funcionaram.
