import { formatBytes, formatPct } from "./format";

export type Scale = "percent" | "bytes";

export type AxisScale = {
  domain: [number, number];
  ticks: number[];
  formatTick: (v: number) => string;
};

const TICK_COUNT = 4;

/**
 * Arredonda para cima até um número "redondo" na mantissa.
 * Passos mais finos que o clássico 1/2/5 porque 57 → 100 desperdiçaria
 * metade da altura do gráfico; 57 → 60 não.
 */
function niceCeil(v: number): number {
  if (v <= 0) return 1;
  const mag = Math.pow(10, Math.floor(Math.log10(v)));
  const norm = v / mag;
  const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const nice = steps.find((s) => norm <= s + 1e-9) ?? 10;
  return nice * mag;
}

/**
 * Escala de bytes em base 1024: escolhe a unidade pelo pico, arredonda dentro
 * dela e divide em degraus inteiros. Assim o topo cai em 60 MB, não 57.34 MB.
 */
function bytesScale(max: number): AxisScale {
  const floor = 64 * 1024; // piso de 64 KB evita eixo tremendo quando tudo é zero
  const peak = Math.max(max, floor);

  let unit = 1;
  while (peak / unit >= 1024 && unit < 1024 ** 4) unit *= 1024;

  const top = niceCeil(peak / unit) * unit;
  const step = top / TICK_COUNT;
  const ticks = Array.from({ length: TICK_COUNT + 1 }, (_, i) => i * step);

  return { domain: [0, top], ticks, formatTick: (v) => formatBytes(v) };
}

const PERCENT_SCALE: AxisScale = {
  domain: [0, 100],
  ticks: [0, 25, 50, 75, 100],
  formatTick: (v) => formatPct(v),
};

export function axisScale(
  scale: Scale,
  dataMax: number,
  fixedMax?: number,
): AxisScale {
  if (scale === "percent") return PERCENT_SCALE;
  if (fixedMax != null && fixedMax > 0) {
    // Teto conhecido (RAM total): degraus inteiros até ele, sem arredondar o
    // topo para cima — 16 GB de RAM não viram um eixo de 20 GB.
    const step = fixedMax / TICK_COUNT;
    return {
      domain: [0, fixedMax],
      ticks: Array.from({ length: TICK_COUNT + 1 }, (_, i) => i * step),
      formatTick: (v) => formatBytes(v),
    };
  }
  return bytesScale(dataMax);
}
