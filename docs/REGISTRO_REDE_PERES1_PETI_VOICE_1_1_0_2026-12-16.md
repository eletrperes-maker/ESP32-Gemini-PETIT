# Registro técnico — seleção da rede Wi-Fi PERES1

**Data:** 16/12/2026  
**Projeto:** PETIT com AI / PETI VOICE 1.1.0  
**Placa:** SparkleIoT XH-S3E-AI V1.0 — ESP32-S3-WROOM N16R8  
**Build de trabalho:** Etapa 1 DNS-only + rede-alvo PERES1  
**Estado:** alteração de código preparada e lógica isolada testada; compilação Arduino completa, upload e teste físico ainda pendentes.

---

## 1. Motivo da alteração

O usuário selecionou a rede **PERES1** para a próxima rodada de diagnóstico, informando que ela já havia sido considerada funcional para acesso externo em testes anteriores. A seleção é uma orientação baseada no histórico relatado pelo usuário; a conectividade atual da placa nessa rede ainda não foi medida.

O objetivo é repetir o diagnóstico DNS usando uma rede diferente, para separar possível restrição/configuração da rede anterior de um problema próprio da ESP32-S3 ou da pilha DNS.

## 2. Alteração aplicada ao sketch de diagnóstico

Arquivo gerado nesta rodada:

`PETI_VOICE_LIVE_ETAPA1_DNS_PERES1.txt`

SHA-256:

`19c908514f0ee17f13be1cf2958bbc9f9e9b89484752e900325f0b2eaba46afe`

A versão mantém `PETI_DNS_STAGE_ONLY 1` e o procedimento DNS da Etapa 1. A única mudança funcional de rede é selecionar **PERES1 como rede-alvo exclusiva** nesta rodada.

### Regras de conexão

1. O firmware consulta a lista de redes já guardadas na NVS.
2. Se encontrar `PERES1`, utiliza a senha já salva para essa rede.
3. Como alternativa, usa `peti_secrets.h` somente quando `PETI_WIFI_SSID` também estiver configurado como `PERES1`.
4. Se não encontrar credenciais para PERES1, não tenta outra rede: retorna falha para que o fluxo existente inicie o portal SoftAP de configuração.
5. Se a autenticação da PERES1 falhar, não tenta silenciosamente uma rede diferente.
6. As demais redes salvas permanecem intactas. Nenhum comando de limpeza de NVS foi introduzido.
7. O portal SoftAP desta compilação apresenta SSID PERES1 fixo e valida no POST que somente PERES1 pode ser cadastrada. A senha é digitada localmente no dispositivo; não é registrada no log.

O arquivo privado `peti_secrets.h` não foi modificado nem publicado. Não foi presumido que a senha atualmente configurada para outra rede também sirva para PERES1.

## 3. Testes executados nesta rodada

Foi extraída a função `connectWiFi()` do sketch e compilada isoladamente com g++ e stubs de Wi-Fi/NVS. Os testes simulam os caminhos de seleção, não substituem o core Arduino nem o rádio físico.

| Cenário simulado | Resultado esperado | Resultado |
|---|---|---|
| NVS contém PERES1 e outra rede | Tentar somente PERES1 | PASS |
| NVS contém apenas a rede anterior | Não conectar à rede anterior; retornar para abrir portal | PASS |
| NVS sem redes salvas | Não tentar rede desconhecida; retornar para abrir portal | PASS |
| PERES1 salva, mas senha inválida | Falhar em PERES1 sem fallback para outra rede | PASS |

**Compilação do harness C++ isolado:** aprovada com `g++ -std=c++17 -Wall -Wextra -Werror`.

**Revisão estática adicional:** página SoftAP restrita à PERES1 e validação POST confirmadas. **Não executado:** compilação completa do sketch com Arduino CLI/Core 3.3.12 e bibliotecas, pois o ambiente de execução desta sessão não dispõe de `arduino-cli` nem do arquivo privado local `peti_secrets.h`. Também não foi feito upload nem teste de rádio na placa.

## 4. Teste final previsto na placa

- Se PERES1 já estiver cadastrada na NVS, o PETIT deverá tentar essa rede diretamente.
- Se PERES1 não estiver cadastrada, o firmware deverá abrir o portal SoftAP já existente.
- Nesse caso, conectar o celular ao ponto de acesso temporário indicado no Monitor Serial, abrir o endereço local informado pelo firmware e digitar a senha da PERES1 no formulário. O SSID já aparece fixo como `PERES1` e o servidor rejeita qualquer outro SSID. A senha não precisa ser enviada ao ChatGPT nem registrada no GitHub.
- Salvar e deixar a placa reiniciar. O firmware tentará exclusivamente PERES1.
- Com Wi-Fi conectado, coletar o bloco de diagnóstico DNS: DNS recebido, primeiro resultado de `hostByName()`, tentativa de `setDNS(1.1.1.1, 8.8.8.8)` se necessária, e resultado final.

O teste será considerado aprovado na rede somente quando a Serial confirmar a conexão à PERES1 e o DNS resolver o hostname do Worker. Uma simples associação ao Wi-Fi não aprova o DNS.

## 5. Segurança e preservação

- Nenhuma senha foi adicionada ao código versionado.
- `peti_secrets.h` e segredos permanecem fora do GitHub.
- As redes previamente armazenadas na NVS não são apagadas.
- O firmware de teste não tenta redes diferentes de PERES1.
- Não foi introduzido `setInsecure()`, limpeza de NVS ou alteração do Worker.
- A etapa continua DNS-only: TCP, TLS, HTTPS, token e WSS permanecem fora deste build.
- A ponte Python PETI VOICE 1.0.6 continua preservada como fallback.

---

**Conclusão:** PERES1 foi selecionada como a única rede-alvo do próximo teste. A lógica isolada passou nos quatro cenários simulados. A validação completa depende da compilação Arduino, do upload e do teste físico com as credenciais de PERES1 já salvas na NVS ou provisionadas pelo portal local.


## 6.1. Revisão adicional do portal de provisionamento

A página SoftAP foi ajustada para não oferecer uma escolha arbitrária de SSID nesta compilação: o campo mostra `PERES1` como somente leitura, a senha é um campo protegido e o endpoint `/save` valida que o SSID recebido é exatamente `PETI_WIFI_TARGET_SSID`. Isso impede que outra rede seja salva durante este ensaio de rede-alvo. O formulário continua mostrando as redes anteriormente guardadas para que possam ser preservadas; elas não são tentadas pelo firmware deste teste.
 
## 7.1. Bloqueio da compilação antes do ensaio na PERES1

A compilação de 16/12/2026 (log com nome `Texto colado(20261217-003302).txt`) falhou porque a pasta `PETI_VOICE_LIVE` continha o sketch principal e uma segunda cópia `PETI_VOICE_LIVE1512.ino`. Como o Arduino CLI inclui arquivos .ino da pasta do sketch, as definições repetidas produziram erros `redefinition`.

O script foi executado com `Upload: False` e terminou com `Nenhum upload foi executado`. A placa não recebeu firmware nesta tentativa. A próxima ação é mover a cópia `PETI_VOICE_LIVE1512.ino` para uma pasta de backup fora da pasta do sketch, confirmar que somente `PETI_VOICE_LIVE.ino` permanece como .ino e repetir a compilação sem upload.

