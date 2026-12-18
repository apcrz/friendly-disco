"use client";

import { useEffect, useState } from "react";

const TIME = { hour: "2-digit", minute: "2-digit" } as const;
const DATE = {
  weekday: "long",
  day: "numeric",
  month: "long",
} as const;

/**
 * Hora no cabeçalho, no tom do resto dele.
 *
 * O tique é de um segundo para a virada do minuto não atrasar, mas o estado
 * guarda só as strings prontas: reescrever a mesma string não re-renderiza,
 * então na prática são dois re-renders por hora em vez de 3600. Isso só vale
 * porque são dois estados de texto — um objeto novo a cada tique voltaria a
 * renderizar de segundo em segundo.
 */
export function HeaderClock() {
  const [time, setTime] = useState("");
  const [date, setDate] = useState("");

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString("pt-BR", TIME));
      setDate(now.toLocaleDateString("pt-BR", DATE));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <time
      className="text-sm text-muted-foreground tabular-nums"
      title={date}
      // O servidor renderiza o placeholder; a hora certa é sempre do cliente.
      suppressHydrationWarning
    >
      {time || "--:--"}
    </time>
  );
}
