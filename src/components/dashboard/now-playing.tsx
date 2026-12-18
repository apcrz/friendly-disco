"use client";

import { useState } from "react";
import { Music, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { formatTrackTime, useTrackPosition } from "@/hooks/use-track-position";
import type { MediaAction } from "@/lib/metrics/media-control";
import type { NowPlaying as NowPlayingData } from "@/lib/metrics/types";

export function NowPlaying({ media }: { media: NowPlayingData | null }) {
  const position = useTrackPosition(media);
  const [busy, setBusy] = useState(false);

  async function send(action: MediaAction) {
    setBusy(true);
    try {
      const response = await fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = (await response.json()) as {
        ok: boolean;
        error: string | null;
      };
      // O estado real chega pelo stream em até 1s; aqui só reportamos recusa.
      if (!result.ok) toast.error(result.error ?? "O comando não foi aceito.");
    } catch {
      toast.error("Não foi possível falar com o servidor.");
    } finally {
      setBusy(false);
    }
  }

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
      <div className="flex flex-wrap items-start gap-3">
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

        {/* O comando vai para o player em foco do Windows, o mesmo que o popup
            de mídia controla — não há conexão com o Spotify aqui. */}
        <div className="flex w-full shrink-0 items-center justify-end gap-0.5 sm:w-auto">
          <Button
            variant="ghost"
            size="icon"
            disabled={busy}
            onClick={() => send("previous")}
            title="Faixa anterior"
            aria-label="Faixa anterior"
          >
            <SkipBack className="size-4 fill-current" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={busy}
            onClick={() => send("toggle")}
            title={playing ? "Pausar" : "Tocar"}
            aria-label={playing ? "Pausar" : "Tocar"}
          >
            {playing ? (
              <Pause className="size-4 fill-current" />
            ) : (
              <Play className="size-4 fill-current" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={busy}
            onClick={() => send("next")}
            title="Próxima faixa"
            aria-label="Próxima faixa"
          >
            <SkipForward className="size-4 fill-current" />
          </Button>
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
