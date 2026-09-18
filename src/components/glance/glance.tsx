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
      <p
        className="tracking-wide text-neutral-500 uppercase"
        style={{ fontSize: "var(--g-label)" }}
      >
        {label}
      </p>
      <p
        className="leading-[0.95] font-semibold tracking-tight"
        style={{ fontSize: "var(--g-hero)", color: SEVERITY_COLOR[severity] }}
      >
        {value}
      </p>
      <div className="mt-2">
        <Sparkline values={values} max={max} />
      </div>
      <p
        className="mt-1 text-neutral-500 tabular-nums"
        style={{ fontSize: "var(--g-label)" }}
      >
        {sub}
      </p>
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
        <span
          className="tracking-wide text-neutral-500 uppercase"
          style={{ fontSize: "var(--g-label)" }}
        >
          {label}
        </span>
        {/* whitespace-nowrap: "157 KB/s" quebrava em duas linhas na coluna
            estreita do modo retrato. */}
        <span
          className="font-medium whitespace-nowrap tabular-nums"
          style={{ fontSize: "var(--g-body)" }}
        >
          {value}
        </span>
      </div>
      <div className="mt-1">
        <Sparkline values={values} height="var(--g-spark-sm)" />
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
  // Manda mais do que cabe deitado e deixa o container recortar: em pé sobra
  // altura para umas oito, deitado só entram três. Assim o mesmo componente
  // preenche as duas orientações sem medir nada.
  const recent = notifications.slice(0, 10);
  const offline = status !== "live" || stale;

  return (
    <div
      // h-full e não h-dvh: o pai já é `fixed inset-0`, exatamente o viewport.
      // Em navegador de celular, dvh conta a barra do navegador retraída e
      // devolve mais altura do que existe de fato, cortando o rodapé.
      className="flex h-full w-full flex-col overflow-hidden bg-black p-4 text-white transition-transform duration-1000"
      style={shift}
    >
      <header
        className="flex shrink-0 items-center justify-between gap-3 text-neutral-500"
        style={{ fontSize: "var(--g-label)" }}
      >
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

      {/* Em pé empilha, deitado divide em duas colunas. Não é a mesma tela
          espremida: na vertical não há largura para números grandes lado a
          lado com um feed de texto. */}
      <div
        className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden pt-2 landscape:grid-cols-[1.15fr_1fr] landscape:grid-rows-1"
        style={{ gap: "var(--g-gap)" }}
      >
        {/* min-h-0 é obrigatório: item de grid nasce com min-height:auto e se
            recusa a encolher abaixo do próprio conteúdo, estourando a célula
            em vez de deixar o gráfico ceder espaço. */}
        <div
          className="flex min-h-0 min-w-0 flex-col landscape:justify-center"
          style={{ gap: "var(--g-gap)" }}
        >
          <div className="flex min-h-0 gap-5">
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

          <div className="flex shrink-0 gap-5">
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

        <div
          className="flex min-h-0 min-w-0 flex-col overflow-hidden"
          style={{ gap: "var(--g-gap)" }}
        >
          <div className="min-w-0 shrink-0">
            <p
              className="flex items-center gap-1.5 tracking-wide text-neutral-500 uppercase"
              style={{ fontSize: "var(--g-label)" }}
            >
              <Music className="size-[1em]" />
              Tocando
            </p>
            {media ? (
              <div className="mt-1 min-w-0">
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
              </div>
            ) : (
              <p
                className="mt-1 text-neutral-600"
                style={{ fontSize: "var(--g-body)" }}
              >
                nada tocando
              </p>
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <p
              className="flex shrink-0 items-center gap-1.5 tracking-wide text-neutral-500 uppercase"
              style={{ fontSize: "var(--g-label)" }}
            >
              <BellRing className="size-[1em]" />
              Notificações
            </p>
            <ul
              className="mt-1.5 flex min-h-0 flex-col overflow-hidden"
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
              {recent.length === 0 ? (
                <li
                  className="text-neutral-600"
                  style={{ fontSize: "var(--g-body)" }}
                >
                  nenhuma ainda
                </li>
              ) : (
                recent.map((n) => (
                  <li key={n.id} className="min-w-0 shrink-0">
                    <p
                      className="truncate text-neutral-500"
                      style={{ fontSize: "var(--g-label)" }}
                    >
                      {n.app} · {formatRelative(n.at)}
                    </p>
                    {n.title ? (
                      <p
                        className="truncate text-neutral-200"
                        style={{ fontSize: "var(--g-title)" }}
                      >
                        {n.title}
                      </p>
                    ) : null}
                    {n.body ? (
                      <p
                        className="truncate text-neutral-500"
                        style={{ fontSize: "var(--g-body)" }}
                      >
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
