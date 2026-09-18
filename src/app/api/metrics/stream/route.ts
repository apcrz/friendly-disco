import { collector } from "@/lib/metrics/collector";

// O coletor é um processo filho com estado; nada aqui pode ser pré-renderizado
// nem rodar no edge.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const encoder = new TextEncoder();

function sse(event: string, data: unknown) {
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function GET(request: Request) {
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;

      const safeEnqueue = (chunk: Uint8Array) => {
        if (closed) return;
        try {
          controller.enqueue(chunk);
        } catch {
          closed = true; // cliente sumiu no meio do envio
        }
      };

      // O cliente novo recebe o histórico inteiro de uma vez, então o gráfico
      // já aparece preenchido em vez de desenhar do zero.
      safeEnqueue(sse("snapshot", collector.snapshot()));

      const unsubscribe = collector.subscribe((event) => {
        if (event.kind === "sample") safeEnqueue(sse("sample", event.sample));
        else if (event.kind === "notifications")
          safeEnqueue(sse("notifications", event.items));
        else safeEnqueue(sse("static", event.info));
      });

      // Mantém a conexão viva através de proxies que cortam streams ociosos.
      const heartbeat = setInterval(() => {
        safeEnqueue(encoder.encode(": ping\n\n"));
      }, 15_000);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // já fechado
        }
      };

      request.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
