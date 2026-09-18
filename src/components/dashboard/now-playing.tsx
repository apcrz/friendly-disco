"use client";

import { useEffect, useState } from "react";
import { Music, Pause, Play } from "lucide-react";

import type { NowPlaying as NowPlayingData } from "@/lib/metrics/types";

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * O SMTC só reporta a posição quando ela muda — pular, pausar, trocar de faixa.
 * Entre esses eventos o relógio é interpolado localmente, senão a barra andaria
 * aos trancos de um segundo.
 */
function useInterpolatedPosition(media: NowPlayingData | null): number {
  const [now, setNow] = useState(() => Date.now());

  const playing = media?.status === "Playing";

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [playing]);

  if (!media) return 0;
  if (!playing) return media.positionSec;

  const drift = (now - new Date(media.updatedAt).getTime()) / 1000;
  return Math.min(media.durationSec, media.positionSec + Math.max(0, drift));
}

export function NowPlaying({ media }: { media: NowPlayingData | null }) {
  const position = useInterpolatedPosition(media);

  if (!media) {
    return (
      <div className="flex items-center gap-3 py-2 text-sm text-muted-foreground">
        <Music className="size-4 shrink-0" />
        Nada tocando
      </div>
    );
  }

  const pct =
    media.durationSec > 0
      ? Math.min(100, (position / media.durationSec) * 100)
      : 0;
  const playing = media.status === "Playing";

  return (
    <div>
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
          {playing ? (
            <Play className="size-4 fill-current" />
          ) : (
            <Pause className="size-4 fill-current" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium" title={media.title}>
            {media.title}
          </p>
          <p
            className="truncate text-sm text-muted-foreground"
            title={`${media.artist} — ${media.album}`}
          >
            {media.artist}
            {media.album ? ` · ${media.album}` : ""}
          </p>
        </div>
      </div>

      {media.durationSec > 0 ? (
        <div className="mt-3">
          <div
            className="h-1 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={Math.round(pct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso da faixa"
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${pct}%`,
                backgroundColor: "var(--chart-1)",
              }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>{formatTime(position)}</span>
            <span>
              {media.app ?? "—"}
              {!playing ? " · pausado" : ""}
            </span>
            <span>{formatTime(media.durationSec)}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
