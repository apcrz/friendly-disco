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
  children,
}: {
  label: string;
  value: string;
  unit?: string;
  detail?: string;
  severity?: Severity;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 flex items-baseline gap-1">
        {/* Figuras proporcionais: tabular-nums deixa números grandes frouxos. */}
        <span
          className={cn(
            "text-3xl font-semibold tracking-tight",
            SEVERITY_TEXT[severity],
          )}
        >
          {value}
        </span>
        {unit ? (
          <span className="text-base text-muted-foreground">{unit}</span>
        ) : null}
      </p>
      {detail ? (
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      ) : null}
      {children}
    </div>
  );
}
