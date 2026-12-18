import { NextResponse, type NextRequest } from "next/server";

/**
 * O painel mostra notificações e controla a mídia do PC, sem login. Escutar só
 * em 127.0.0.1 tira a rede do alcance, mas não o navegador desta máquina:
 * qualquer site aberto nele consegue mirar no localhost.
 *
 * - `Host` precisa ser local. Barra DNS rebinding, em que um domínio alheio
 *   passa a resolver para 127.0.0.1 e o navegador o trata como mesma origem.
 * - `Origin`, quando vem, precisa ser a do próprio painel. Barra o POST e o
 *   EventSource disparados por outro site.
 */
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

export function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  const origin = request.headers.get("origin");

  const allowed =
    LOCAL_HOST.test(host) &&
    (origin === null ||
      origin === `http://${host}` ||
      origin === `https://${host}`);

  return allowed
    ? NextResponse.next()
    : new NextResponse("Forbidden", { status: 403 });
}
