"use client";

import { useMemo } from "react";
import { BellRing, Music, WifiOff } from "lucide-react";

import { useMetrics } from "@/hooks/use-metrics";
import { formatTrackTime, useTrackPosition } from "@/hooks/use-track-position";
import { formatBps, formatPct, formatRelative } from "@/lib/metrics/format";
import { groupNotifications } from "@/lib/metrics/group-notifications";
import type { Sample } from "@/lib/metrics/types";
import { Clock } from "@/components/glance/clock";
import { Sparkline } from "@/components/glance/sparkline";
import { useLatestArrival } from "@/components/glance/use-latest-arrival";
import {
  useBurnInShift,
  useWakeLock,
} from "@/components/glance/use-screen-care";

function sumNet(s: Sample, field: "rx" | "tx"): number {
  return s.net.reduce((acc, n) => acc + (n[field] ?? 0), 0);
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="flex items-center gap-1.5 tracking-wide text-neutral-500 uppercase"
      style={{ fontSize: "var(--g-label)" }}
    >
      {children}
    </p>
  );
}

/**
 * Métrica em modo pano de fundo.
 *
 * Era o elemento maior da tela, o que estava invertido: num painel para saber
 * "o que está rolando", `CPU 8%` é o dado menos acionável que existe. Continua
 * presente, sem disputar a atenção.
 */
function Metric({
  label,
  value,
  values,
  max,
  warn,
}: {
  label: string;
  value: string;
  values: (number | null)[];
  max?: number;
  warn?: boolean;
}) {
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-2">
        <span
          className="tracking-wide text-neutral-500 uppercase"
          style={{ fontSize: "var(--g-label)" }}
        >
          {label}
        </span>
        <span
          className="font-medium whitespace-nowrap tabular-nums"
          style={{
            fontSize: "var(--g-title)",
            color: warn ? "var(--status-warning)" : undefined,
          }}
        >
          {value}
        </span>
      </div>
      <div className="mt-1">
        <Sparkline values={values} max={max} height="var(--g-spark-sm)" />
      </div>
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

  const groups = useMemo(
    () => groupNotifications(notifications).slice(0, 12),
    [notifications],
  );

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
  const position = useTrackPosition(media);
  const offline = status !== "live" || stale;

  return (
    <div
      // h-full e não h-dvh: o pai já é `fixed inset-0`, exatamente o viewport.
      // Em navegador de celular, dvh conta a barra do navegador retraída e
      // devolve mais altura do que existe de fato, cortando o rodapé.
      className="flex h-full w-full flex-col overflow-hidden bg-black p-4 text-white transition-transform duration-1000"
      style={shift}
    >
      <header className="flex shrink-0 items-start justify-between gap-4">
        <Clock />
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

      {/* Em pé empilha, deitado divide em duas colunas. O feed fica com a
          coluna maior: é o conteúdo, não o enfeite. */}
      <div
        className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] overflow-hidden pt-3 landscape:grid-cols-[1.45fr_1fr] landscape:grid-rows-1"
        style={{ gap: "var(--g-gap)" }}
      >
        {/* min-h-0 é obrigatório: item de grid nasce com min-height:auto e se
            recusa a encolher abaixo do próprio conteúdo, estourando a célula. */}
        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden">
          <Label>
            <BellRing className="size-[1em]" />
            Notificações
          </Label>
          <ul
            className="mt-2 flex min-h-0 flex-col overflow-hidden"
            // O corte é por desenho — mandamos mais itens do que cabem para
            // preencher qualquer altura. O esmaecimento na base faz isso ler
            // como "tem mais abaixo" em vez de texto decepado.
            data-clip-ok
            style={{
              gap: "var(--g-gap)",
              maskImage:
                "linear-gradient(to bottom, #000 calc(100% - 2.5rem), transparent)",
            }}
          >
            {groups.length === 0 ? (
              <li
                className="text-neutral-600"
                style={{ fontSize: "var(--g-body)" }}
              >
                nenhuma ainda
              </li>
            ) : (
              groups.map((g) => (
                <li key={g.id} className="min-w-0 shrink-0">
                  <p
                    className="flex items-center gap-2 text-neutral-500"
                    style={{ fontSize: "var(--g-label)" }}
                  >
                    <span className="truncate">
                      {g.app} · {formatRelative(g.at)}
                    </span>
                    {g.count > 1 ? (
                      <span className="shrink-0 rounded-full bg-neutral-800 px-1.5 text-neutral-300 tabular-nums">
                        {g.count}
                      </span>
                    ) : null}
                  </p>
                  {g.title ? (
                    <p
                      className="truncate text-neutral-100"
                      style={{ fontSize: "var(--g-title)" }}
                    >
                      {g.title}
                    </p>
                  ) : null}
                  {g.body ? (
                    <p
                      className="truncate text-neutral-500"
                      style={{ fontSize: "var(--g-body)" }}
                    >
                      {g.body}
                    </p>
                  ) : null}
                </li>
              ))
            )}
          </ul>
        </div>

        <div
          className="flex min-h-0 min-w-0 flex-col justify-between overflow-hidden"
          style={{ gap: "var(--g-gap)" }}
        >
          <div className="min-w-0 shrink-0">
            <Label>
              <Music className="size-[1em]" />
              Tocando
            </Label>
            {media ? (
              <div className="mt-1.5 min-w-0">
                <p
                  className="truncate font-medium"
                  style={{ fontSize: "var(--g-title)" }}
                >
                  {media.title}
                </p>
                <p
                  className="truncate text-neutral-400"
                  style={{ fontSize: "var(--g-body)" }}
                >
                  {media.artist}
                </p>
                {media.durationSec > 0 ? (
                  <div className="mt-2">
                    <div className="h-0.5 overflow-hidden rounded-full bg-neutral-800">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, (position / media.durationSec) * 100)}%`,
                          backgroundColor: "var(--chart-1)",
                        }}
                      />
                    </div>
                    <div
                      className="mt-1 flex justify-between text-neutral-500 tabular-nums"
                      style={{ fontSize: "var(--g-label)" }}
                    >
                      <span>{formatTrackTime(position)}</span>
                      <span>{formatTrackTime(media.durationSec)}</span>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <p
                className="mt-1.5 text-neutral-600"
                style={{ fontSize: "var(--g-body)" }}
              >
                nada tocando
              </p>
            )}
          </div>

          <div className="shrink-0" style={{ marginTop: "var(--g-gap)" }}>
            <div className="flex gap-4">
              <Metric
                label="CPU"
                value={formatPct(latest?.cpu.total)}
                values={cpuSeries}
                max={100}
                warn={(latest?.cpu.total ?? 0) >= 90}
              />
              <Metric
                label="RAM"
                value={formatPct(memPct)}
                values={memSeries}
                max={100}
                warn={(memPct ?? 0) >= 90}
              />
            </div>
            <div className="mt-2 flex gap-4">
              <Metric
                label="Disco"
                value={formatBps(
                  (latest?.disk.readBps ?? 0) + (latest?.disk.writeBps ?? 0),
                )}
                values={diskSeries}
              />
              <Metric
                label="Rede"
                value={formatBps(latest ? sumNet(latest, "rx") : null)}
                values={netSeries}
              />
            </div>
            {wakeLock === "insecure" ? (
              <p className="mt-2 text-[10px] leading-tight text-neutral-600">
                Ajuste o tempo de tela no aparelho — manter acesa pelo navegador
                exige HTTPS.
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Destaque de chegada: cobre a tela por 30s e sai sozinho. */}
      {arrival ? (
        <div
          className="absolute inset-0 z-10 flex animate-in flex-col justify-center bg-black p-8 duration-300 fade-in"
          style={{ gap: "var(--g-gap)" }}
        >
          <p
            className="flex items-center gap-2 tracking-wide text-neutral-500 uppercase"
            style={{ fontSize: "var(--g-label)" }}
          >
            <BellRing className="size-[1em]" />
            {arrival.app}
          </p>
          {arrival.title ? (
            <p
              className="leading-tight font-semibold"
              // Metade do número principal: grande para ler de longe, sem um
              // título comprido estourar a tela.
              style={{ fontSize: "calc(var(--g-hero) * 0.5)" }}
            >
              {arrival.title}
            </p>
          ) : null}
          {arrival.body ? (
            <p
              className="line-clamp-4 text-neutral-400"
              style={{ fontSize: "var(--g-body)" }}
            >
              {arrival.body}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
