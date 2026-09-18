/** Formato emitido por `scripts/collector.ps1`, uma linha NDJSON por tick. */

export type NotificationItem = {
  id: number;
  app: string;
  appId: string;
  title: string | null;
  body: string | null;
  at: string;
};

/** Emitida em linha própria, só quando o conjunto do Centro de Ações muda. */
export type NotificationsLine = {
  type: "notifications";
  ts: string;
  items: NotificationItem[];
};

export type StaticInfo = {
  type: "static";
  hostname: string;
  os: string;
  osVersion: string;
  cpuModel: string;
  cpuCores: number;
  cpuThreads: number;
  cpuMaxMhz: number;
  gpuModel: string | null;
  totalMemMB: number;
  bootTime: string;
  interval: number;
  /** "Allowed" | "Denied" | "Unspecified" | "Unavailable" */
  notifAccess: string;
};

export type ProcessRow = {
  pid: number;
  name: string;
  cpu: number;
  memMB: number;
};

export type Volume = {
  mount: string;
  label: string | null;
  totalGB: number;
  freeGB: number;
  usedPct: number;
};

export type Battery = {
  percent: number;
  charging: boolean;
  status: number;
};

export type NetIface = {
  name: string;
  rx: number | null;
  tx: number | null;
};

export type NowPlaying = {
  app: string | null;
  title: string;
  artist: string;
  album: string;
  status: "Playing" | "Paused" | "Stopped" | string;
  positionSec: number;
  durationSec: number;
  /** Instante da última atualização, para o cliente interpolar o progresso. */
  updatedAt: string;
};

export type Sample = {
  type: "sample";
  ts: string;
  cpu: {
    total: number | null;
    freq: number | null;
    cores: (number | null)[];
    queue: number | null;
  };
  mem: {
    totalMB: number;
    usedMB: number | null;
    availMB: number | null;
    commitPct: number | null;
    cacheMB: number | null;
  };
  disk: {
    readBps: number | null;
    writeBps: number | null;
    busyPct: number | null;
    queue: number | null;
  };
  net: NetIface[];
  sys: {
    processes: number | null;
    threads: number | null;
    ctxSw: number | null;
  };
  volumes: Volume[];
  battery: Battery | null;
  topProcs:
    { byCpu: ProcessRow[]; byMem: ProcessRow[] } | Record<string, never>;
  media: NowPlaying | null;
};

export type CollectorLine = StaticInfo | Sample | NotificationsLine;

/** Carga inicial mandada a cada cliente novo, para o gráfico já nascer preenchido. */
export type Snapshot = {
  static: StaticInfo | null;
  history: Sample[];
  notifications: NotificationItem[];
  error: string | null;
};

/** O que o servidor empurra depois do snapshot. */
export type StreamEvent =
  | { kind: "sample"; sample: Sample }
  | { kind: "notifications"; items: NotificationItem[] }
  /**
   * O coletor leva ~1s para subir, então quem conecta durante esse intervalo
   * recebe um snapshot sem os dados estáticos. Sem este evento, esse cliente
   * ficaria para sempre sem nome de máquina e modelo de CPU.
   */
  | { kind: "static"; info: StaticInfo };

export function hasTopProcs(
  t: Sample["topProcs"],
): t is { byCpu: ProcessRow[]; byMem: ProcessRow[] } {
  return "byCpu" in t && Array.isArray(t.byCpu);
}
