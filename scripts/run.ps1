# Sobe o Notify sem janela: servidor de producao e, junto, o tunel do celular.
# Chamado pelo atalho que o autostart.ps1 cria. Sem acentos (PowerShell 5.1).
param([int]$Port = 3123, [switch]$NoPhone)

Set-Location (Split-Path $PSScriptRoot -Parent)

$state = Join-Path $env:LOCALAPPDATA "notify"
New-Item -ItemType Directory -Force $state | Out-Null

# Porta ocupada: ja ha um Notify (ou outra coisa) no ar.
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) { exit 0 }

Set-Content (Join-Path $state "run-$Port.pid") $PID

if (-not $NoPhone) {
  Start-Process powershell -NoNewWindow `
    -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSScriptRoot\phone-usb.ps1`" -Port $Port" `
    -RedirectStandardOutput (Join-Path $state "phone.log")
}

$log = Join-Path $state "server-$Port.log"
cmd /c "node node_modules\next\dist\bin\next start -H 127.0.0.1 -p $Port > `"$log`" 2>&1"
