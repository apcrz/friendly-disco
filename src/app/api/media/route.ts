import {
  MEDIA_ACTIONS,
  mediaController,
  type MediaAction,
} from "@/lib/metrics/media-control";

// Fala com um processo filho com estado; nada aqui pode ser pré-renderizado
// nem rodar no edge.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAction(value: unknown): value is MediaAction {
  return (
    typeof value === "string" &&
    (MEDIA_ACTIONS as readonly string[]).includes(value)
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "Corpo inválido." },
      { status: 400 },
    );
  }

  const action = (body as { action?: unknown } | null)?.action;
  if (!isAction(action)) {
    return Response.json(
      { ok: false, error: "Ação desconhecida." },
      { status: 400 },
    );
  }

  // Comando recusado pelo player não é erro de servidor: a resposta é 200 com
  // ok:false, e quem clicou vê o motivo.
  return Response.json(await mediaController.send(action));
}
