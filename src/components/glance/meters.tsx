/**
 * Duas variantes de medidor para comparar na tela contra o sparkline.
 *
 * Ambas mostram só o instante, não a tendência — é a troca consciente: um
 * gráfico que rola a cada segundo é movimento constante na periferia da visão,
 * e movimento é o oposto de ambiente.
 */

const ARC_SWEEP = 240; // graus; a falha fica embaixo, como num velocímetro
const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const ARC_LENGTH = CIRCUMFERENCE * (ARC_SWEEP / 360);

function color(pct: number) {
  if (pct >= 90) return "var(--status-critical)";
  if (pct >= 75) return "var(--status-warning)";
  return "var(--chart-1)";
}

/**
 * Arco fino, sem ponteiro e sem marcação de escala.
 *
 * A trilha de fundo é quase apagada de propósito: num painel OLED ligado o dia
 * inteiro, um anel aceso fixo no mesmo lugar é literalmente o desenho que
 * marca o painel.
 */
export function ArcMeter({
  label,
  pct,
  value,
}: {
  label: string;
  pct: number | null;
  value: string;
}) {
  const clamped = Math.min(100, Math.max(0, pct ?? 0));

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <svg viewBox="0 0 100 92" className="w-full" style={{ maxHeight: "9vmin" }}>
        <g transform={`rotate(135 50 ${RADIUS + 10})`}>
          <circle
            cx="50"
            cy={RADIUS + 10}
            r={RADIUS}
            fill="none"
            stroke="#262626"
            strokeWidth={5}
            strokeDasharray={`${ARC_LENGTH} ${CIRCUMFERENCE}`}
            strokeLinecap="round"
          />
          <circle
            cx="50"
            cy={RADIUS + 10}
            r={RADIUS}
            fill="none"
            stroke={color(clamped)}
            strokeWidth={5}
            strokeDasharray={`${(ARC_LENGTH * clamped) / 100} ${CIRCUMFERENCE}`}
            strokeLinecap="round"
            // A transição suaviza o degrau entre amostras; sem ela o arco
            // saltaria a cada segundo.
            style={{ transition: "stroke-dasharray 600ms ease-out" }}
          />
        </g>
        <text
          x="50"
          y={RADIUS + 16}
          textAnchor="middle"
          fill="currentColor"
          style={{ fontSize: "22px", fontWeight: 600 }}
        >
          {value}
        </text>
      </svg>
      <span
        className="tracking-wide text-neutral-500 uppercase"
        style={{ fontSize: "var(--g-label)" }}
      >
        {label}
      </span>
    </div>
  );
}

/** Barra fina: mesma leitura "quanto de quanto", com muito menos pixel aceso. */
export function BarMeter({
  label,
  pct,
  value,
}: {
  label: string;
  pct: number | null;
  value: string;
}) {
  const clamped = Math.min(100, Math.max(0, pct ?? 0));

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
          style={{ fontSize: "var(--g-title)" }}
        >
          {value}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-800">
        <div
          className="h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${clamped}%`, backgroundColor: color(clamped) }}
        />
      </div>
    </div>
  );
}
