<#
.SYNOPSIS
  Controle de mídia do Windows (SMTC). Lê um comando JSON por linha no stdin e
  responde uma linha JSON por comando no stdout.

.DESCRIPTION
  Processo separado do coletor, e de vida longa, pelos dois motivos juntos: o
  coletor é um laço de tempo que não pode parar para escutar o stdin, e subir um
  PowerShell por clique custaria ~1s de espera em cada botão. Aqui o
  SessionManager já vem resolvido na partida e o comando sai instantâneo.

  O fim de vida é o stdin fechando: quando o servidor Node sai, o cano fecha,
  ReadLine devolve $null e o laço termina. Não há watchdog por tempo porque o
  processo passa a vida bloqueado nessa leitura.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

# Mesmo motivo do coletor: sem isto o stdout sai no codepage OEM e os acentos
# das mensagens de erro chegam quebrados no Node.
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

function Write-Reply($id, $ok, $errorText) {
  $reply = [ordered]@{ id = $id; ok = [bool]$ok; error = $errorText }
  Write-Output ($reply | ConvertTo-Json -Compress)
  [Console]::Out.Flush()
}

# A mesma ponte AsTask do coletor: o PowerShell não sabe aguardar
# IAsyncOperation sozinho.
$awaitAsTask = $null
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime -ErrorAction Stop
  $awaitAsTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() |
    Where-Object {
      $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
      $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
    })[0]
} catch { }

function Await-WinRT($op, $type) {
  if ($null -eq $awaitAsTask) { return $null }
  $task = $awaitAsTask.MakeGenericMethod($type).Invoke($null, @($op))
  if (-not $task.Wait(3000)) { return $null }
  $task.Result
}

$manager = $null
if ($awaitAsTask) {
  try {
    $MGR_TYPE = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media, ContentType = WindowsRuntime]
    $manager = Await-WinRT ($MGR_TYPE::RequestAsync()) $MGR_TYPE
  } catch {
    $manager = $null
  }
}

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $line = $line.Trim()
  if (-not $line) { continue }

  $req = $null
  try { $req = $line | ConvertFrom-Json } catch { continue }
  if ($null -eq $req.id) { continue }

  if ($null -eq $manager) {
    Write-Reply $req.id $false "O Windows não expôs o controle de mídia."
    continue
  }

  try {
    # A sessão é buscada a cada comando: o player em foco muda sem avisar, e
    # uma referência guardada apontaria para o de ontem.
    $session = $manager.GetCurrentSession()
    if ($null -eq $session) {
      Write-Reply $req.id $false "Nenhum player ativo."
      continue
    }

    $op = switch ($req.action) {
      'toggle'   { $session.TryTogglePlayPauseAsync() }
      'play'     { $session.TryPlayAsync() }
      'pause'    { $session.TryPauseAsync() }
      'next'     { $session.TrySkipNextAsync() }
      'previous' { $session.TrySkipPreviousAsync() }
      default    { $null }
    }

    if ($null -eq $op) {
      Write-Reply $req.id $false "Comando desconhecido: $($req.action)"
      continue
    }

    # O SMTC devolve $false quando o player recusa o comando — não é erro de
    # transporte, é o Spotify dizendo "não dá agora".
    $ok = Await-WinRT $op ([bool])
    if ($ok -eq $true) {
      Write-Reply $req.id $true $null
    } else {
      Write-Reply $req.id $false "O player recusou o comando."
    }
  } catch {
    Write-Reply $req.id $false $_.Exception.Message
  }
}
