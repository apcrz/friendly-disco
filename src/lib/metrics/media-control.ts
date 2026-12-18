import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import path from "node:path";
import readline from "node:readline";

export const MEDIA_ACTIONS = [
  "toggle",
  "play",
  "pause",
  "next",
  "previous",
] as const;

export type MediaAction = (typeof MEDIA_ACTIONS)[number];

export type MediaResult = { ok: boolean; error: string | null };

/** Um PowerShell parado só para esperar clique não precisa viver o dia todo. */
const IDLE_SHUTDOWN_MS = 5 * 60_000;

/** Se o Windows não respondeu nisso, respondeu não. */
const REPLY_TIMEOUT_MS = 5_000;

type Pending = {
  resolve: (result: MediaResult) => void;
  timer: NodeJS.Timeout;
};

/**
 * Canal de comandos para o SMTC, separado do coletor.
 *
 * O coletor é um laço de tempo: parar para ler stdin atrasaria as amostras. E
 * um PowerShell por clique custaria ~1s de partida em cada botão, o que faria
 * o play parecer quebrado. Então este processo sobe uma vez, fica bloqueado
 * lendo comandos e responde na hora.
 */
class MediaController {
  private child: ChildProcessWithoutNullStreams | null = null;
  private pending = new Map<number, Pending>();
  private nextId = 1;
  private idleTimer: NodeJS.Timeout | null = null;

  send(action: MediaAction): Promise<MediaResult> {
    const child = this.start();
    if (!child) {
      return Promise.resolve({
        ok: false,
        error: "Não foi possível iniciar o controle de mídia.",
      });
    }

    const id = this.nextId++;
    this.scheduleShutdown();

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        resolve({ ok: false, error: "O Windows não respondeu a tempo." });
      }, REPLY_TIMEOUT_MS);

      this.pending.set(id, { resolve, timer });
      child.stdin.write(`${JSON.stringify({ id, action })}\n`);
    });
  }

  private start(): ChildProcessWithoutNullStreams | null {
    if (this.child) return this.child;

    const script = path.join(process.cwd(), "scripts", "media-control.ps1");
    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-ExecutionPolicy",
          "Bypass",
          "-File",
          script,
        ],
        { windowsHide: true },
      );
    } catch {
      return null;
    }

    this.child = child;

    const rl = readline.createInterface({ input: child.stdout });
    rl.on("line", (line) => this.handleLine(line));

    child.on("error", () => {
      if (this.child === child) this.child = null;
      this.failAll("O controle de mídia caiu.");
    });

    child.on("exit", () => {
      rl.close();
      if (this.child === child) this.child = null;
      // Quem ficou esperando resposta não vai receber nenhuma.
      this.failAll("O controle de mídia encerrou antes de responder.");
    });

    return child;
  }

  private handleLine(line: string) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) return;

    let parsed: { id?: number; ok?: boolean; error?: string | null };
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return;
    }

    if (typeof parsed.id !== "number") return;
    const pending = this.pending.get(parsed.id);
    if (!pending) return; // já respondido por timeout

    this.pending.delete(parsed.id);
    clearTimeout(pending.timer);
    pending.resolve({
      ok: parsed.ok === true,
      error: parsed.error ?? null,
    });
  }

  private failAll(error: string) {
    for (const [, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.resolve({ ok: false, error });
    }
    this.pending.clear();
  }

  private scheduleShutdown() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (this.pending.size === 0) this.stop();
    }, IDLE_SHUTDOWN_MS);
  }

  stop() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    // Fechar o stdin é a saída limpa: o script sai do laço no fim do cano.
    this.child?.stdin.end();
    this.child?.kill();
    this.child = null;
  }
}

// Mesmo motivo do coletor: sem isto cada reload do HMR deixaria um PowerShell
// órfão para trás.
const globalForController = globalThis as typeof globalThis & {
  __mediaController?: MediaController;
};

export const mediaController =
  globalForController.__mediaController ?? new MediaController();

if (process.env.NODE_ENV !== "production") {
  globalForController.__mediaController = mediaController;
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => mediaController.stop());
}
process.once("exit", () => mediaController.stop());
