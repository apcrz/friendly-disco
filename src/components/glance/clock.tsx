"use client";

import { useEffect, useState } from "react";

function parts(now: Date) {
  return {
    time: now.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    date: now.toLocaleDateString("pt-BR", {
      weekday: "short",
      day: "numeric",
      month: "long",
    }),
  };
}

/**
 * Uma tela na mesa acesa o dia inteiro precisa dizer a hora — é o dado mais
 * olhado de qualquer painel de mesa.
 *
 * O tique é de um segundo para a virada do minuto não atrasar, mas só o
 * "HH:MM" vai para o estado: guardar a mesma string não re-renderiza, então
 * na prática são dois re-renders por hora em vez de 3600.
 */
export function Clock() {
  const [{ time, date }, setNow] = useState(() => ({ time: "", date: "" }));

  useEffect(() => {
    const tick = () => setNow(parts(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="min-w-0">
      <p
        className="leading-none font-semibold tracking-tight tabular-nums"
        style={{ fontSize: "calc(var(--g-hero) * 0.78)" }}
        suppressHydrationWarning
      >
        {time || "--:--"}
      </p>
      <p
        className="mt-1 truncate text-neutral-500 first-letter:uppercase"
        style={{ fontSize: "var(--g-body)" }}
        suppressHydrationWarning
      >
        {date}
      </p>
    </div>
  );
}
