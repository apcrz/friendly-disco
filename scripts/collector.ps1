<#
.SYNOPSIS
  Coletor de métricas do Windows. Emite uma linha NDJSON por tick no stdout.

.DESCRIPTION
  Lê contadores de desempenho .NET (sub-milissegundo por leitura) a cada tick e
  consulta CIM apenas para dados que mudam devagar (espaço em disco, bateria),
  num intervalo bem maior.

  Os nomes dos contadores ficam em inglês de propósito: o .NET resolve os nomes
  pelo índice invariante do Perflib, então "Processor Information" funciona em
  qualquer idioma do Windows. Os nomes traduzidos ("Processador") NÃO funcionam.
#>
[CmdletBinding()]
param(
  [int]$IntervalMs = 1000,
  [int]$SlowPollMs = 15000,
  [int]$ProcPollMs = 3000,
  [int]$TopProcesses = 8,
  [int]$ParentPid = 0
)

$ErrorActionPreference = "Stop"

# Garante ponto como separador decimal, independente do locale da máquina.
[System.Threading.Thread]::CurrentThread.CurrentCulture =
  [System.Globalization.CultureInfo]::InvariantCulture

function New-Counter($category, $counter, $instance) {
  try {
    $c = if ($instance) {
      New-Object System.Diagnostics.PerformanceCounter($category, $counter, $instance)
    } else {
      New-Object System.Diagnostics.PerformanceCounter($category, $counter)
    }
    $null = $c.NextValue()  # primeira leitura sempre retorna 0
    $c
  } catch {
    $null
  }
}

function Read-Counter($c) {
  if ($null -eq $c) { return $null }
  try { [math]::Round($c.NextValue(), 2) } catch { $null }
}

# ---------------------------------------------------------------- contadores
$cpuTotal = New-Counter "Processor Information" "% Processor Utility" "_Total"
if ($null -eq $cpuTotal) {
  $cpuTotal = New-Counter "Processor Information" "% Processor Time" "_Total"
}
$cpuFreq  = New-Counter "Processor Information" "Processor Frequency" "_Total"
$memAvail = New-Counter "Memory" "Available MBytes" $null
$memCommit= New-Counter "Memory" "% Committed Bytes In Use" $null
$memCache = New-Counter "Memory" "Cache Bytes" $null
$diskRead = New-Counter "PhysicalDisk" "Disk Read Bytes/sec" "_Total"
$diskWrite= New-Counter "PhysicalDisk" "Disk Write Bytes/sec" "_Total"
$diskTime = New-Counter "PhysicalDisk" "% Disk Time" "_Total"
$diskQueue= New-Counter "PhysicalDisk" "Current Disk Queue Length" "_Total"
$sysProcs = New-Counter "System" "Processes" $null
$sysThreads = New-Counter "System" "Threads" $null
$sysCtxSw = New-Counter "System" "Context Switches/sec" $null
$sysQueue = New-Counter "System" "Processor Queue Length" $null

# Um contador por núcleo lógico.
$coreCounters = @()
try {
  $cat = New-Object System.Diagnostics.PerformanceCounterCategory("Processor Information")
  # As instâncias vêm como "socket,núcleo" mais os agregados "_Total" e "0,_Total".
  $coreNames = $cat.GetInstanceNames() |
    Where-Object { $_ -notmatch '_Total' } |
    Sort-Object { [int]($_ -split ',')[-1] }
  foreach ($n in $coreNames) {
    $c = New-Counter "Processor Information" "% Processor Utility" $n
    if ($null -eq $c) { $c = New-Counter "Processor Information" "% Processor Time" $n }
    if ($c) { $coreCounters += [pscustomobject]@{ Name = $n; Counter = $c } }
  }
} catch { }

# Um par rx/tx por placa de rede.
$netCounters = @()
try {
  $cat = New-Object System.Diagnostics.PerformanceCounterCategory("Network Interface")
  foreach ($n in $cat.GetInstanceNames()) {
    $rx = New-Counter "Network Interface" "Bytes Received/sec" $n
    $tx = New-Counter "Network Interface" "Bytes Sent/sec" $n
    if ($rx -and $tx) {
      $netCounters += [pscustomobject]@{ Name = $n; Rx = $rx; Tx = $tx }
    }
  }
} catch { }

# ------------------------------------------------------------------ estático
$cpuInfo = Get-CimInstance Win32_Processor | Select-Object -First 1
$osInfo  = Get-CimInstance Win32_OperatingSystem
$gpuInfo = Get-CimInstance Win32_VideoController | Select-Object -First 1
$totalMemMB = [int]($osInfo.TotalVisibleMemorySize / 1kb)

$static = [ordered]@{
  type        = "static"
  hostname    = $env:COMPUTERNAME
  os          = $osInfo.Caption
  osVersion   = $osInfo.Version
  cpuModel    = ($cpuInfo.Name -replace '\s+', ' ').Trim()
  cpuCores    = [int]$cpuInfo.NumberOfCores
  cpuThreads  = [int]$cpuInfo.NumberOfLogicalProcessors
  cpuMaxMhz   = [int]$cpuInfo.MaxClockSpeed
  gpuModel    = $gpuInfo.Name
  totalMemMB  = $totalMemMB
  bootTime    = $osInfo.LastBootUpTime.ToUniversalTime().ToString("o")
  interval    = $IntervalMs
}
Write-Output ($static | ConvertTo-Json -Compress -Depth 4)
[Console]::Out.Flush()

# ------------------------------------------------------------ estado do loop
$lastSlow = [datetime]::MinValue
$lastProc = [datetime]::MinValue
$slowData = $null
$procData = @()
$prevCpuTime = @{}       # pid -> segundos de CPU na amostra anterior
$prevProcStamp = $null
$logicalCores = [math]::Max(1, [int]$cpuInfo.NumberOfLogicalProcessors)

function Get-SlowData {
  $disks = Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object {
    [ordered]@{
      mount   = $_.DeviceID
      label   = $_.VolumeName
      totalGB = [math]::Round($_.Size / 1gb, 1)
      freeGB  = [math]::Round($_.FreeSpace / 1gb, 1)
      usedPct = if ($_.Size -gt 0) {
        [math]::Round(($_.Size - $_.FreeSpace) / $_.Size * 100, 1)
      } else { 0 }
    }
  }

  $bat = $null
  $b = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($b) {
    # 2 = ligado na tomada; qualquer outro valor = descarregando ou estado especial
    $bat = [ordered]@{
      percent   = [int]$b.EstimatedChargeRemaining
      charging  = ($b.BatteryStatus -eq 2)
      status    = [int]$b.BatteryStatus
    }
  }

  [ordered]@{ disks = @($disks); battery = $bat }
}

function Get-TopProcesses {
  param($now)
  $procs = Get-Process -ErrorAction SilentlyContinue
  $elapsed = if ($prevProcStamp) { ($now - $prevProcStamp).TotalSeconds } else { 0 }
  $curCpuTime = @{}
  $rows = @()

  foreach ($p in $procs) {
    $cpuSec = 0.0
    try { $cpuSec = $p.TotalProcessorTime.TotalSeconds } catch { continue }
    $curCpuTime[$p.Id] = $cpuSec

    $cpuPct = 0.0
    if ($elapsed -gt 0 -and $prevCpuTime.ContainsKey($p.Id)) {
      $delta = $cpuSec - $prevCpuTime[$p.Id]
      if ($delta -ge 0) {
        $cpuPct = [math]::Round($delta / $elapsed / $logicalCores * 100, 1)
      }
    }

    $rows += [pscustomobject]@{
      pid    = $p.Id
      name   = $p.ProcessName
      cpu    = $cpuPct
      memMB  = [math]::Round($p.WorkingSet64 / 1mb, 0)
    }
  }

  $script:prevCpuTime = $curCpuTime
  $script:prevProcStamp = $now

  $byCpu = $rows | Sort-Object cpu -Descending | Select-Object -First $TopProcesses
  $byMem = $rows | Sort-Object memMB -Descending | Select-Object -First $TopProcesses
  [ordered]@{ byCpu = @($byCpu); byMem = @($byMem) }
}

# ---------------------------------------------------------------------- loop
while ($true) {
  $now = Get-Date

  if ($ParentPid -gt 0 -and -not (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)) {
    break  # o processo pai morreu; não vira órfão
  }

  if (($now - $lastSlow).TotalMilliseconds -ge $SlowPollMs) {
    try { $slowData = Get-SlowData; $lastSlow = $now } catch { }
  }
  if (($now - $lastProc).TotalMilliseconds -ge $ProcPollMs) {
    try { $procData = Get-TopProcesses -now $now; $lastProc = $now } catch { }
  }

  $availMB = Read-Counter $memAvail
  $usedMB = if ($null -ne $availMB) { $totalMemMB - [int]$availMB } else { $null }

  $cores = @()
  foreach ($c in $coreCounters) { $cores += (Read-Counter $c.Counter) }

  $nets = @()
  foreach ($n in $netCounters) {
    $rx = Read-Counter $n.Rx
    $tx = Read-Counter $n.Tx
    # Placas ociosas e desconectadas viram ruído; só reporta as que têm tráfego.
    if (($rx -gt 0) -or ($tx -gt 0) -or ($netCounters.Count -eq 1)) {
      $nets += [ordered]@{ name = $n.Name; rx = $rx; tx = $tx }
    }
  }

  $sample = [ordered]@{
    type = "sample"
    ts   = $now.ToUniversalTime().ToString("o")
    cpu  = [ordered]@{
      total = Read-Counter $cpuTotal
      freq  = Read-Counter $cpuFreq
      cores = @($cores)
      queue = Read-Counter $sysQueue
    }
    mem  = [ordered]@{
      totalMB   = $totalMemMB
      usedMB    = $usedMB
      availMB   = $availMB
      commitPct = Read-Counter $memCommit
      cacheMB   = $(if ($null -ne ($v = Read-Counter $memCache)) { [math]::Round($v / 1mb, 0) } else { $null })
    }
    disk = [ordered]@{
      readBps  = Read-Counter $diskRead
      writeBps = Read-Counter $diskWrite
      busyPct  = Read-Counter $diskTime
      queue    = Read-Counter $diskQueue
    }
    net  = @($nets)
    sys  = [ordered]@{
      processes = Read-Counter $sysProcs
      threads   = Read-Counter $sysThreads
      ctxSw     = Read-Counter $sysCtxSw
    }
    # A vírgula à frente impede o PowerShell de desempacotar arrays de um item,
    # que sairiam como objeto solto no JSON.
    volumes   = $(if ($slowData) { ,@($slowData.disks) } else { ,@() })
    battery   = $(if ($slowData) { $slowData.battery } else { $null })
    topProcs  = $procData
  }

  Write-Output ($sample | ConvertTo-Json -Compress -Depth 6)
  [Console]::Out.Flush()

  $drift = ((Get-Date) - $now).TotalMilliseconds
  $sleep = [math]::Max(50, $IntervalMs - $drift)
  Start-Sleep -Milliseconds $sleep
}
