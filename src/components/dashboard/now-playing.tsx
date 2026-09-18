"use client";

import { Music, Pause, Play } from "lucide-react";

import { formatTrackTime, useTrackPosition } from "@/hooks/use-track-position";
import type { NowPlaying as NowPlayingData } from "@/lib/metrics/types";

export function NowPlaying({ media }: { media: NowPlayingData | null }) {
  const position = useTrackPosition(media);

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
            <span>{formatTrackTime(position)}</span>
            <span>
              {media.app ?? "—"}
              {!playing ? " · pausado" : ""}
            </span>
            <span>{formatTrackTime(media.durationSec)}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
