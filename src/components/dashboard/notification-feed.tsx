"use client";

import { useEffect, useMemo, useState } from "react";
import { BellOff, BellRing, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatRelative } from "@/lib/metrics/format";
import type { NotificationItem } from "@/lib/metrics/types";

const ALL = "__all__";

function Empty({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
      {icon}
      {children}
    </div>
  );
}

export function NotificationFeed({
  items,
  access,
}: {
  items: NotificationItem[];
  access: string | undefined;
}) {
  const [app, setApp] = useState(ALL);

  // O tempo relativo precisa de um relógio próprio: sem isso "agora" congelaria
  // até a próxima notificação chegar.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const apps = useMemo(
    () => [...new Set(items.map((n) => n.app))].sort(),
    [items],
  );

  const visible = useMemo(
    () => (app === ALL ? items : items.filter((n) => n.app === app)),
    [items, app],
  );

  if (access && access !== "Allowed") {
    return (
      <Empty icon={<ShieldAlert className="size-5" />}>
        {access === "Denied"
          ? "Acesso às notificações negado. Libere em Privacidade › Notificações."
          : "Este Windows não expõe o histórico de notificações."}
      </Empty>
    );
  }

  return (
    // Altura toda vinda de fora: quem manda no tamanho é a coluna vizinha,
    // não uma medida fixa escolhida aqui.
    <div className="flex h-full min-h-0 flex-col">
      {apps.length > 1 ? (
        // O filtro fica acima do conteúdo que ele afeta, nunca dentro dos itens.
        <div className="mb-3 flex shrink-0 items-center gap-2">
          <Select value={app} onValueChange={setApp}>
            <SelectTrigger size="sm" className="w-full sm:w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todos os apps</SelectItem>
              {apps.map((a) => (
                <SelectItem key={a} value={a}>
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Badge variant="outline">{visible.length}</Badge>
        </div>
      ) : null}

      {visible.length === 0 ? (
        <Empty icon={<BellOff className="size-5" />}>
          Nenhuma notificação ainda.
        </Empty>
      ) : (
        <ScrollArea className="min-h-0 flex-1 pr-3">
          <ul className="space-y-3">
            {visible.map((n) => (
              <li key={n.id} className="border-b pb-3 last:border-0 last:pb-0">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <BellRing className="size-3 shrink-0" />
                  <span className="truncate">{n.app}</span>
                  <span aria-hidden>·</span>
                  <time dateTime={n.at} className="shrink-0 tabular-nums">
                    {formatRelative(n.at, now)}
                  </time>
                </div>
                {n.title ? <p className="mt-1 font-medium">{n.title}</p> : null}
                {n.body ? (
                  <p className="mt-0.5 line-clamp-3 text-sm whitespace-pre-line text-muted-foreground">
                    {n.body}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </ScrollArea>
      )}
    </div>
  );
}
