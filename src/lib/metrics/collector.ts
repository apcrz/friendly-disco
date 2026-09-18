import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import path from "node:path";
import readline from "node:readline";

import type { CollectorLine, Sample, Snapshot, StaticInfo } from "./types";

const HISTORY_SIZE = 120; // ~2 minutos a 1Hz
const IDLE_SHUTDOWN_MS = 30_000; // desliga o coletor 30s depois do último cliente sair

type Listener = (sample: Sample) => void;

/**
 * Processo coletor de longa duração, um por servidor.
 *
 * O PowerShell é caro para iniciar (~1s) mas praticamente de graça para manter
 * rodando, então um único processo serve todos os clientes e as amostras são
 * distribuídas em fan-out. Ele para sozinho quando ninguém está olhando.
 */
class MetricsCollector {
  private child: ChildProcessWithoutNullStreams | null = null;
  private listeners = new Set<Listener>();
  private history: Sample[] = [];
  private staticInfo: StaticInfo | null = null;
  private error: string | null = null;
  private idleTimer: NodeJS.Timeout | null = null;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    this.start();

    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.scheduleShutdown();
    };
  }

  snapshot(): Snapshot {
    return {
      static: this.staticInfo,
      history: this.history,
      error: this.error,
    };
  }

  private scheduleShutdown() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (this.listeners.size === 0) this.stop();
    }, IDLE_SHUTDOWN_MS);
  }

  private start() {
    if (this.child) return;

    const script = path.join(process.cwd(), "scripts", "collector.ps1");
    const child = spawn(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        script,
        "-IntervalMs",
        "1000",
        "-ParentPid",
        String(process.pid),
      ],
      { windowsHide: true },
    );

    this.child = child;
    this.error = null;

    // O coletor emite uma linha JSON por tick; ler por linha evita montar
    // buffers parciais na mão.
    const rl = readline.createInterface({ input: child.stdout });
    rl.on("line", (line) => this.handleLine(line));

    let stderr = "";
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
      if (stderr.length > 4000) stderr = stderr.slice(-4000);
    });

    child.on("error", (err) => {
      this.error = `Falha ao iniciar o coletor: ${err.message}`;
      this.child = null;
    });

    child.on("exit", (code, signal) => {
      rl.close();
      // Saída limpa por ociosidade não é erro; qualquer outra coisa é.
      if (this.child === child) {
        this.child = null;
        if (code !== 0 && signal === null) {
          this.error = stderr.trim() || `Coletor encerrou com código ${code}.`;
        }
      }
    });
  }

  private handleLine(line: string) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) return;

    let parsed: CollectorLine;
    try {
      parsed = JSON.parse(trimmed) as CollectorLine;
    } catch {
      return; // linha truncada ou ruído; o próximo tick vem em 1s
    }

    if (parsed.type === "static") {
      this.staticInfo = parsed;
      return;
    }

    this.history.push(parsed);
    if (this.history.length > HISTORY_SIZE) {
      this.history.splice(0, this.history.length - HISTORY_SIZE);
    }
    for (const listener of this.listeners) {
      try {
        listener(parsed);
      } catch {
        // Um cliente com problema não pode derrubar os outros.
      }
    }
  }

  stop() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    this.child?.kill();
    this.child = null;
  }
}

// O HMR do Next recria os módulos a cada edição. Guardar a instância no
// globalThis impede que cada reload deixe um PowerShell órfão para trás.
const globalForCollector = globalThis as typeof globalThis & {
  __metricsCollector?: MetricsCollector;
};

export const collector =
  globalForCollector.__metricsCollector ?? new MetricsCollector();

if (process.env.NODE_ENV !== "production") {
  globalForCollector.__metricsCollector = collector;
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => collector.stop());
}
process.once("exit", () => collector.stop());
