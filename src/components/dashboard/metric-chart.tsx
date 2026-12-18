"use client";

import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { useIsMobile } from "@/hooks/use-mobile";
import type { Sample } from "@/lib/metrics/types";
import { formatClock } from "@/lib/metrics/format";
import { axisScale, type Scale } from "@/lib/metrics/scale";

export type Series = {
  key: string;
  label: string;
  color: string;
  value: (s: Sample) => number | null;
};

export function MetricChart({
  samples,
  series,
  scale,
  fixedMax,
  formatValue,
  height = 180,
}: {
  samples: Sample[];
  series: Series[];
  scale: Scale;
  /** Teto conhecido da escala, como a RAM total. */
  fixedMax?: number;
  /** Formato do tooltip — completo, com unidade. O eixo usa um mais curto. */
  formatValue: (v: number | null) => string;
  height?: number;
}) {
  // Num viewport de celular a curva dividia ~340px com o rótulo do eixo. O
  // encolhimento mora aqui, e não em cada chamada, para os quatro gráficos não
  // saírem de tamanhos diferentes.
  const isMobile = useIsMobile();
  const plotHeight = isMobile ? Math.round(height * 0.78) : height;
  const axisWidth = isMobile ? 40 : 64;

  const data = useMemo(
    () =>
      samples.map((s) => {
        const row: Record<string, number | string | null> = {
          time: formatClock(s.ts),
        };
        for (const sr of series) row[sr.key] = sr.value(s);
        return row;
      }),
    [samples, series],
  );

  const config = useMemo(
    () =>
      Object.fromEntries(
        series.map((s) => [s.key, { label: s.label, color: s.color }]),
      ) satisfies ChartConfig,
    [series],
  );

  const axis = useMemo(() => {
    let max = 0;
    for (const row of data) {
      for (const s of series) {
        const v = row[s.key];
        if (typeof v === "number" && v > max) max = v;
      }
    }
    return axisScale(scale, max, fixedMax);
  }, [data, series, scale, fixedMax]);

  // Um rótulo de tempo a cada ~quarto da janela mantém o eixo X legível a 1Hz.
  const tickInterval = Math.max(1, Math.floor(data.length / 4));

  return (
    <ChartContainer
      config={config}
      className="w-full"
      style={{ height: plotHeight, aspectRatio: "auto" }}
    >
      <AreaChart data={data} margin={{ left: 4, right: 8, top: 8, bottom: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient
              key={s.key}
              id={`fill-${s.key}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              {/* Lavagem de ~16%, nunca um bloco saturado. */}
              <stop offset="0%" stopColor={s.color} stopOpacity={0.16} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0.01} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="" />
        <XAxis
          dataKey="time"
          tickLine={false}
          axisLine={false}
          minTickGap={24}
          interval={tickInterval}
          tickMargin={8}
        />
        <YAxis
          width={axisWidth}
          domain={axis.domain}
          ticks={axis.ticks}
          tickLine={false}
          axisLine={false}
          tickFormatter={axis.formatTick}
          tickMargin={4}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <div className="flex w-full justify-between gap-3">
                  <span className="text-muted-foreground">
                    {config[name as string]?.label ?? name}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatValue(value as number)}
                  </span>
                </div>
              )}
            />
          }
        />
        {series.map((s) => (
          <Area
            key={s.key}
            dataKey={s.key}
            type="monotone"
            stroke={s.color}
            strokeWidth={2}
            fill={`url(#fill-${s.key})`}
            // Animação a 1Hz vira tremedeira; o dado novo entra direto.
            isAnimationActive={false}
            dot={false}
            connectNulls
          />
        ))}
        {series.length > 1 ? (
          <ChartLegend content={<ChartLegendContent />} />
        ) : null}
      </AreaChart>
    </ChartContainer>
  );
}
