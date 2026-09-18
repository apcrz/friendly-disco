"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Cpu,
  Smartphone,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import { useMetrics } from "@/hooks/use-metrics";
import { hasTopProcs, type Sample } from "@/lib/metrics/types";
import {
  formatBps,
  formatBytes,
  formatCount,
  formatMB,
  formatPct,
  formatUptime,
  severityFor,
} from "@/lib/metrics/format";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";
import { CoreGrid } from "@/components/dashboard/core-grid";
import { MetricChart, type Series } from "@/components/dashboard/metric-chart";
import { NotificationFeed } from "@/components/dashboard/notification-feed";
import { NowPlaying } from "@/components/dashboard/now-playing";
import { ProcessTable } from "@/components/dashboard/process-table";
import { StatTile } from "@/components/dashboard/stat-tile";
import { VolumeMeter } from "@/components/dashboard/volume-meter";

const CPU_SERIES: Series[] = [
  {
    key: "cpu",
    label: "CPU",
    color: "var(--chart-1)",
    value: (s) => s.cpu.total,
  },
];

const MB = 1024 * 1024;

// Todas as séries de volume vivem em bytes, para uma única escala servir a
// memória, o disco e a rede.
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

function sumNet(s: Sample, field: "rx" | "tx"): number {
  return s.net.reduce((acc, n) => acc + (n[field] ?? 0), 0);
}

const STATUS_LABEL = {
  connecting: "conectando",
  live: "ao vivo",
  reconnecting: "reconectando",
} as const;

export function Dashboard() {
  const {
    status,
    static: info,
    history,
    latest,
    notifications,
    error,
  } = useMetrics();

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

  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-semibold tracking-tight">
            <Activity className="size-5" />
            {info?.hostname ?? "Monitor"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {info ? (
              <>
                {info.cpuModel} · {info.cpuCores}C/{info.cpuThreads}T ·{" "}
                {info.os} · no ar há {formatUptime(info.bootTime)}
              </>
            ) : (
              "Lendo contadores de desempenho…"
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant={status === "live" ? "secondary" : "outline"}
            className="gap-1.5"
          >
            <span
              className="size-1.5 rounded-full"
              style={{
                backgroundColor:
                  status === "live"
                    ? "var(--status-good)"
                    : "var(--status-warning)",
              }}
            />
            {STATUS_LABEL[status]}
          </Badge>
          <Button variant="ghost" size="icon" asChild title="Modo celular">
            <Link href="/glance" aria-label="Abrir modo celular">
              <Smartphone className="size-4" />
            </Link>
          </Button>
          <ThemeToggle />
        </div>
      </header>

      {error ? (
        <div className="mt-6 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">O coletor falhou</p>
            <p className="mt-1 font-mono text-xs break-all">{error}</p>
          </div>
        </div>
      ) : null}

      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="CPU"
          value={formatPct(latest?.cpu.total, 1)}
          detail={
            latest?.cpu.freq
              ? `${(latest.cpu.freq / 1000).toFixed(2)} GHz · fila ${formatCount(latest.cpu.queue)}`
              : undefined
          }
          severity={severityFor(latest?.cpu.total)}
        />
        <StatTile
          label="Memória"
          value={formatMB(latest?.mem.usedMB)}
          detail={
            latest
              ? `${formatPct(memPct, 1)} de ${formatMB(latest.mem.totalMB)} · ${formatMB(latest.mem.availMB)} livres`
              : undefined
          }
          severity={severityFor(memPct)}
        />
        <StatTile
          label="Disco"
          value={formatBps(
            (latest?.disk.readBps ?? 0) + (latest?.disk.writeBps ?? 0),
          )}
          detail={
            latest
              ? `${formatPct(latest.disk.busyPct)} ocupado · fila ${formatCount(latest.disk.queue)}`
              : undefined
          }
          severity={severityFor(latest?.disk.busyPct)}
        />
        <StatTile
          label="Rede"
          value={formatBps(latest ? sumNet(latest, "rx") : null)}
          unit="↓"
          detail={
            latest
              ? `${formatBps(sumNet(latest, "tx"))} ↑ · ${latest.net[0]?.name ?? "sem placa ativa"}`
              : undefined
          }
        />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Uso de CPU</CardTitle>
            <CardDescription>
              Percentual total nos últimos {history.length}s
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <MetricChart
              samples={history}
              series={CPU_SERIES}
              scale="percent"
              formatValue={(v) => formatPct(v, 1)}
            />
            <CoreGrid cores={latest?.cpu.cores ?? []} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Memória</CardTitle>
            <CardDescription>
              Em uso, de {info ? formatMB(info.totalMemMB) : "—"} totais
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MetricChart
              samples={history}
              series={MEM_SERIES}
              scale="bytes"
              fixedMax={info ? info.totalMemMB * MB : undefined}
              formatValue={formatBytes}
              height={232}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Disco</CardTitle>
            <CardDescription>Taxa de leitura e escrita</CardDescription>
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
            <CardDescription>
              Somando as placas com tráfego ativo
            </CardDescription>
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
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Notificações</CardTitle>
            <CardDescription>
              Ficam aqui mesmo depois de dispensadas no Windows
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NotificationFeed
              items={notifications}
              access={info?.notifAccess}
            />
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Tocando agora</CardTitle>
            </CardHeader>
            <CardContent>
              <NowPlaying media={latest?.media ?? null} />
            </CardContent>
          </Card>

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
                <p className="text-sm text-muted-foreground">Lendo volumes…</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sistema</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row
                icon={<Cpu className="size-3.5" />}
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
                  icon={
                    latest.battery.charging ? (
                      <BatteryCharging className="size-3.5" />
                    ) : undefined
                  }
                  label="Bateria"
                  value={`${latest.battery.percent}%${latest.battery.charging ? " · carregando" : ""}`}
                />
              ) : null}
              {info?.gpuModel ? (
                <Row label="GPU" value={info.gpuModel} />
              ) : null}
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="mt-4">
        <Card>
          <CardHeader>
            <CardTitle>Processos</CardTitle>
            <CardDescription>
              Os maiores consumidores, atualizados a cada 3s
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ProcessTable byCpu={topProcs.byCpu} byMem={topProcs.byMem} />
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function Row({
  icon,
  label,
  value,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="text-right tabular-nums">{value}</span>
    </div>
  );
}
