"use client";

import { useCallback, useSyncExternalStore } from "react";
import { Maximize, Minimize } from "lucide-react";

// O Safari antigo (e o do iPad) só tem a versão com prefixo. O do iPhone não
// tem nenhuma das duas para elemento comum — lá o botão simplesmente não
// aparece, em vez de aparecer e não fazer nada.
type PrefixedElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type PrefixedDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};

function isFullscreen(): boolean {
  const doc = document as PrefixedDocument;
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

/**
 * O usuário também sai pelo Esc ou pelo gesto de voltar, sem passar pelo
 * botão; sem escutar o evento, o ícone ficaria mentindo.
 */
function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  document.addEventListener("webkitfullscreenchange", onChange);
  return () => {
    document.removeEventListener("fullscreenchange", onChange);
    document.removeEventListener("webkitfullscreenchange", onChange);
  };
}

function supportsFullscreen(): boolean {
  const doc = document as PrefixedDocument;
  return Boolean(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled);
}

/** O servidor não tem tela: no primeiro render nada disso existe. */
const never = () => false;

/**
 * Entrar em tela cheia exige gesto do usuário — nenhum navegador deixa a
 * página fazer isso sozinha ao carregar. Daí o botão: um toque, e a barra de
 * endereço some.
 */
export function FullscreenButton() {
  const active = useSyncExternalStore(subscribe, isFullscreen, never);
  const supported = useSyncExternalStore(subscribe, supportsFullscreen, never);

  const toggle = useCallback(async () => {
    const doc = document as PrefixedDocument;
    const root = document.documentElement as PrefixedElement;
    try {
      if (isFullscreen()) {
        await (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
      } else {
        await (root.requestFullscreen?.() ?? root.webkitRequestFullscreen?.());
      }
    } catch {
      // Recusa do navegador (gesto não reconhecido, permissão negada) não tem
      // o que reportar numa tela sem chrome: o ícone continua como está.
    }
  }, []);

  if (!supported) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      className="shrink-0 rounded-md p-1.5 text-neutral-500 transition-colors hover:text-neutral-200"
      title={active ? "Sair da tela cheia" : "Tela cheia"}
      aria-label={active ? "Sair da tela cheia" : "Tela cheia"}
    >
      {active ? (
        <Minimize className="size-5" />
      ) : (
        <Maximize className="size-5" />
      )}
    </button>
  );
}
