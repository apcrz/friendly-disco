"use client";

import { useEffect, useRef, useState } from "react";

import type { NotificationItem } from "@/lib/metrics/types";

const TAKEOVER_MS = 30_000;

/**
 * Devolve a notificação que acabou de chegar, ou null.
 *
 * A carga inicial traz o histórico inteiro; nada dali é "novo" — só o que
 * aparece depois que a tela já está de pé. Sem essa distinção, abrir o painel
 * dispararia um destaque para uma notificação de dois dias atrás.
 */
export function useLatestArrival(
  notifications: NotificationItem[],
): NotificationItem | null {
  const [arrival, setArrival] = useState<NotificationItem | null>(null);
  const seen = useRef<Set<number> | null>(null);

  useEffect(() => {
    if (notifications.length === 0) return;

    // Primeira lista recebida: marca tudo como visto, sem destacar nada.
    if (seen.current === null) {
      seen.current = new Set(notifications.map((n) => n.id));
      return;
    }

    const fresh = notifications.filter((n) => !seen.current!.has(n.id));
    if (fresh.length === 0) return;

    for (const n of fresh) seen.current.add(n.id);

    // Se várias chegarem juntas, a mais recente é a que ganha a tela.
    const newest = fresh.reduce((a, b) =>
      Date.parse(b.at) > Date.parse(a.at) ? b : a,
    );
    setArrival(newest);
  }, [notifications]);

  useEffect(() => {
    if (!arrival) return;
    const id = setTimeout(() => setArrival(null), TAKEOVER_MS);
    return () => clearTimeout(id);
  }, [arrival]);

  return arrival;
}
