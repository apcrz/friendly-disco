"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatPct } from "@/lib/metrics/format";

// Doze núcleos passam muito do teto categórico (8), então a cor aqui codifica
// magnitude por uma rampa de matiz única — os degraus vivem em globals.css e
// trocam sozinhos no tema escuro.
const RAMP_STEPS = 7;

function rampVar(pct: number | null) {
  const clamped = Math.min(100, Math.max(0, pct ?? 0));
  const idx = Math.min(
    RAMP_STEPS - 1,
    Math.floor((clamped / 100) * RAMP_STEPS),
  );
  return `var(--ramp-${idx})`;
}

export function CoreGrid({ cores }: { cores: (number | null)[] }) {
  if (cores.length === 0) return null;

  return (
    <div>
      <div className="flex flex-wrap gap-1">
        {cores.map((pct, i) => (
          <Tooltip key={i}>
            <TooltipTrigger asChild>
              <div
                className="h-9 flex-1 basis-10 rounded-sm"
                style={{ backgroundColor: rampVar(pct) }}
                role="img"
                aria-label={`Núcleo ${i}: ${formatPct(pct)}`}
              />
            </TooltipTrigger>
            <TooltipContent>
              Núcleo {i} · {formatPct(pct, 1)}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
        <span>0%</span>
        <div
          className="h-1.5 flex-1 rounded-full"
          style={{
            backgroundImage:
              "linear-gradient(to right, var(--ramp-0), var(--ramp-3), var(--ramp-6))",
          }}
        />
        <span>100%</span>
      </div>
    </div>
  );
}
