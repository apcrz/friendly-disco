# Mantem o `adb reverse` de pe e abre /glance no celular quando ele e plugado.
# O tunel cai ao desplugar o cabo ou reiniciar o adb, por isso o laco.
# Sem acentos de proposito: o PowerShell 5.1 le arquivo sem BOM como ANSI.
param([int]$Port = 3123)

$adb = (Get-Command adb -ErrorAction SilentlyContinue).Source
if (-not $adb) {
  Write-Host "adb nao encontrado. Instale com: winget install Google.PlatformTools"
  Write-Host "Depois abra um terminal novo."
  exit 1
}

Write-Host "Esperando o celular (Ctrl+C encerra)..."
$last = @{}
$opened = @{}

while ($true) {
  $seen = @{}

  foreach ($line in (& $adb devices)) {
    if ($line -notmatch '^(\S+)\t(\S+)') { continue }
    $serial = $Matches[1]
    $state = $Matches[2]

    if ($state -eq "device") {
      if (-not ((& $adb -s $serial reverse --list) -match "tcp:$Port ")) {
        & $adb -s $serial reverse "tcp:$Port" "tcp:$Port" | Out-Null
        if ($LASTEXITCODE -ne 0) { $state = "falhou" }
        else { Write-Host "${serial}: tunel ativo" }
      }

      # Abre uma vez por conexao, e so com o servidor no ar, para o celular nao
      # cair numa pagina de erro. Sem servidor, tenta de novo na proxima volta.
      if ($state -eq "device" -and -not $opened[$serial] -and
          (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)) {
        $url = "http://localhost:$Port/glance"
        & $adb -s $serial shell am start -a android.intent.action.VIEW -d $url | Out-Null
        if ($LASTEXITCODE -eq 0) {
          $opened[$serial] = $true
          Write-Host "${serial}: abrindo $url"
        }
      }
    } elseif ($last[$serial] -ne $state) {
      Write-Host "${serial}: $state (aceite a depuracao USB na tela do celular)"
    }

    $seen[$serial] = $state
  }

  # Quem sumiu volta a abrir o painel quando for plugado de novo.
  foreach ($serial in @($opened.Keys)) {
    if ($seen[$serial] -ne "device") { $opened.Remove($serial) }
  }

  $last = $seen
  Start-Sleep -Seconds 3
}
