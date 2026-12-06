# PETIT VOICE 1.1.0 — estado de implementação

**Data:** 06/12/2026  
**Branch:** feat/petit-1.1.0-edge-research-skill  
**Baseline real:** Box file 2634584491164, ETag 4, firmware 1.0.6.

## Implementado no candidato local entregue em ZIP
- Token efêmero solicitado por HTTPS ao Cloudflare, autenticado por PETI_DEVICE_KEY.
- WSS/TLS direto ao endpoint Gemini Live v1beta; token no cabeçalho Authorization: Token, fora da URL.
- setup Live, VAD, áudio PCM16 de entrada 16 kHz e saída 24 kHz, transcrições, tool calling, GoAway e session resumption.
- Ferramentas preservadas da 1.0.6: set_led, set_volume, adjust_volume, get_volume e get_wifi_status.
- Pesquisa em tarefa FreeRTOS separada com Cloudflare + Gemini Enterprise Agent Platform gemini-4-neon e Google Search Grounding.
- Wi-Fi multi-rede (até cinco SSIDs) em NVS e portal SoftAP temporário com senha aleatória e expiração de 10 minutos.
- Preserva pinagem, áudio em tarefas separadas, ring buffer PSRAM de 1 MB e pré-buffer de 240 ms.

## Validações executadas neste pacote
- node --check cloudflare-worker/src/index.js: aprovado.
- node scripts/test-worker.mjs: aprovado com mocks para health, token, citações de pesquisa, autenticação e falha fechada do rate limiter.
- Certificados PEM GTS Root R1/R4: parse aprovado com OpenSSL.
- Delimitadores léxicos do sketch: verificados; sem delimitadores abertos.
- Busca estática: sem setInsecure() no firmware e sem token de autenticação na URL.

## Ainda não validado
- Compilação Arduino no Windows com Arduino CLI 1.6.0 e Arduino-ESP32 Core 3.3.12.
- Upload para COM5.
- TLS/WSS real e emissão de token pela versão candidata do Worker.
- Áudio completo no microfone e alto-falante.
- Ferramentas, pesquisa Google real, Wi-Fi multi-rede, portal, GoAway e retomada em hardware.
- Acesso ao modelo Gemini 4 Neon: o projeto Google Cloud precisa ter API, billing, credencial de Express mode associada a Service Account com papel Agent Platform Express User (Beta) e acesso regional ao modelo.

O ZIP entregue contém o sketch candidato completo, segredos de exemplo, Worker, script de compilação/upload com upload desabilitado por padrão, changelog e checklist. O firmware 1.0.6 e a ponte Python permanecem como plano de recuperação. Não retirar nem sobrescrever esses arquivos antes da validação física.
