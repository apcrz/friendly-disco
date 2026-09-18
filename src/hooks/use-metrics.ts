"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type {
  NotificationItem,
  Sample,
  Snapshot,
  StaticInfo,
} from "@/lib/metrics/types";

const HISTORY_SIZE = 120;
/** Sem amostra por este tempo, a tela está mostrando passado. */
const STALE_AFTER_MS = 6000;

export type ConnectionState = "connecting" | "live" | "reconnecting";

export type MetricsState = {
  status: ConnectionState;
  static: StaticInfo | null;
  history: Sample[];
  latest: Sample | null;
  notifications: NotificationItem[];
  /** Conexão viva mas sem dado novo — número velho posando de atual. */
  stale: boolean;
  error: string | null;
};

/**
 * Assina o stream SSE de métricas.
 *
 * O EventSource reconecta sozinho, então não há retry próprio competindo com o
 * do navegador. O que ele não cobre é celular: depois que a tela apaga e o
 * Wi-Fi dorme, a conexão pode ficar de pé mas morta — parece conectada e nunca
 * entrega nada. Daí a reconexão forçada ao voltar para a aba e o sinalizador
 * de dado parado.
 */
export function useMetrics(): MetricsState {
  const [status, setStatus] = useState<ConnectionState>("connecting");
  const [staticInfo, setStaticInfo] = useState<StaticInfo | null>(null);
  const [history, setHistory] = useState<Sample[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [generation, setGeneration] = useState(0);

  const everConnected = useRef(false);
  // Semeado no efeito, não aqui: `Date.now()` durante a renderização é impuro
  // e daria um valor diferente a cada re-render.
  const lastSampleAt = useRef<number>(0);

  const reconnect = useCallback(() => setGeneration((g) => g + 1), []);

  useEffect(() => {
    // Conta o silêncio a partir da conexão, não do carregamento do módulo.
    lastSampleAt.current = Date.now();
    const source = new EventSource("/api/metrics/stream");

    const markFresh = () => {
      lastSampleAt.current = Date.now();
      setStale(false);
    };

    source.addEventListener("snapshot", (event) => {
      const snapshot = JSON.parse((event as MessageEvent).data) as Snapshot;
      setStaticInfo(snapshot.static);
      setHistory(snapshot.history);
      setNotifications(snapshot.notifications);
      setError(snapshot.error);
      setStatus("live");
      everConnected.current = true;
      markFresh();
    });

    source.addEventListener("static", (event) => {
      setStaticInfo(JSON.parse((event as MessageEvent).data) as StaticInfo);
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
      markFresh();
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
  }, [generation]);

  // Vigia o silêncio: uma conexão "aberta" que parou de entregar é pior que
  // uma caída, porque a tela continua mostrando o último número como se fosse
  // agora.
  useEffect(() => {
    const id = setInterval(() => {
      const quietFor = Date.now() - lastSampleAt.current;
      if (quietFor > STALE_AFTER_MS) {
        setStale(true);
        // Uma janela bem maior que o intervalo evita reconectar por um soluço
        // de rede; aqui já é fatalmente uma conexão zumbi.
        if (quietFor > STALE_AFTER_MS * 4) reconnect();
      }
    }, 2000);
    return () => clearInterval(id);
  }, [reconnect]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      // Voltar do sono é o caso clássico do socket zumbi: reconecta sem
      // esperar o vigia perceber.
      if (Date.now() - lastSampleAt.current > STALE_AFTER_MS) reconnect();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", reconnect);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", reconnect);
    };
  }, [reconnect]);

  return {
    status,
    static: staticInfo,
    history,
    latest: history.at(-1) ?? null,
    notifications,
    stale,
    error,
  };
}
