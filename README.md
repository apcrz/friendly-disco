# Notify

Dashboard de monitoramento do PC em tempo real. Windows, 1 amostra por segundo.

## Como roda

```
scripts/collector.ps1        PowerShell de longa duração, NDJSON no stdout a 1Hz
        ↓ stdout
src/lib/metrics/collector.ts singleton no Node: parse, buffer circular de 120s, fan-out
        ↓
/api/metrics/stream          Server-Sent Events
        ↓
src/hooks/use-metrics.ts     EventSource
        ↓
src/components/dashboard/    gráficos
```

Um único processo PowerShell serve todos os clientes abertos. Ele sobe no primeiro
cliente e se desliga sozinho 30s depois do último sair.

## O que é coletado

| Métrica                           | Fonte                        | Cadência |
| --------------------------------- | ---------------------------- | -------- |
| CPU total, por núcleo, frequência | `Processor Information`      | 1s       |
| Memória disponível, commit, cache | `Memory`                     | 1s       |
| Disco leitura/escrita, ocupação   | `PhysicalDisk`               | 1s       |
| Rede rx/tx por placa              | `Network Interface`          | 1s       |
| Processos, threads, ctx switches  | `System`                     | 1s       |
| Top processos por CPU e memória   | `Get-Process` + delta de CPU | 3s       |
| Tocando agora (faixa, progresso)  | SMTC via WinRT               | 1s       |
| Notificações do Centro de Ações   | `UserNotificationListener`   | 2s       |
| Espaço em disco, bateria          | CIM (`Win32_*`)              | 15s      |

## Comandos

```bash
pnpm dev           # servidor de desenvolvimento
pnpm build         # build de produção
pnpm start         # serve o build
pnpm lint          # ESLint
pnpm typecheck     # tsc --noEmit
pnpm format        # Prettier --write
```

## Decisões que valem saber

**Contadores .NET, não WMI.** `Get-CimInstance` em classes de performance custa
~300ms por consulta — cedo demais para 1Hz. `System.Diagnostics.PerformanceCounter`
custa menos de 1ms depois da primeira leitura. As 16 leituras de um tick saem em
~20ms.

**Os nomes dos contadores ficam em inglês de propósito.** O .NET resolve pelo índice
invariante do Perflib, então `"Processor Information"` funciona em Windows pt-BR.
Os nomes traduzidos (`"Processador"`) **não** funcionam — o construtor lança exceção.
Não "conserte" isso traduzindo.

**Um contador precisa de ~1s entre leituras.** `NextValue()` chamado duas vezes em
sequência rápida retorna 0, porque não há intervalo para calcular a taxa.

**"Tocando agora" vem do SMTC, não da API do Spotify.** O
`GlobalSystemMediaTransportControlsSessionManager` é a mesma fonte do popup de
mídia do Windows, então funciona com qualquer player — Spotify, navegador, VLC —
sem OAuth, sem app registrada, sem token para renovar. Custa 2-6ms por leitura.

**As notificações são acumuladas do lado do Node, não espelhadas.** O Windows
remove a notificação do Centro de Ações assim que você a dispensa. O painel
existe justamente para ela continuar visível, então o coletor guarda por id e
nunca remove — só descarta as mais antigas ao bater o teto de 200. Espelhar o
Centro de Ações seria o comportamento errado.

**O stdout do coletor força UTF-8.** `[Console]::OutputEncoding` é herdado de
quem inicia o processo. Rodando pelo console dá UTF-8; iniciado pelo Node, cai
no codepage OEM e todo acento vira `�`. A linha que força a codificação no topo
do `collector.ps1` não é decorativa.

**A capa do álbum não vem junto.** O SMTC expõe a thumbnail, mas ela chega como
`IRandomAccessStreamReference`, e a projeção WinRT do PowerShell 5.1 devolve o
stream como `System.__ComObject` sem interface utilizável — `GetInputStreamAt`,
`DataReader` e `AsStreamForRead` falham os três. Sairia com um helper em C#
compilado contra `Windows.winmd`, o que exigiria o Windows SDK instalado. Não
valeu a dependência.

**Temperatura não está disponível.** `MSAcpi_ThermalZoneTemperature` não responde
nesta máquina — comum em notebook. Para ter temperatura/ventoinha/voltagem seria
preciso o LibreHardwareMonitor rodando como admin, e aí a leitura sai da API dele.

**A paleta dos gráficos foi validada, não escolhida no olho.** Azul `#2a78d6` e
laranja `#eb6834` no claro, re-degrauzados para o escuro, contra as superfícies
reais do shadcn: ΔE de daltonismo 24.7 / 26.8, bem acima do piso de 8. Se trocar
as cores, revalide — não confie na aparência.

## Limitações conhecidas

- Só Windows. O coletor é PowerShell puro.
- Sem persistência: o histórico é um buffer de 120s em memória e some no restart.
- GPU sai só como modelo, sem uso — a Intel integrada não expõe contador de carga.
