"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Desloca o conteúdo alguns pixels de tempos em tempos.
 *
 * Uma tela OLED acesa o dia inteiro retém a imagem de qualquer coisa parada no
 * mesmo lugar, e isso é dano permanente no painel — não é algo que se resolve
 * depois no software. Um passeio lento e curto o bastante para não distrair
 * espalha o desgaste.
 */
export function useBurnInShift(periodMs = 90_000, amplitude = 8) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setStep((s) => (s + 1) % 4), periodMs);
    return () => clearInterval(id);
  }, [periodMs]);

  // Percorre os quatro cantos de um retângulo pequeno.
  const offsets = [
    [0, 0],
    [amplitude, amplitude],
    [0, amplitude * 2],
    [-amplitude, amplitude],
  ] as const;
  const [x, y] = offsets[step];

  return { transform: `translate(${x}px, ${y}px)` };
}

export type WakeLockState = "active" | "pending" | "unsupported" | "insecure";

const noSubscribe = () => () => {};

/**
 * Capacidade estática do navegador, lida na renderização.
 *
 * `useSyncExternalStore` em vez de um efeito porque isto nunca muda durante a
 * vida da página — e porque o servidor legitimamente não sabe a resposta, que
 * é exatamente para o que serve o terceiro argumento.
 */
function useWakeLockSupport(): "ok" | "insecure" | "unsupported" {
  return useSyncExternalStore(
    noSubscribe,
    () => {
      if ("wakeLock" in navigator) return "ok";
      // Sem contexto seguro a API nem é exposta; distinguir os dois casos
      // permite dar uma instrução útil em vez de "não funciona".
      return window.isSecureContext ? "unsupported" : "insecure";
    },
    () => "unsupported",
  );
}

/**
 * Segura a tela acesa enquanto o painel está visível.
 *
 * A Wake Lock API só existe em contexto seguro, e servir na rede local por
 * `http://192.168.x.x` não é um. Nesse caso devolvemos "insecure" para a UI
 * poder dizer ao usuário que o tempo de tela precisa ser ajustado no próprio
 * aparelho, em vez de simplesmente não funcionar em silêncio.
 */
export function useWakeLock(): WakeLockState {
  const support = useWakeLockSupport();
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (support !== "ok") return;

    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        sentinel = await navigator.wakeLock.request("screen");
        if (cancelled) {
          void sentinel.release();
          return;
        }
        setHeld(true);
        // O sistema solta o lock sozinho ao trocar de aba ou apagar a tela;
        // o listener de visibilidade abaixo readquire.
        sentinel.addEventListener("release", () => {
          sentinel = null;
          setHeld(false);
        });
      } catch {
        setHeld(false);
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible" && !sentinel) void acquire();
    };

    void acquire();
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release();
    };
  }, [support]);

  if (support === "insecure") return "insecure";
  if (support === "unsupported") return "unsupported";
  return held ? "active" : "pending";
}
