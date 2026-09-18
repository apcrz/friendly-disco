import { severityFor, type Severity } from "@/lib/metrics/format";
import type { Volume } from "@/lib/metrics/types";

const FILL: Record<Severity, string> = {
  normal: "var(--chart-1)",
  warning: "var(--status-warning)",
  critical: "var(--status-critical)",
};

export function VolumeMeter({ volume }: { volume: Volume }) {
  const severity = severityFor(volume.usedPct);
  const used = volume.totalGB - volume.freeGB;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium">
          {volume.mount}
          {volume.label ? (
            <span className="ml-1.5 font-normal text-muted-foreground">
              {volume.label}
            </span>
          ) : null}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {used.toFixed(0)} / {volume.totalGB.toFixed(0)} GB
        </p>
      </div>
      {/* Trilha é um degrau mais claro da própria rampa, para o estado ler ao
          longo da barra inteira. */}
      <div
        className="mt-2 h-2 overflow-hidden rounded-full"
        style={{ backgroundColor: "var(--ramp-0)" }}
        role="meter"
        aria-valuenow={volume.usedPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Uso de ${volume.mount}`}
      >
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{
            width: `${Math.min(100, volume.usedPct)}%`,
            backgroundColor: FILL[severity],
          }}
        />
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
        {volume.usedPct.toFixed(1)}% usado · {volume.freeGB.toFixed(0)} GB
        livres
      </p>
    </div>
  );
}
