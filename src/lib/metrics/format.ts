const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

/** Bytes por segundo em escala legível — eixos e rótulos usam a mesma função. */
export function formatBps(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${formatBytes(value)}/s`;
}

export function formatBytes(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  let n = Math.abs(value);
  let unit = 0;
  while (n >= 1024 && unit < BYTE_UNITS.length - 1) {
    n /= 1024;
    unit += 1;
  }
  const decimals = n < 10 && unit > 0 ? 1 : 0;
  return `${n.toFixed(decimals)} ${BYTE_UNITS[unit]}`;
}

export function formatPct(
  value: number | null | undefined,
  decimals = 0,
): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(decimals)}%`;
}

export function formatMB(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value >= 1024
    ? `${(value / 1024).toFixed(1)} GB`
    : `${Math.round(value)} MB`;
}

export function formatCount(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return Math.round(value).toLocaleString("pt-BR");
}

export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/**
 * Média das últimas `window` amostras.
 *
 * Um medidor alimentado com o dado cru de 1Hz treme: a CPU pula de 8% para 40%
 * e volta de um segundo para o outro. Isso trocaria o movimento suave do
 * gráfico por espasmo, perdendo justamente a calma que motiva usar medidor.
 */
export function smoothed(
  values: (number | null)[],
  window = 5,
): number | null {
  const tail = values.slice(-window).filter((v): v is number => v != null);
  if (tail.length === 0) return null;
  return tail.reduce((a, b) => a + b, 0) / tail.length;
}

/** "agora", "5min", "2h", "3d" — compacto o bastante para caber numa lista. */
export function formatRelative(iso: string, now = Date.now()): string {
  const seconds = Math.floor((now - new Date(iso).getTime()) / 1000);
  if (!Number.isFinite(seconds)) return "—";
  if (seconds < 60) return "agora";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export function formatUptime(bootTime: string, now = Date.now()): string {
  const ms = now - new Date(bootTime).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "—";
  const totalMinutes = Math.floor(ms / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}min`;
  return `${minutes}min`;
}

/**
 * Faixa de severidade compartilhada por medidores e destaques.
 * Os limites são de uso geral: 75% incomoda, 90% dói.
 */
export type Severity = "normal" | "warning" | "critical";

export function severityFor(pct: number | null | undefined): Severity {
  if (pct == null || !Number.isFinite(pct)) return "normal";
  if (pct >= 90) return "critical";
  if (pct >= 75) return "warning";
  return "normal";
}
