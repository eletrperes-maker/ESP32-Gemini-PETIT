# Registro técnico — falhas de rede e diagnóstico DNS do PETI VOICE 1.1.0

**Data:** 16/12/2026  
**Projeto:** PETIT com AI / PETI VOICE 1.1.0  
**Placa:** SparkleIoT XH-S3E-AI V1.0 — ESP32-S3-WROOM N16R8  
**Ambiente registrado:** Arduino CLI 1.6.0; Arduino-ESP32 Core 3.3.12; Windows; monitor serial 115200 baud; porta usada nos testes: COM5.  
**Estado geral:** causa raiz da falha DNS ainda não identificada. Patch de diagnóstico da Etapa 1 preparado; compilação, upload e teste físico ainda pendentes.

---

## 1. Resumo executivo

O ESP32-S3 conecta ao Wi-Fi e recebe endereço IP, mas não consegue resolver o hostname do token broker Cloudflare:

`petit-token-broker.eletrperes-f47.workers.dev`

O retorno registrado em `WiFi.hostByName()` foi `-54`. Como a resolução DNS falha, os testes seguintes feitos anteriormente não permitem concluir que exista um defeito independente em TCP, TLS, HTTPS, token ou Gemini Live.

Em paralelo, o mesmo hostname foi resolvido no computador, que completou conexão TCP/443 e uma requisição HTTPS IPv4 à rota pública `/health`, recebendo HTTP 200. Isso indica que o Worker estava acessível a partir do computador naquele teste; não prova que o ESP32 tenha o mesmo caminho de rede.

**Decisão:** isolar a Etapa 1. A próxima compilação fará somente a consulta DNS inicial e, se necessário, uma segunda consulta após aplicar DNS público temporário no ESP32. O firmware de teste interrompe deliberadamente o fluxo antes de TCP, TLS, HTTPS, emissão de token e WSS. Nenhuma chave ou token será enviado.

## 2. Evidências registradas

| Evidência | Resultado | Interpretação permitida |
|---|---|---|
| Wi-Fi no ESP32-S3 | Conectado; IP observado `192.168.100.77` | Associação Wi-Fi e obtenção de IP funcionaram naquele teste. |
| RSSI | Aproximadamente -64 a -70 dBm | Sinal observado; não prova qualidade de DNS ou acesso externo. |
| DNS no ESP32 | `WiFi.hostByName(): -54`; hostname sem IPv4 resolvido | Falha de resolução é o primeiro bloqueio confirmado. |
| TCP IPv4/443 no ESP32 | Não executado quando DNS falhou | Não classificar como falha TCP confirmada. |
| TLS no ESP32 | Registro anterior mostrou falha / erro genérico | Inconclusivo enquanto a resolução do hostname não passa. |
| HTTPClient | Código negativo / mensagem “connection refused” | Não é uma resposta HTTP do Worker; não prova erro HTTP 4xx/5xx nem rejeição da chave. |
| PC na mesma rede de teste | DNS IPv4 resolveu o hostname; TCP 443 conectou; `curl -4` recebeu HTTP 200 em `/health` | O endpoint estava acessível pelo PC. |
| Worker `/health` | `ok=true`, `liveTokenConfigured=true`, `researchConfigured=false`; modelo Live `gemini-4-live` | Saúde e configuração do broker observadas pelo PC; não valida o ESP32. |
| Microfone no firmware diagnóstico | `mic_lidos` aumentou; `erros_i2s=0`; `overflows=0`; `mic_enviados=0` | Aquisição I²S foi observada; o envio não começou porque não havia sessão/token. |
| DNS original salvo no Box | `181.213.132.4` e `181.213.132.5`, no arquivo de referência de 12/12/2026 | Pista do DNS entregue anteriormente; confirmar o valor efetivo no novo teste. |

Os endereços IPv4 retornados pelo DNS do computador (`104.21.57.82` e `172.67.161.142`) são apenas observações daquele teste e **não devem ser fixados no firmware de produção**.

## 3. Causas possíveis — nenhuma confirmada ainda

### Hipótese A — DNS entregue por DHCP não responde corretamente ao ESP32

O roteador/rede pode ter entregue servidores DNS que não estão respondendo, não alcançam o domínio ou interagem de maneira diferente com a pilha de rede do ESP32. O arquivo de DNS original é uma evidência histórica, não prova de que essa seja a causa atual.

**Como testar:** registrar os DNS recebidos e repetir a consulta ao mesmo hostname depois de configurar temporariamente `1.1.1.1` e `8.8.8.8` diretamente na interface Wi-Fi do ESP32.

### Hipótese B — interação entre IPv4, IPv6 e resolução do lwIP

Há relatos públicos no projeto Arduino-ESP32 de `hostByName()` retornando `-54` em sintomas semelhantes. Um issue do ESP-IDF documenta limitações históricas de seleção de endereços em chamadas `getaddrinfo(AF_UNSPEC)` em redes IPv4/IPv6. Isso torna a hipótese plausível, mas não identifica a causa deste PETIT: a placa utiliza Core 3.3.12 e precisamos observar o resultado no equipamento.

**Como testar depois da Etapa 1:** registrar se há IPv6 global disponível; comparar o hostname por IPv4 e IPv6 em um diagnóstico dedicado; testar a mesma placa em outra rede (por exemplo, hotspot móvel); só então avaliar ajuste de pilha ou versão.

### Hipótese C — restrição da rede a consultas DNS externas

A rede pode bloquear ou filtrar consultas aos DNS públicos, mesmo que o computador consiga resolver nomes usando outro caminho, cache ou servidor configurado.

**Como testar:** verificar se a tentativa com DNS público foi aplicada; observar se o novo `hostByName()` falha ou passa; repetir em outra rede independente.

### Hipótese D — limitação de memória/heap durante TLS

Existe um relato público específico de ESP32-S3 N16R8 no qual o mantenedor levantou, como hipótese, o consumo de memória do SSL. Isso **não explica a falha DNS atual** e não deve orientar uma alteração agora: primeiro a placa precisa resolver o hostname. Heap, maior bloco livre e memória PSRAM poderão ser medidos na etapa TLS caso DNS e TCP passem, mas TLS continue falhando.

### Hipótese E — problema no Worker, credencial ou token

No momento, não é a hipótese principal. A requisição do ESP32 não chegou a obter uma resposta HTTP do Worker e o teste do PC recebeu HTTP 200 em `/health`. Autenticação, chave do dispositivo e emissão de token só devem ser investigadas quando o ESP32 completar DNS, TCP/TLS e receber resposta HTTP.

## 4. Soluções e ordem de investigação

| Ordem | Situação observada | Próxima ação |
|---|---|---|
| 1 | DNS DHCP falha, DNS público resolve | Registrar que a troca de DNS resolveu a primeira barreira. Manter a troca apenas como configuração temporária durante o diagnóstico; confirmar persistência/comportamento ao reconectar antes de decidir uma solução definitiva. |
| 2 | DNS DHCP e DNS público falham | Não avançar para TLS. Capturar DNS, gateway, máscara, estado IPv6 e resultado em outra rede; investigar a pilha DNS/lwIP. |
| 3 | DNS passa, TCP/443 falha | Investigar rota, firewall, isolamento de clientes, acesso externo e bloqueios da rede. |
| 4 | TCP passa, TLS falha | Verificar horário/NTP, cadeia de CA, SNI/hostname, heap e maior bloco livre. Continuar exigindo validação real do certificado. |
| 5 | TLS passa, mas `/health` falha | Examinar status HTTP real, rota e resposta do Worker. Separar código HTTP positivo de erro local de transporte negativo. |
| 6 | `/health` passa, emissão de token falha | Inspecionar autenticação do dispositivo, configuração do Worker, corpo/JSON e resposta sem imprimir valores secretos. |
| 7 | Token passa, WSS/Gemini falha | Investigar handshake WSS, cabeçalho de autenticação, mensagem setup e resposta `setupComplete`. |
| 8 | WSS e setup passam, áudio falha | Investigar envio PCM16/16 kHz, recepção PCM16/24 kHz, filas, buffers, drops e playback separadamente. |

## 5. Patch da Etapa 1 preparado em 16/12/2026

Arquivo de trabalho entregue separadamente como `PETI_VOICE_LIVE_ETAPA1_DNS.txt`. SHA-256:

`09c7866031ee28deacd93f1209a9f5eb8b38456bb843541c89de051ef1999721`

O patch:

1. Ativa o modo de teste único `PETI_DNS_STAGE_ONLY 1`.
2. Omite NTP, pois relógio sincronizado é requisito de TLS, não do teste DNS.
3. Registra gateway, máscara e DNS primário/secundário recebidos.
4. Executa `WiFi.hostByName()` para o hostname real do Worker.
5. Somente se falhar, tenta `WiFi.setDNS(1.1.1.1, 8.8.8.8)` em runtime e repete a resolução.
6. Registra `WiFi.setDNS`, DNS após a configuração e IPv4 resolvido (ou falha).
7. Para depois do DNS: não executa TCP, TLS, HTTPS, token ou Gemini WSS.
8. Executa uma vez por boot de teste e deixa o dispositivo em estado de diagnóstico.

O patch **não** altera o roteador, não grava DNS em NVS, não apaga credenciais, não usa `setInsecure()`, não modifica o Worker e não altera a API `v1beta` ou o cabeçalho `Authorization: Token`.

**Validação do patch:** revisão estática do arquivo concluída. **Pendente:** compilação com o ambiente completo e o `peti_secrets.h` local, upload na COM5 e leitura do monitor serial. Não afirmar que a correção funcionou até receber o novo log.

## 6. Regras de segurança e prevenção de repetição

- Não publicar `peti_secrets.h`, `.env`, senhas de Wi-Fi, API keys, device keys, tokens ou dumps que contenham esses dados.
- Não imprimir token, chave ou senha na Serial/OLED.
- Não usar `setInsecure()` como solução nem desativar validação de certificado.
- Não usar `erase-all`, não apagar NVS e não substituir a ponte Python fallback durante o diagnóstico DNS.
- Não fixar IPs Cloudflare observados em um teste: endereços podem mudar e não substituem DNS no projeto portátil.
- Não classificar handshake TLS como defeito de certificado quando DNS ainda não foi resolvido.
- Não chamar erro negativo de transporte de “resposta HTTP do Worker”.
- Registrar separadamente: compilação, upload, Wi-Fi, DNS, TCP, TLS, HTTP/Worker, token, WSS/setup e áudio.
- Manter a PETI VOICE 1.0.6 com ponte Python local como contingência até a arquitetura direta passar nos critérios de aceitação.
- Toda nova etapa deve partir de uma versão identificada, com backup, alteração mínima, compilação e teste documentados.

## 7. Referências técnicas consultadas

- Arduino-ESP32 Core 3.3.12 — declaração de `WiFi.setDNS()` e `WiFi.dnsIP()`: https://github.com/espressif/arduino-esp32/blob/3.3.12/libraries/WiFi/src/WiFiSTA.h
- Arduino-ESP32 Core 3.3.12 — implementação de `WiFi.setDNS()`: https://github.com/espressif/arduino-esp32/blob/3.3.12/libraries/WiFi/src/WiFiSTA.cpp
- Arduino-ESP32 issue #10301 — sintoma semelhante de `hostByName()` com erro `-54`; o relato é de outra versão/placa e não prova a causa do PETIT: https://github.com/espressif/arduino-esp32/issues/10301
- ESP-IDF issue #13255 — comportamento de DNS/getaddrinfo em ambientes IPv4/IPv6: https://github.com/espressif/esp-idf/issues/13255
- ESP32-S3 N16R8 issue #1167 — hipótese de heap/SSL levantada em outro caso; não confirma a causa do DNS atual: https://github.com/schreibfaul1/ESP32-audioI2S/issues/1167
- Google Gemini Live ephemeral tokens — exemplos atuais em `v1beta` e suporte a `Authorization: Token` para clientes sem SDK: https://ai.google.dev/gemini-api/docs/live-api/ephemeral-tokens

---

**Estado no fechamento deste registro:** patch DNS-only preparado e documentado; ainda aguardando compilação, upload e logs do hardware. A causa raiz permanece em aberto. Atualizar este documento com os resultados reais antes de passar à Etapa 2.

## 8. Rede de teste PERES1 — 16/12/2026

O usuário selecionou a rede PERES1 para repetir o diagnóstico em uma rede com acesso externo que, segundo o histórico relatado, já funcionou anteriormente. A associação atual da placa a essa rede ainda não foi testada.

Foi gerado um novo sketch DNS-only, `PETI_VOICE_LIVE_ETAPA1_DNS_PERES1.txt`, que tenta exclusivamente PERES1. A credencial é lida da NVS quando essa rede já está cadastrada; alternativamente, usa o arquivo privado `peti_secrets.h` somente se o SSID nele configurado for PERES1. Sem credenciais para a rede-alvo, o firmware retorna para o portal SoftAP existente, para cadastro local. Não tenta automaticamente outras redes salvas e não apaga a NVS.

A lógica isolada de seleção passou quatro cenários simulados com g++ (NVS com PERES1; apenas rede anterior; NVS vazia; PERES1 com senha incorreta sem fallback). **A compilação Arduino completa, upload COM5 e validação física permanecem pendentes.** Nenhuma senha foi incluída no GitHub; o arquivo privado de segredos não foi alterado.

Consulte [REGISTRO_REDE_PERES1_PETI_VOICE_1_1_0_2026-12-16.md](REGISTRO_REDE_PERES1_PETI_VOICE_1_1_0_2026-12-16.md) para o procedimento do teste na placa.



## 9. Restriçao da rede de teste ao SSID PERES1 — 16/12/2026

Para isolar a variável rede, foi preparada a compilação `PETI_VOICE_LIVE_ETAPA1_DNS_PERES1.txt`. O método `connectWiFi()` tenta somente PERES1, usando credencial armazenada na NVS ou a configuração privada apenas se ela já apontar para PERES1. Se não houver credencial compatível, inicia o portal SoftAP sem tentar a rede anterior.

A página do portal agora fixa o SSID em PERES1 (somente leitura) e o endpoint POST rejeita qualquer SSID diferente. A senha deve ser informada localmente na placa; não foi adicionada ao código nem aos registros do GitHub. Redes antigas continuam preservadas na NVS.

O sketch mantém `PETI_DNS_STAGE_ONLY 1`: mesmo após associar à PERES1, executará somente a resolução DNS do Worker e encerrará o diagnóstico antes de TCP/TLS/HTTPS/token/WSS.

Testes isolados com g++ passaram: NVS com PERES1; somente rede anterior; NVS vazia; senha incorreta para PERES1 sem fallback; configuração privada apontando para PERES1. As verificações estáticas do portal, modo DNS-only, ausência de limpeza NVS e ausência de chamada TLS insegura também passaram. **A compilação Arduino completa, upload COM5 e teste de rádio ainda precisam ser realizados.**
