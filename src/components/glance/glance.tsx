"use client";

import { BellRing, Music, WifiOff } from "lucide-react";

import { useMetrics } from "@/hooks/use-metrics";
import {
  formatBps,
  formatPct,
  formatRelative,
  severityFor,
} from "@/lib/metrics/format";
import type { Sample } from "@/lib/metrics/types";
import { Sparkline } from "@/components/glance/sparkline";
import { useLatestArrival } from "@/components/glance/use-latest-arrival";
import {
  useBurnInShift,
  useWakeLock,
} from "@/components/glance/use-screen-care";

const SEVERITY_COLOR = {
  normal: "var(--foreground)",
  warning: "var(--status-warning)",
  critical: "var(--status-critical)",
} as const;

function sumNet(s: Sample, field: "rx" | "tx"): number {
  return s.net.reduce((acc, n) => acc + (n[field] ?? 0), 0);
}

/** Métrica grande: o par que se lê de um metro de distância. */
function Hero({
  label,
  value,
  sub,
  values,
  max,
  severity,
}: {
  label: string;
  value: string;
  sub: string;
  values: (number | null)[];
  max?: number;
  severity: "normal" | "warning" | "critical";
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <p className="text-xs tracking-wide text-neutral-500 uppercase">
        {label}
      </p>
      <p
        className="text-[3.5rem] leading-[0.95] font-semibold tracking-tight"
        style={{ color: SEVERITY_COLOR[severity] }}
      >
        {value}
      </p>
      {/* O gráfico cresce para ocupar a sobra: sem ele a tela ficaria com um
          vão morto no meio, que é espaço desperdiçado num painel de relance. */}
      <Sparkline values={values} max={max} className="mt-2 min-h-0 flex-1" />
      <p className="mt-1 text-xs text-neutral-500 tabular-nums">{sub}</p>
    </div>
  );
}

/** Métrica secundária: número e linha, sem peso visual. */
function Minor({
  label,
  value,
  values,
}: {
  label: string;
  value: string;
  values: (number | null)[];
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs tracking-wide text-neutral-500 uppercase">
          {label}
        </span>
        <span className="text-base font-medium tabular-nums">{value}</span>
      </div>
      <Sparkline values={values} className="mt-1 min-h-0 flex-1" />
    </div>
  );
}

export function Glance() {
  const {
    status,
    static: info,
    history,
    latest,
    notifications,
    stale,
  } = useMetrics();
  const arrival = useLatestArrival(notifications);
  const shift = useBurnInShift();
  const wakeLock = useWakeLock();

  const memPct =
    latest && latest.mem.usedMB != null
      ? (latest.mem.usedMB / latest.mem.totalMB) * 100
      : null;

  const cpuSeries = history.map((s) => s.cpu.total);
  const memSeries = history.map((s) =>
    s.mem.usedMB == null ? null : (s.mem.usedMB / s.mem.totalMB) * 100,
  );
  const diskSeries = history.map(
    (s) => (s.disk.readBps ?? 0) + (s.disk.writeBps ?? 0),
  );
  const netSeries = history.map((s) => sumNet(s, "rx") + sumNet(s, "tx"));

  const media = latest?.media ?? null;
  const recent = notifications.slice(0, 3);
  const offline = status !== "live" || stale;

  return (
    <div
      // h-full e não h-dvh: o pai já é `fixed inset-0`, exatamente o viewport.
      // Em navegador de celular, dvh conta a barra do navegador retraída e
      // devolve mais altura do que existe de fato, cortando o rodapé.
      className="flex h-full w-full flex-col overflow-hidden bg-black p-4 text-white transition-transform duration-1000"
      style={shift}
    >
      <header className="flex shrink-0 items-center justify-between gap-3 text-[11px] text-neutral-500">
        <span className="truncate tracking-wide uppercase">
          {info?.hostname ?? "—"}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {offline ? (
            <>
              <WifiOff className="size-3" />
              {stale && status === "live" ? "sem dados" : "reconectando"}
            </>
          ) : (
            <>
              <span
                className="size-1.5 rounded-full"
                style={{ backgroundColor: "var(--status-good)" }}
              />
              ao vivo
            </>
          )}
        </span>
      </header>

      {/* Duas colunas: números à esquerda, contexto à direita. */}
      <div className="grid min-h-0 flex-1 grid-cols-[1.15fr_1fr] gap-4 overflow-hidden pt-2">
        {/* min-h-0 é obrigatório: item de grid nasce com min-height:auto e se
            recusa a encolher abaixo do próprio conteúdo, estourando a célula
            em vez de deixar o gráfico ceder espaço. */}
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <div className="flex min-h-0 flex-1 gap-5">
            <Hero
              label="CPU"
              value={formatPct(latest?.cpu.total)}
              sub={
                latest?.cpu.freq
                  ? `${(latest.cpu.freq / 1000).toFixed(1)} GHz`
                  : "—"
              }
              values={cpuSeries}
              max={100}
              severity={severityFor(latest?.cpu.total)}
            />
            <Hero
              label="RAM"
              value={formatPct(memPct)}
              sub={
                latest?.mem.availMB != null
                  ? `${(latest.mem.availMB / 1024).toFixed(1)} GB livres`
                  : "—"
              }
              values={memSeries}
              max={100}
              severity={severityFor(memPct)}
            />
          </div>

          {/* Altura fixa: as métricas secundárias não disputam espaço com o
              par principal, que é o que se lê de longe. */}
          <div className="flex h-17 shrink-0 gap-5">
            <Minor
              label="Disco"
              value={formatBps(
                (latest?.disk.readBps ?? 0) + (latest?.disk.writeBps ?? 0),
              )}
              values={diskSeries}
            />
            <Minor
              label="Rede"
              value={formatBps(latest ? sumNet(latest, "rx") : null)}
              values={netSeries}
            />
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-col gap-3 overflow-hidden">
          <div className="min-w-0 shrink-0">
            <p className="flex items-center gap-1.5 text-[11px] tracking-wide text-neutral-500 uppercase">
              <Music className="size-3" />
              Tocando
            </p>
            {media ? (
              <div className="mt-1 min-w-0">
                <p className="truncate text-sm font-medium">{media.title}</p>
                <p className="truncate text-xs text-neutral-400">
                  {media.artist}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-xs text-neutral-600">nada tocando</p>
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <p className="flex shrink-0 items-center gap-1.5 text-[11px] tracking-wide text-neutral-500 uppercase">
              <BellRing className="size-3" />
              Notificações
            </p>
            <ul className="mt-1.5 space-y-2.5">
              {recent.length === 0 ? (
                <li className="text-xs text-neutral-600">nenhuma ainda</li>
              ) : (
                recent.map((n) => (
                  <li key={n.id} className="min-w-0">
                    <p className="truncate text-[11px] text-neutral-500">
                      {n.app} · {formatRelative(n.at)}
                    </p>
                    {n.title ? (
                      <p className="truncate text-sm text-neutral-200">
                        {n.title}
                      </p>
                    ) : null}
                    {n.body ? (
                      <p className="truncate text-xs text-neutral-500">
                        {n.body}
                      </p>
                    ) : null}
                  </li>
                ))
              )}
            </ul>
          </div>

          {wakeLock === "insecure" ? (
            <p className="shrink-0 text-[10px] leading-tight text-neutral-600">
              Ajuste o tempo de tela no aparelho — manter acesa pelo navegador
              exige HTTPS.
            </p>
          ) : null}
        </div>
      </div>

      {/* Destaque de chegada: cobre a tela por 30s e sai sozinho. */}
      {arrival ? (
        <div className="absolute inset-0 z-10 flex animate-in flex-col justify-center gap-2 bg-black p-8 duration-300 fade-in">
          <p className="flex items-center gap-2 text-xs tracking-wide text-neutral-500 uppercase">
            <BellRing className="size-3.5" />
            {arrival.app}
          </p>
          {arrival.title ? (
            <p className="text-2xl leading-tight font-semibold">
              {arrival.title}
            </p>
          ) : null}
          {arrival.body ? (
            <p className="line-clamp-4 text-sm text-neutral-400">
              {arrival.body}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
