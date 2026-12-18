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

## Modo celular (`/glance`)

Tela separada para um aparelho deitado, apoiado e ligado o dia inteiro. Não é o
painel de desktop espremido — o trabalho é outro: o desktop serve para
investigar, o celular para bater o olho de longe.

```bash
pnpm build && pnpm start   # produção, não dev: HMR vaza memória em dias
pnpm phone                 # noutro terminal: abre o painel no celular ao plugar o cabo
# o endereço no celular é http://localhost:3123/glance
```

Precisa de depuração USB ligada no celular e do `adb` no PC
(`winget install Google.PlatformTools`). Funciona com Android; iOS não tem
`adb`.

### Subir junto com o Windows

```bash
pnpm autostart       # builda, instala o atalho na pasta Inicializar e já sobe
pnpm autostart:off   # remove o atalho e encerra
```

Sobe no logon, sem janela, servidor e túnel do celular juntos. Feche antes o
`pnpm dev`/`start`, que ocupam a mesma porta. Depois de mudar o código, rode
`pnpm autostart` de novo. Logs em `%LOCALAPPDATA%\notify`.

### Segurança

O painel não tem login e mostra as notificações do PC, então ele **não vai para
a rede**: `dev` e `start` escutam só em `127.0.0.1`, e o celular chega pelo cabo
com `adb reverse`. O [proxy.ts](src/proxy.ts) ainda recusa `Host` e `Origin` que
não sejam locais, para que um site aberto no navegador do PC não alcance a API.
Com o túnel ativo, outros apps do próprio celular também alcançam a porta.

O que essa tela faz de diferente:

- **Sem Recharts.** Os sparklines são SVG inline. Carregar 458 KB de biblioteca
  de gráfico para desenhar quatro linhas, e re-renderizar isso a 1Hz por dez
  horas, é gasto de bateria sem contrapartida.
- **Preto forçado, sem preenchimento de área.** Em OLED, pixel preto é pixel
  desligado. Uma área preenchida sob um valor alto e estável seria um bloco
  aceso permanente — muita luz, nenhuma informação a mais.
- **O conteúdo passeia alguns pixels** a cada 90s. Imagem retida em OLED é dano
  físico no painel, não algo que se conserte depois no software.
- **Reconexão ao acordar.** Depois que a tela apaga e o Wi-Fi dorme, o SSE pode
  ficar aberto e morto — parece conectado e nunca entrega nada. A tela reconecta
  ao voltar a ficar visível e se marca como parada se o dado envelhecer, em vez
  de exibir número velho como se fosse agora.
- **Notificação nova toma a tela** por 30s e sai sozinha.
- **Em pé empilha, deitado divide em duas colunas.** Não é a mesma tela
  espremida — na vertical não há largura para números grandes lado a lado com
  um feed de texto.
- **Tudo dimensionado em `vmin` com piso e teto.** A mesma tela serve um celular
  de 360px lido a um metro e uma TV de 1080p lida a três. Medida fixa em px
  escolheria um dos dois. `vmin` e não `vw` porque o lado menor é o que limita,
  em qualquer orientação.
- **A lista manda mais itens do que cabem** e o container recorta, com
  esmaecimento na base. É assim que ela preenche qualquer altura sem medir
  nada: em pé entram umas nove, deitado três.

### Compatibilidade

Tailwind 4 usa `color-mix()` (106 ocorrências no CSS gerado), `@property` e
`:has()`. O piso real é **Chrome 111+ / Safari 16.4+**. Abaixo disso a tela não
dá erro — ela renderiza com cores faltando, que é pior de diagnosticar. Em
Android, o Chrome se atualiza sozinho: Android 8+ está tranquilo, Android 5 ou 6
trava numa versão velha demais e quebra.

### Manter a tela acesa

A Wake Lock API só funciona em contexto seguro. `http://localhost` é um, então
pelo cabo ela funciona no navegador que a suporta. Se a tela avisar que não dá,
ajuste o tempo de tela no próprio aparelho.

Um aviso que não é de software: aparelho plugado a 100% com tela acesa o dia
inteiro esquenta e incha a bateria. Se o seu tiver limite de carga, vale ligar.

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
