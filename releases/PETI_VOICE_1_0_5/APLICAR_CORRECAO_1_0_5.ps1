param(
    [Parameter(Mandatory = $true)]
    [string]$Destino,

    [Parameter(Mandatory = $true)]
    [string]$Origem
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $Destino -PathType Container)) {
    throw "Pasta do projeto nao encontrada: $Destino"
}
$Destino = (Resolve-Path -LiteralPath $Destino).Path

$DestinoServidor = Join-Path $Destino "server\peti_live_bridge.py"
$EnvFile = Join-Path $Destino "server\.env"

foreach ($f in @($DestinoServidor, $EnvFile)) {
    if (-not (Test-Path -LiteralPath $f -PathType Leaf)) {
        throw "Arquivo obrigatorio nao encontrado: $f. Nenhuma alteracao foi feita."
    }
}

if (-not (Test-Path -LiteralPath $Origem -PathType Leaf)) {
    throw "Arquivo de origem nao encontrado: $Origem. Nenhuma alteracao foi feita."
}
$Origem = (Resolve-Path -LiteralPath $Origem).Path

if ($Origem -eq $DestinoServidor) {
    throw "Origem e destino apontam para o mesmo arquivo. Nenhuma alteracao foi feita."
}

# Confirma que o arquivo de origem e o hotfix 1.0.5 esperado.
$TextoOrigem = [System.IO.File]::ReadAllText($Origem)
$Marcadores = @(
    "DEVICE_AUDIO_PACKET_BYTES = 8 * 1024",
    "MIC_BATCH_FRAMES = 2",
    "def iter_audio_packets"
)
foreach ($Marcador in $Marcadores) {
    if (-not $TextoOrigem.Contains($Marcador)) {
        throw "A origem nao parece ser a ponte PETI VOICE 1.0.5 (marcador ausente: $Marcador). Nenhuma alteracao foi feita."
    }
}

$Python = Get-Command python -ErrorAction SilentlyContinue
if (-not $Python) {
    throw "Python nao encontrado no PATH. Nenhuma alteracao foi feita."
}

$Stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$BackupDir = Join-Path $Destino "backups\PETI_VOICE_PRE_1_0_5_$Stamp"
New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
$BackupServidor = Join-Path $BackupDir "peti_live_bridge_pre_1_0_5.py"
Copy-Item -LiteralPath $DestinoServidor -Destination $BackupServidor

try {
    Copy-Item -LiteralPath $Origem -Destination $DestinoServidor -Force
    & $Python.Source -m py_compile $DestinoServidor
    if ($LASTEXITCODE -ne 0) {
        throw "Validacao de sintaxe Python falhou."
    }
}
catch {
    Copy-Item -LiteralPath $BackupServidor -Destination $DestinoServidor -Force
    throw "Correcao revertida; ponte anterior restaurada. Motivo: $($_.Exception.Message)"
}

$Hash = (Get-FileHash -LiteralPath $DestinoServidor -Algorithm SHA256).Hash
Write-Host ""
Write-Host "PETI VOICE 1.0.5 aplicada; sintaxe Python validada." -ForegroundColor Green
Write-Host "Origem: $Origem"
Write-Host "Destino: $DestinoServidor"
Write-Host "SHA256: $Hash"
Write-Host "Backup: $BackupDir"
Write-Host "Alterado somente: server\peti_live_bridge.py"
Write-Host "Preservados: server\.env, peti_secrets.h, firmware 1.0.4, Wi-Fi, chaves e GPIOs."
Write-Host "Nao e necessario recompilar nem gravar o ESP32."
Write-Host "Reinicie o servidor com: .\scripts\INICIAR_SERVIDOR.ps1"