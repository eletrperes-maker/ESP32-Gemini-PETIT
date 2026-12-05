# Registro mestre — PETIT com AI

**Repositório:** https://github.com/eletrperes-maker/ESP32-Gemini-PETIT  
**Data do registro:** 04/12/2026  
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

Fluxo proposto:
1. ESP32 captura PCM16/16 kHz pelo microfone.
2. Envia blocos de áudio via WebSocket para a ponte Python na rede local.
3. Ponte mantém a credencial Gemini fora do microcontrolador.
4. Ponte conecta ao Gemini Live.
5. Áudio de resposta retorna à placa para saída I²S, planejada em PCM16/24 kHz.
6. A captura fica suspensa durante a reprodução para reduzir realimentação acústica; barge-in não faz parte da primeira etapa.

A integração Live e os parâmetros do modelo devem ser confirmados com a documentação atual do Google durante a implementação; ainda não foram validados ponta a ponta neste projeto.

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

### Etapa PETIT VOICE 1.0.0
Pacote inicial preparado com:
- firmware `PETI_VOICE_LIVE`;
- ponte `peti_live_bridge.py`;
- arquivos de exemplo de configuração;
- scripts de instalação, configuração, inicialização, bibliotecas e compilação/upload.
A estrutura foi extraída e validada localmente em `C:\Users\eletr\Box\Petit gemini\PETI_VOICE_STAGE_02_GEMINI_LIVE`.
A existência do pacote e a validação dos arquivos não significam que o firmware foi compilado nem que Gemini Live está funcionando. A próxima verificação é compilar somente, revisar eventuais erros e só então solicitar autorização separada para upload.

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

1. Transferir as credenciais do ambiente antigo para os arquivos locais do PETIT sem exibir os valores e sem modificar os arquivos de origem.
2. Instalar as dependências da ponte e biblioteca WebSocket.
3. Executar compilação somente da Etapa 02.
4. Corrigir erros de compilação, se houver.
5. Apresentar o resultado e pedir autorização explícita antes do upload.
6. Iniciar ponte e validar autenticação/conexão.
7. Testar conversa de voz ponta a ponta.
8. Validar alto-falante, controle do LED, tratamento de falhas e reconexão.
9. Só depois ampliar para OLED e touch.

---
Este documento registra o estado conhecido em 04/12/2026. Atualizar conforme novos testes forem efetivamente realizados.
