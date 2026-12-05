# Decisão de arquitetura — PETIT portátil em qualquer Wi-Fi

**Data:** 05/12/2026  
**Projeto:** PETIT com AI  
**Hardware:** SparkleIoT XH-S3E-AI V1.0 / ESP32-S3-WROOM N16R8

## Requisito aprovado

A PETIT deve funcionar em qualquer local onde exista Wi-Fi com acesso à internet, sem depender do computador pessoal do usuário e sem depender da rede doméstica.

## Arquitetura-alvo

1. A placa ESP32-S3 conecta-se diretamente à Gemini Live API por WebSocket seguro (WSS/TLS).
2. A transmissão contínua de áudio entre a PETIT e o Gemini passa diretamente pela conexão WSS, sem ser retransmitida pelo servidor de autenticação.
3. Um backend pequeno hospedado na nuvem autentica o dispositivo e emite tokens efêmeros da Gemini Live API.
4. A chave Gemini permanente fica exclusivamente no backend, protegida por secret manager. Nunca vai para o firmware ou repositório.
5. O firmware renova o token quando necessário e mantém reconexão com session resumption para atravessar o limite de duração das conexões e oscilações temporárias de Wi-Fi.
6. A PETIT oferece provisionamento local de Wi-Fi por portal temporário (SoftAP + página web) e armazena várias redes conhecidas para uso portátil.

## Segurança

- Token efêmero de uso único para iniciar a sessão, curto prazo para início e validade limitada para conexões/resumption.
- Backend autentica o dispositivo individualmente, aplica rate limit e revogação por dispositivo.
- Não disponibilizar endpoint anônimo para emitir tokens.
- Não inserir API key Gemini no firmware.
- Comunicação do token broker por HTTPS e áudio por WSS.

## Limites da placa / de redes externas

O ESP32-S3 oferece Wi-Fi IEEE 802.11 b/g/n na banda 2,4 GHz, não 5 GHz. Portanto:
- redes dual-band precisam oferecer SSID de 2,4 GHz;
- hotspot do celular deve estar configurado em 2,4 GHz / compatibilidade quando aplicável;
- redes com captive portal, login web, proxy restritivo ou autenticação empresarial especial podem exigir configuração adicional ou não ser compatíveis diretamente;
- o serviço depende de internet funcional e disponibilidade da Gemini API.

## Ciclo de vida de sessão

A conexão Live via WebSocket tem duração limitada (cerca de 10 minutos); o firmware deve tratar GoAway e session resumption de forma transparente. A retomada pode manter contexto durante reconexões, mas precisa armazenar o handle de retomada e acompanhar as atualizações de sessão.

## Fases de migração

1. Aprovar e concluir a 1.0.4 local para estabilizar áudio, VAD e controle de escuta.
2. Criar token broker cloud mínimo, com autenticação por dispositivo.
3. Implementar provisionamento SoftAP/portal, armazenamento e seleção de redes Wi-Fi.
4. Implementar cliente WSS/TLS direto no ESP32-S3 usando token efêmero e modelo gemini-4-live em v1beta.
5. Implementar reconexão, GoAway e session resumption; preservar contexto.
6. Medir latência e estabilidade na rede doméstica, hotspot móvel e Wi-Fi externo.
7. Remover a dependência da ponte Python local somente após a validação comparativa.

## Critérios de aceitação

- A PETIT conecta e conversa sem PC ligado.
- Funciona em outra rede Wi-Fi 2,4 GHz com internet após provisionar a senha.
- Troca entre redes conhecidas sem recompilar firmware.
- A chave permanente Gemini nunca aparece no firmware, logs ou GitHub.
- Reconexões não encerram a conversa sem tentativa de session resumption.
- Escuta contínua, botão SET para pausar/retomar, LED, OLED e volume permanecem funcionais.

## Fontes oficiais

- Gemini Live API overview: https://ai.google.dev/gemini-api/docs/live-api
- Ephemeral tokens: https://ai.google.dev/gemini-api/docs/live-api/ephemeral-tokens
- Session management: https://ai.google.dev/gemini-api/docs/live-api/session-management
- ESP32-S3 datasheet: https://www.espressif.com/sites/default/files/documentation/esp32-s3_datasheet_en.pdf

Esta é a arquitetura-alvo aprovada, ainda não implementada. A ponte Python local da etapa atual permanece necessária até a migração ser desenvolvida e testada.
