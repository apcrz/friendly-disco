"use client";

import { useEffect, useRef, useState } from "react";

import type {
  NotificationItem,
  Sample,
  Snapshot,
  StaticInfo,
} from "@/lib/metrics/types";

const HISTORY_SIZE = 120;

export type ConnectionState = "connecting" | "live" | "reconnecting";

export type MetricsState = {
  status: ConnectionState;
  static: StaticInfo | null;
  history: Sample[];
  latest: Sample | null;
  notifications: NotificationItem[];
  error: string | null;
};

/**
 * Assina o stream SSE de métricas.
 *
 * O EventSource já reconecta sozinho, então aqui só espelhamos esse estado na
 * UI — sem lógica de retry própria competindo com a do navegador.
 */
export function useMetrics(): MetricsState {
  const [status, setStatus] = useState<ConnectionState>("connecting");
  const [staticInfo, setStaticInfo] = useState<StaticInfo | null>(null);
  const [history, setHistory] = useState<Sample[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const everConnected = useRef(false);

  useEffect(() => {
    const source = new EventSource("/api/metrics/stream");

    source.addEventListener("snapshot", (event) => {
      const snapshot = JSON.parse((event as MessageEvent).data) as Snapshot;
      setStaticInfo(snapshot.static);
      setHistory(snapshot.history);
      setNotifications(snapshot.notifications);
      setError(snapshot.error);
      setStatus("live");
      everConnected.current = true;
    });

    source.addEventListener("notifications", (event) => {
      // O servidor manda a lista acumulada inteira, então substituir é correto
      // e se auto-corrige se algum evento se perder.
      setNotifications(
        JSON.parse((event as MessageEvent).data) as NotificationItem[],
      );
    });

    source.addEventListener("sample", (event) => {
      const sample = JSON.parse((event as MessageEvent).data) as Sample;
      setStatus("live");
      setError(null);
      setHistory((prev) => {
        const next = [...prev, sample];
        return next.length > HISTORY_SIZE
          ? next.slice(next.length - HISTORY_SIZE)
          : next;
      });
    });

    source.onerror = () => {
      setStatus(everConnected.current ? "reconnecting" : "connecting");
    };

    return () => source.close();
  }, []);

  return {
    status,
    static: staticInfo,
    history,
    latest: history.at(-1) ?? null,
    notifications,
    error,
  };
}
