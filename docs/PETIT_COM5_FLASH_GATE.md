# PETIT 1.1.0 — gate de gravação COM5

Estado: NÃO LIBERADO PARA GRAVAÇÃO.

Motivo: o transporte direto Gemini Live ainda não foi implementado/compilado/validado. Não apresentar este pacote de arquitetura como sketch final.

Fonte viva confirmada:
- Box ID 2634584491164; ETag 4.
- PETI_VOICE_LIVE.ino; cabeçalho 1.0.6 — CONTROLES POR VOZ + DIAGNÓSTICO WI-FI.
- SparkleIoT XH-S3E-AI V1.0 / ESP32-S3-WROOM-N16R8.

Antes de compilar:
- Obter a fonte 1.0.6 viva, não o backup 1.0.4.
- Salvar cópia imutável do baseline.
- Confirmar versão do Arduino-ESP32 Core, FQBN, OPI PSRAM, flash 16 MB e bibliotecas reais.
- Preservar peti_secrets.h local; não compartilhar.
- Confirmar COM5 no Gerenciador de Dispositivos.

Antes de gravar:
- Compilação limpa com log.
- Worker candidato responde /health.
- /api/v1/token e /api/v1/research respondem sem registrar token.
- WSS/TLS com validação de certificado.
- setup aceito.
- Mic PCM16 mono 16 kHz.
- Playback PCM 24 kHz sem cortes.
- Volume, botões, OLED, LED e consulta Wi-Fi preservados.
- Failover Wi-Fi, pesquisa, function calling, GoAway e retomada testados.
- Ponte Python disponível para rollback.

Não usar erase-all nem apagar NVS. Não gravar por tentativa às cegas. Somente gravar depois da compilação e dos testes obrigatórios.

Feito nesta etapa: 1.0.6 inspecionada; arquitetura e skills documentadas; Worker candidato criado. Nenhum firmware foi gravado na COM5 e nenhum teste físico foi executado.