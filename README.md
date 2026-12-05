# PETIT com AI

Projeto de assistente de voz com inteligência artificial usando Gemini e uma placa ESP32-S3.

> **Estado:** desenvolvimento em etapas. O teste de captura I²S do microfone foi realizado com sucesso; a integração de voz em tempo real com Gemini ainda precisa ser compilada e validada de ponta a ponta.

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

## Arquitetura planejada

1. ESP32-S3 captura áudio PCM16 a 16 kHz pelo microfone I²S.
2. O dispositivo envia áudio por WebSocket a uma ponte Python executada em um computador na rede local.
3. A ponte mantém a chave Gemini no computador e conecta-se ao serviço Gemini Live.
4. O áudio de resposta (planejado em PCM16 a 24 kHz) retorna ao ESP32 para reprodução pelo I²S.
5. Chamadas de ferramenta autorizadas podem controlar o LED RGB, limitadas a branco, vermelho, verde, azul e desligado.

A ponte local usa uma chave de dispositivo independente da chave Gemini. A chave Gemini não deve ser gravada no firmware.

## Estado validado

- [x] Firmware de teste de GPIO/texto foi compilado, carregado e testado no dispositivo.
- [x] LED RGB no GPIO48 respondeu aos comandos de cor testados.
- [x] Firmware de teste de microfone I²S foi compilado e carregado.
- [x] O microfone produziu amostras não nulas no monitor serial (blocos de 4096 amostras; valores RMS e pico variáveis).
- [ ] Contrastar silêncio e fala para caracterização adicional do microfone.
- [ ] Compilar a etapa PETIT VOICE / Gemini Live.
- [ ] Iniciar a ponte Python e validar conexão local autenticada.
- [ ] Validar conversa de voz ponta a ponta.
- [ ] Validar reprodução pelo alto-falante.
- [ ] Validar chamadas de ferramenta para controle do LED.
- [ ] Validar OLED e touch separadamente.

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
- Usar `tls.setInsecure()` somente em protótipos descartáveis; não é apropriado para uma versão permanente.

## Etapas registradas

- **Etapa 01 — Teste de microfone:** captura I²S verificada por amostras reais não nulas.
- **Etapa 02 — PETIT VOICE / Gemini Live:** pacote inicial preparado com firmware ESP32, ponte Python e scripts PowerShell. Ainda não considerado funcional até compilação e teste integrado.

## Regra de evolução

Manter este projeto independente de CARAMELO, Xiaozhi oficial e BLEU. Toda mudança deve preservar funcionalidades existentes, registrar versão/data, incluir código completo quando aplicável e ser validada antes de avançar. Não carregar firmware no dispositivo sem autorização explícita para aquela versão.
