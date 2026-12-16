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

`e155f6604b60c57f244f0e677f94b5fb8023ae8d38e82de686615ceb1487d7cd`

A versão mantém `PETI_DNS_STAGE_ONLY 1` e o procedimento DNS da Etapa 1. A única mudança funcional de rede é selecionar **PERES1 como rede-alvo exclusiva** nesta rodada.

### Regras de conexão

1. O firmware consulta a lista de redes já guardadas na NVS.
2. Se encontrar `PERES1`, utiliza a senha já salva para essa rede.
3. Como alternativa, usa `peti_secrets.h` somente quando `PETI_WIFI_SSID` também estiver configurado como `PERES1`.
4. Se não encontrar credenciais para PERES1, não tenta outra rede: retorna falha para que o fluxo existente inicie o portal SoftAP de configuração.
5. Se a autenticação da PERES1 falhar, não tenta silenciosamente uma rede diferente.
6. As demais redes salvas permanecem intactas. Nenhum comando de limpeza de NVS foi introduzido.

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

**Não executado:** compilação completa do sketch com Arduino CLI/Core 3.3.12 e bibliotecas, pois o ambiente de execução desta sessão não dispõe de `arduino-cli` nem do arquivo privado local `peti_secrets.h`. Também não foi feito upload nem teste de rádio na placa.

## 4. Teste final previsto na placa

- Se PERES1 já estiver cadastrada na NVS, o PETIT deverá tentar essa rede diretamente.
- Se PERES1 não estiver cadastrada, o firmware deverá abrir o portal SoftAP já existente.
- Nesse caso, conectar o celular ao ponto de acesso temporário indicado no Monitor Serial, abrir o endereço local informado pelo firmware, cadastrar SSID `PERES1` e digitar a senha diretamente no formulário local. A senha não precisa ser enviada ao ChatGPT nem registrada no GitHub.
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
