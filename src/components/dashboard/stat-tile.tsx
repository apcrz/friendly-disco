import { cn } from "@/lib/utils";
import type { Severity } from "@/lib/metrics/format";

const SEVERITY_TEXT: Record<Severity, string> = {
  normal: "text-foreground",
  warning: "text-[var(--status-warning)]",
  critical: "text-[var(--status-critical)]",
};

export function StatTile({
  label,
  value,
  unit,
  detail,
  severity = "normal",
  /**
   * Versão estreita, para quando os quatro tiles dividem meia página.
   * Só encolhe tipografia e respiro — o conteúdo é o mesmo, porque o detalhe
   * ("76% de 32 GB", "fila 2") é o que dá sentido ao número grande.
   */
  compact = false,
  children,
}: {
  label: string;
  value: string;
  unit?: string;
  detail?: string;
  severity?: Severity;
  compact?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("rounded-lg border bg-card", compact ? "p-3" : "p-4")}>
      <p
        className={cn(
          "text-muted-foreground",
          compact ? "text-xs" : "text-sm",
        )}
      >
        {label}
      </p>
      <p className="mt-1 flex items-baseline gap-1">
        {/* Figuras proporcionais: tabular-nums deixa números grandes frouxos. */}
        <span
          className={cn(
            "font-semibold tracking-tight",
            compact ? "text-2xl" : "text-3xl",
            SEVERITY_TEXT[severity],
          )}
        >
          {value}
        </span>
        {unit ? (
          <span
            className={cn(
              "text-muted-foreground",
              compact ? "text-sm" : "text-base",
            )}
          >
            {unit}
          </span>
        ) : null}
      </p>
      {detail ? (
        <p
          className={cn(
            "mt-1 text-muted-foreground",
            compact ? "text-[11px] leading-snug" : "text-xs",
          )}
        >
          {detail}
        </p>
      ) : null}
      {children}
    </div>
  );
}
