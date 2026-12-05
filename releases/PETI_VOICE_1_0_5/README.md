# PETI VOICE 1.0.5 — pacote de entrega

Arquivos publicados numa branch separada para facilitar o download. A branch principal não foi alterada.

- \`peti_live_bridge.py\`: ponte Python 1.0.5 com divisão dos blocos PCM em mensagens binárias independentes de até 8 KiB e agrupamento de até dois quadros do microfone.
- \`APLICAR_CORRECAO_1_0_5.ps1\`: instalador com backup, verificação dos marcadores do hotfix e validação de sintaxe Python, com restauração em caso de falha.

## Download pelo PowerShell

\`\`\`powershell
$d = "$env:USERPROFILE\Downloads"
$base = "https://raw.githubusercontent.com/eletrperes-maker/ESP32-Gemini-PETIT/hotfix/peti-voice-1.0.5-download/releases/PETI_VOICE_1_0_5"
Invoke-WebRequest "$base/peti_live_bridge.py" -OutFile "$d\peti_live_bridge.py"
Invoke-WebRequest "$base/APLICAR_CORRECAO_1_0_5.ps1" -OutFile "$d\APLICAR_CORRECAO_1_0_5.ps1"
\`\`\`

Depois de parar o servidor com Ctrl+C:

\`\`\`powershell
$raiz = "C:\Users\eletr\Box\Petit gemini\PETI_VOICE_STAGE_02_GEMINI_LIVE"
Unblock-File "$d\APLICAR_CORRECAO_1_0_5.ps1"
& "$d\APLICAR_CORRECAO_1_0_5.ps1" -Destino $raiz -Origem "$d\peti_live_bridge.py"
\`\`\`

Somente \`server/peti_live_bridge.py\` é substituído. \`.env\`, \`peti_secrets.h\` e firmware não são alterados. Não recompilar nem regravar a ESP32.
