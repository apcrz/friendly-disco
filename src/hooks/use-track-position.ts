"use client";

import { useEffect, useState } from "react";

import type { NowPlaying } from "@/lib/metrics/types";

/**
 * Posição da faixa interpolada localmente.
 *
 * O SMTC só reporta a posição quando ela muda — pular, pausar, trocar de
 * faixa. Entre esses eventos o relógio corre aqui, senão a barra andaria aos
 * trancos de um segundo.
 */
export function useTrackPosition(media: NowPlaying | null): number {
  const [now, setNow] = useState(0);
  const playing = media?.status === "Playing";

  useEffect(() => {
    if (!playing) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [playing]);

  if (!media) return 0;
  if (!playing || now === 0) return media.positionSec;

  const drift = (now - new Date(media.updatedAt).getTime()) / 1000;
  return Math.min(media.durationSec, media.positionSec + Math.max(0, drift));
}

export function formatTrackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
