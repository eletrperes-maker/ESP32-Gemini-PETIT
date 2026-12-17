# PETIT com AI — Registro de continuidade PETI VOICE 1.1.0

**Atualização consolidada:** 14/12/2026 (America/Sao_Paulo)  
**Projeto:** PETIT com AI — PETI VOICE 1.1.0  
**Hardware:** SparkleIoT XH-S3E-AI V1.0 / ESP32-S3-WROOM N16R8  
**Pasta do projeto no Box:** `Petit gemini/PETIT_1_1_0_DIRECT_GEMINI`  
**Firmware:** `PETI_VOICE_LIVE/PETI_VOICE_LIVE.ino`  
**Repositório:** [eletrperes-maker/ESP32-Gemini-PETIT](https://github.com/eletrperes-maker/ESP32-Gemini-PETIT) — branch `main`

> **Estado atual corrigido:** houve compilação e gravação bem-sucedidas pela COM5, com hashes verificados. Porém, a inspeção posterior do arquivo local `PETI_VOICE_LIVE.ino` mostrou que ele ainda contém a função antiga (`Cloudflare token broker respondeu HTTP`) e não os marcadores de diagnóstico. Assim, o upload confirmado foi do sketch antigo, não da versão instrumentada; o diagnóstico TLS ainda não foi executado.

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

## 8. Ponto exato de parada — corrigido após inspeção do arquivo local

O upload pela COM5 foi concluído e os hashes dos segmentos foram verificados. Entretanto, após o usuário executar `Select-String` no caminho exato que o script compila, a saída mostrou somente a mensagem antiga:

```cpp
Serial.printf("Cloudflare token broker respondeu HTTP %d.\\n", status);
```

A busca não encontrou `DIAGNOSTICO TOKEN PETIT`, `Resultado da requisicao` nem `TLS codigo`. Portanto, o arquivo local `PETI_VOICE_LIVE/PETI_VOICE_LIVE.ino` continuava antigo quando o script compilou e gravou a placa. O upload é real, mas não corresponde ao código instrumentado.

Estado:
- [x] Arduino CLI 1.6.0 localizada e reconhecida.
- [x] PATH temporário corrigido na sessão PowerShell usada.
- [x] Compilação concluída.
- [x] Upload pela COM5 concluído e hashes verificados.
- [x] Inspeção do arquivo local confirmou que o sketch a compilar ainda tinha a função antiga.
- [ ] Substituir o `.ino` local pelo sketch instrumentado.
- [ ] Confirmar que a pesquisa local mostra `DIAGNOSTICO TOKEN PETIT` e `TLS codigo`, e não a mensagem antiga.
- [ ] Recompilar e gravar o sketch instrumentado.
- [ ] Observar o POST de token Cloud e detalhes HTTPS/TLS no Monitor Serial.
- [ ] Receber token efêmero.
- [ ] Confirmar WSS Gemini, `setupComplete`, uplink e playback.

Não atribuir a falha ao certificado, à chave do dispositivo ou ao Worker antes de obter os logs da função instrumentada.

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

## 12. Upload pela COM5 — confirmado, mas compilou o arquivo local antigo

**Evidência:** log enviado pelo usuário no arquivo `Texto colado(20261215-022846).txt`.

- Arduino CLI 1.6.0, commit `50a0e80da`; ESP32 Arduino Core 3.3.12.
- Script executado com `-Upload -Port COM5`.
- Flash: 1.243.203 bytes (94% de 1.310.720); variáveis globais: 50.004 bytes (15%); 277.676 bytes restantes.
- Avisos não bloqueantes: `neopixelWrite()` deprecated e `sendFunctionResponses(JsonArrayConst)` não utilizada.
- `esptool v5.3.1` reconheceu ESP32-S3 QFN56 rev. 0.2 com PSRAM de 8 MB na COM5.
- Bootloader, tabela de partições, boot_app0 e aplicação foram gravados. Hash verificado para cada segmento.
- Reset via RTS e COM5 reapareceu.
- **Correção crítica do registro:** uma inspeção posterior do próprio arquivo local compilado mostrou a mensagem antiga na linha 1388 e não encontrou os marcadores da instrumentação. Portanto, o flash está confirmado, mas o firmware gravado corresponde ao sketch local antigo, não ao sketch instrumentado esperado.

## 13. Divergência entre o sketch diagnóstico e o arquivo local

O arquivo completo instrumentado existe no Box como `PETI_VOICE_LIVE_1_1_0_DIAGNOSTICO.txt` (arquivo ID `2651337587683`) e foi conferido: contém `DIAGNOSTICO TOKEN PETIT`, `Resultado da requisicao` e `getLastSSLError()`; não contém a mensagem antiga de HTTP -1. A única ocorrência textual de `setInsecure()` é um comentário que adverte para não usar esse método; não existe chamada de TLS inseguro.

O arquivo local que o script usa é `C:\\Users\\eletr\\Box\\Petit gemini\\PETIT_1_1_0_DIRECT_GEMINI\\PETI_VOICE_LIVE\\PETI_VOICE_LIVE.ino`. O comando `Select-String` no usuário retornou apenas:
```
linha 1388: Serial.printf("Cloudflare token broker respondeu HTTP %d.\\n", status);
```

### Ação pendente
1. Fazer cópia de segurança do `PETI_VOICE_LIVE.ino` local.
2. Baixar o sketch instrumentado completo, salvar/substituir no caminho exato como `PETI_VOICE_LIVE.ino`.
3. Confirmar os marcadores com `Select-String` antes de compilar.
4. Só então recompilar e gravar novamente pela COM5.

O upload da instrumentação ainda não aconteceu. O motivo do HTTP -1 segue desconhecido, até que os detalhes TLS sejam registrados.

---

**Conclusão atual:** gravação pela COM5 confirmada, mas a versão instrumentada ainda precisa ser colocada no arquivo local que o script realmente compila.

## 14. Diagnóstico DNS do ESP32-S3 — 16/12/2026

O firmware direto PETI VOICE 1.1.0 foi observado conectando ao Wi-Fi e recebendo IP, mas `WiFi.hostByName()` falhou ao resolver o hostname do Worker, com retorno `-54`. O PC resolveu o mesmo hostname e obteve HTTP 200 em `/health`; portanto, a evidência aponta primeiro para a resolução DNS no dispositivo/rede, sem ainda comprovar falha independente de TCP, TLS, autenticação ou Gemini.

Foi preparado um patch separado `PETI_VOICE_LIVE_ETAPA1_DNS.txt`, que testa primeiro o DNS recebido por DHCP e, se falhar, aplica `WiFi.setDNS(1.1.1.1, 8.8.8.8)` apenas em runtime e repete a resolução. A compilação de teste é interrompida antes de TCP/TLS/HTTPS/token/WSS. A API `setDNS` e o getter `dnsIP` existem no Arduino-ESP32 Core 3.3.12.

**Compilação, upload COM5 e teste físico pendentes.** Não afirmar resolução até que um novo log mostre retorno DNS válido. As hipóteses (DNS DHCP, IPv4/IPv6/lwIP, bloqueio DNS externo e, apenas em fase posterior, heap/TLS) e os critérios de diagnóstico estão no documento [REGISTRO_TECNICO_FALHAS_DNS_PETI_VOICE_1_1_0_2026-12-16.md](REGISTRO_TECNICO_FALHAS_DNS_PETI_VOICE_1_1_0_2026-12-16.md). A ponte Python local permanece como fallback.

## 15. Rede-alvo PERES1 — 16/12/2026

O usuário selecionou PERES1 para a próxima rodada de diagnóstico por ser uma rede que, segundo o histórico relatado, apresenta acesso externo funcional. A conectividade atual do PETIT nessa rede ainda precisa ser confirmada fisicamente.

Foi preparado o sketch `PETI_VOICE_LIVE_ETAPA1_DNS_PERES1.txt`, preservando `PETI_DNS_STAGE_ONLY 1`. Nesta compilação, `connectWiFi()` consulta a NVS e tenta exclusivamente PERES1; usa a senha guardada para PERES1 ou o arquivo privado `peti_secrets.h` somente se o SSID configurado nele também for PERES1. Se não houver credenciais de PERES1, retorna falha e o fluxo existente abre o portal SoftAP, agora com SSID fixo PERES1 e validação no POST para rejeitar qualquer outro SSID. A senha é digitada localmente. A rotina não tenta a rede anterior, não apaga NVS e não modifica `peti_secrets.h`.

Quatro testes simulados da lógica isolada passaram com g++; um quinto caminho confirmou o uso da configuração privada quando o SSID nela também é PERES1. As verificações estáticas do sketch e do portal passaram: PERES1 presente na NVS; somente a rede antiga presente; NVS vazia; PERES1 com senha inválida sem fallback. **A compilação completa do sketch Arduino, upload COM5 e teste de rádio ainda não foram executados nesta sessão**: `arduino-cli` e o arquivo privado local não estão disponíveis neste ambiente.

Registro detalhado: [REGISTRO_REDE_PERES1_PETI_VOICE_1_1_0_2026-12-16.md](REGISTRO_REDE_PERES1_PETI_VOICE_1_1_0_2026-12-16.md). SHA-256 do sketch: `19c908514f0ee17f13be1cf2958bbc9f9e9b89484752e900325f0b2eaba46afe`.



**Revisão do portal:** o campo SSID é somente leitura com valor PERES1; o servidor valida o SSID no POST. A senha não aparece em logs nem no código versionado.

## 7. Falha de compilação por sketch duplicado — log 17/12/2026 00:33

**Evidência:** arquivo de log enviado pelo usuário `Texto colado(20261217-003302).txt`.

O comando executado foi `COMPILAR_E_UPLOAD_COM5.ps1 -Port COM5`, com `Upload: False`. A seleção dos marcadores confirmou que o sketch principal continha PERES1, `PETI_DNS_STAGE_ONLY 1` e `WiFi.setDNS()`.

### Causa identificada

O Arduino CLI compilou dois arquivos .ino na mesma pasta de sketch:

- `PETI_VOICE_LIVE.ino` — arquivo principal.
- `PETI_VOICE_LIVE1512.ino` — cópia/versão adicional localizada no mesmo diretório.

O segundo arquivo repetiu definições globais do primeiro, produzindo erros de redefinition, entre eles `PETI_ROOT_CA_BUNDLE`, `wifiPreferences`, `setupServer`, `portalActive`, `liveToken`, `webSocket`, handles I²S e diversas funções.

### Resultado e impacto

- A compilação terminou com `exit status 1`.
- O script informou `Compilacao falhou. Nenhum upload foi executado.`
- **Não foi gravado firmware novo na placa nesta tentativa.**
- A seleção PERES1/DNS não chegou a ser validada pelo compilador, pois o processo foi interrompido pelas definições duplicadas.

### Correção segura

Mover `PETI_VOICE_LIVE1512.ino` para uma pasta de backup fora de `PETI_VOICE_LIVE`, preservando o arquivo e seu conteúdo. Não excluir o backup e não deixar outros arquivos .ino auxiliares dentro da pasta do sketch.

Antes de recompilar, listar os arquivos .ino da pasta e confirmar que o único sketch compilável é `PETI_VOICE_LIVE.ino`. Em seguida repetir a compilação sem `-Upload`.

### Observações adicionais

- Avisos `neopixelWrite()` deprecated são avisos, não a causa fatal desta compilação.
- O compilador selecionou corretamente a biblioteca WiFi do ESP32 Core 3.3.12; as bibliotecas WiFiNINA/WiFiEspAT listadas como não utilizadas não causaram a falha.
- O resultado de Flash/RAM do build não foi concluído, portanto não registrar valores finais de memória para esta tentativa.

