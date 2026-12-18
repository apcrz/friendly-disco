"use client";

import { useMemo } from "react";
import { WifiOff } from "lucide-react";

import { useMetrics } from "@/hooks/use-metrics";
import { hasTopProcs, type Sample } from "@/lib/metrics/types";
import {
  formatBps,
  formatBytes,
  formatCount,
  formatMB,
  formatPct,
  severityFor,
} from "@/lib/metrics/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Clock } from "@/components/glance/clock";
import { FullscreenButton } from "@/components/glance/fullscreen-button";
import {
  useBurnInShift,
  useWakeLock,
} from "@/components/glance/use-screen-care";
import { MetricChart, type Series } from "@/components/dashboard/metric-chart";
import { NotificationFeed } from "@/components/dashboard/notification-feed";
import { NowPlaying } from "@/components/dashboard/now-playing";
import { ProcessTable } from "@/components/dashboard/process-table";
import { StatTile } from "@/components/dashboard/stat-tile";
import { VolumeMeter } from "@/components/dashboard/volume-meter";

const MB = 1024 * 1024;

function sumNet(s: Sample, field: "rx" | "tx"): number {
  return s.net.reduce((acc, n) => acc + (n[field] ?? 0), 0);
}

// Cópia das séries do painel de desktop, de propósito: o painel está congelado
// e extrair isto para um módulo comum significaria editá-lo. Se um dia ele
// abrir para mexida, as duas listas viram uma só.
const CPU_SERIES: Series[] = [
  {
    key: "cpu",
    label: "CPU",
    color: "var(--chart-1)",
    value: (s) => s.cpu.total,
  },
];

const MEM_SERIES: Series[] = [
  {
    key: "mem",
    label: "Memória",
    color: "var(--chart-1)",
    value: (s) => (s.mem.usedMB == null ? null : s.mem.usedMB * MB),
  },
];

const DISK_SERIES: Series[] = [
  {
    key: "read",
    label: "Leitura",
    color: "var(--chart-1)",
    value: (s) => s.disk.readBps,
  },
  {
    key: "write",
    label: "Escrita",
    color: "var(--chart-2)",
    value: (s) => s.disk.writeBps,
  },
];

const NET_SERIES: Series[] = [
  {
    key: "rx",
    label: "Download",
    color: "var(--chart-1)",
    value: (s) => sumNet(s, "rx"),
  },
  {
    key: "tx",
    label: "Upload",
    color: "var(--chart-2)",
    value: (s) => sumNet(s, "tx"),
  },
];

/**
 * A tela de celular do projeto.
 *
 * A ordem é a de quem olha o telefone: primeiro o que está tocando, depois os
 * quatro números, depois as notificações. Gráfico, processo e sistema existem,
 * mas atrás de uma aba — no celular, empilhar tudo é o que transforma painel
 * em despejo de dados.
 *
 * O preto continua forçado pelo layout da rota: em tela OLED, pixel preto é
 * pixel desligado.
 */
export function Glance() {
  const {
    status,
    static: info,
    history,
    latest,
    notifications,
    stale,
  } = useMetrics();

  // Uma tela que se apaga enquanto você olha para ela não serve como monitor.
  const wakeLock = useWakeLock();
  // E uma que fica acesa o dia inteiro não pode deixar nada parado no lugar.
  const shift = useBurnInShift();

  const topProcs = useMemo(() => {
    if (!latest || !hasTopProcs(latest.topProcs)) {
      return { byCpu: [], byMem: [] };
    }
    return latest.topProcs;
  }, [latest]);

  const memPct =
    latest && latest.mem.usedMB != null
      ? (latest.mem.usedMB / latest.mem.totalMB) * 100
      : null;

  const offline = status !== "live" || stale;

  return (
    <div className="min-h-dvh px-4 py-5" style={shift}>
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <Clock />
          <FullscreenButton />
        </div>
        <div
          className="flex shrink-0 items-center gap-1.5 text-neutral-500"
          style={{ fontSize: "var(--g-label)" }}
        >
          {offline ? (
            <>
              <WifiOff className="size-[1em]" />
              {stale && status === "live" ? "sem dados" : "reconectando"}
            </>
          ) : (
            <>
              <span className="truncate">{info?.hostname ?? "—"}</span>
              <span
                className="size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: "var(--status-good)" }}
              />
            </>
          )}
        </div>
      </header>

      <div className="mt-5 space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Tocando agora</CardTitle>
          </CardHeader>
          <CardContent>
            <NowPlaying media={latest?.media ?? null} />
          </CardContent>
        </Card>

        {/* Rótulo e número, sem linha de detalhe: é o que faz a tela parecer
            painel e não terminal. */}
        <div className="grid grid-cols-2 gap-4">
          <StatTile
            compact
            label="CPU"
            value={formatPct(latest?.cpu.total, 1)}
            severity={severityFor(latest?.cpu.total)}
          />
          <StatTile
            compact
            label="Memória"
            value={formatMB(latest?.mem.usedMB)}
            severity={severityFor(memPct)}
          />
          <StatTile
            compact
            label="Disco"
            value={formatBps(
              (latest?.disk.readBps ?? 0) + (latest?.disk.writeBps ?? 0),
            )}
            severity={severityFor(latest?.disk.busyPct)}
          />
          <StatTile
            compact
            label="Rede"
            value={formatBps(latest ? sumNet(latest, "rx") : null)}
            unit="↓"
          />
        </div>

        {/* Altura proporcional à tela: o feed rola por dentro em vez de
            empurrar as abas para fora do alcance do polegar. */}
        <div className="h-[55vh]">
          <Card className="flex h-full flex-col">
            <CardHeader>
              <CardTitle>Notificações</CardTitle>
            </CardHeader>
            <CardContent className="min-h-0 flex-1">
              <NotificationFeed
                items={notifications}
                access={info?.notifAccess}
              />
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="graficos">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="graficos">Gráficos</TabsTrigger>
            <TabsTrigger value="processos">Processos</TabsTrigger>
            <TabsTrigger value="sistema">Sistema</TabsTrigger>
          </TabsList>

          <TabsContent value="graficos" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>CPU</CardTitle>
              </CardHeader>
              <CardContent>
                <MetricChart
                  samples={history}
                  series={CPU_SERIES}
                  scale="percent"
                  formatValue={(v) => formatPct(v, 1)}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Memória</CardTitle>
              </CardHeader>
              <CardContent>
                <MetricChart
                  samples={history}
                  series={MEM_SERIES}
                  scale="bytes"
                  fixedMax={info ? info.totalMemMB * MB : undefined}
                  formatValue={formatBytes}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Disco</CardTitle>
              </CardHeader>
              <CardContent>
                <MetricChart
                  samples={history}
                  series={DISK_SERIES}
                  scale="bytes"
                  formatValue={formatBps}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Rede</CardTitle>
              </CardHeader>
              <CardContent>
                <MetricChart
                  samples={history}
                  series={NET_SERIES}
                  scale="bytes"
                  formatValue={formatBps}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="processos">
            <Card>
              <CardContent>
                <ProcessTable byCpu={topProcs.byCpu} byMem={topProcs.byMem} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sistema" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Armazenamento</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {latest?.volumes.length ? (
                  latest.volumes.map((v) => (
                    <VolumeMeter key={v.mount} volume={v} />
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Lendo volumes…
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Sistema</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <Row
                  label="Processos"
                  value={formatCount(latest?.sys.processes)}
                />
                <Row label="Threads" value={formatCount(latest?.sys.threads)} />
                <Row
                  label="Trocas de contexto"
                  value={`${formatCount(latest?.sys.ctxSw)}/s`}
                />
                {latest?.battery ? (
                  <Row
                    label="Bateria"
                    value={`${latest.battery.percent}%${latest.battery.charging ? " · carregando" : ""}`}
                  />
                ) : null}
                {info?.gpuModel ? (
                  <Row label="GPU" value={info.gpuModel} />
                ) : null}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {wakeLock === "insecure" ? (
          <p className="text-xs text-muted-foreground">
            Ajuste o tempo de tela no aparelho — manter acesa pelo navegador
            exige HTTPS.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right tabular-nums">{value}</span>
    </div>
  );
}
