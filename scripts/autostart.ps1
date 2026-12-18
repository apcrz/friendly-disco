# Liga (ou, com -Remove, desliga) o Notify junto com o logon do Windows.
# Sem acentos (PowerShell 5.1).
param([switch]$Remove, [int]$Port = 3123)

$link = Join-Path ([Environment]::GetFolderPath("Startup")) "Notify.lnk"
$pidFile = Join-Path $env:LOCALAPPDATA "notify\run-$Port.pid"

# Encerra o que o autostart subiu. Confere a linha de comando porque o Windows
# reaproveita numeros de processo.
if (Test-Path $pidFile) {
  $id = [int](Get-Content $pidFile)
  $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$id"
  if ($proc.CommandLine -like "*run.ps1*") { taskkill /PID $id /T /F | Out-Null }
  Remove-Item $pidFile
  Start-Sleep -Seconds 1
}

if ($Remove) {
  if (Test-Path $link) { Remove-Item $link }
  Write-Host "Autostart desligado."
  exit 0
}

# conhost --headless roda o PowerShell sem abrir janela nenhuma.
$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
$shortcut.TargetPath = "$env:WINDIR\System32\conhost.exe"
$shortcut.Arguments = "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$PSScriptRoot\run.ps1`""
$shortcut.Save()
Write-Host "Autostart ligado: $link"

if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
  Write-Host "A porta $Port esta ocupada. Feche o pnpm dev/start e rode de novo."
  exit 1
}
Start-Process $link
Write-Host "Notify no ar em http://localhost:$Port"
