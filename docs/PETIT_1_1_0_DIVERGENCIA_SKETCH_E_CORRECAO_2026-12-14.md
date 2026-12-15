# PETIT 1.1.0 — divergência entre o sketch diagnóstico e o arquivo local

**Data:** 14/12/2026  
**Pasta:** `Petit gemini/PETIT_1_1_0_DIRECT_GEMINI/PETI_VOICE_LIVE`

## Constatação

O usuário executou `Select-String` no arquivo que o script compila:

`C:\Users\eletr\Box\Petit gemini\PETIT_1_1_0_DIRECT_GEMINI\PETI_VOICE_LIVE\PETI_VOICE_LIVE.ino`

O resultado encontrou na linha 1388 a mensagem antiga:

```cpp
Serial.printf("Cloudflare token broker respondeu HTTP %d.\\n", status);
```

Não encontrou `DIAGNOSTICO TOKEN PETIT`, `Resultado da requisicao` nem `TLS codigo`.

## Conclusão

O script compilou e gravou o arquivo local antigo. Isso explica por que o Monitor Serial continuou exibindo a mensagem antiga e por que não surgiram detalhes TLS. Não atribuir ainda a falha ao certificado, à chave do dispositivo ou ao Worker.

## Código corrigido disponível

Na mesma pasta Box `PETI_VOICE_LIVE`, o arquivo completo `PETI_VOICE_LIVE_1_1_0_DIAGNOSTICO.txt` (arquivo Box ID 2651337587683) foi conferido e contém a função instrumentada. Ele mantém os certificados raiz; não chama `setInsecure()`.

## Ação necessária no PC

1. Fazer backup do `PETI_VOICE_LIVE.ino` atual.
2. Baixar o sketch instrumentado completo e salvar/substituir no caminho exato como `PETI_VOICE_LIVE.ino`.
3. Confirmar os marcadores com `Select-String` antes de compilar.
4. Só então compilar e gravar pela COM5.

Não alterar `peti_secrets.h`. Não usar `erase-all` nem apagar NVS. Manter a ponte Python 1.0.6 como fallback.

**Estado:** flash pela COM5 confirmado; upload da versão instrumentada ainda pendente.
