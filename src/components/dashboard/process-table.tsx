"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPct } from "@/lib/metrics/format";
import type { ProcessRow } from "@/lib/metrics/types";

function formatMem(memMB: number): string {
  return `${memMB.toLocaleString("pt-BR")} MB`;
}

/** Destaca a métrica pela qual a aba está ordenando. */
function Metric({ strong, children }: { strong: boolean; children: string }) {
  return strong ? (
    <span className="font-medium text-foreground">{children}</span>
  ) : (
    <>{children}</>
  );
}

function Rows({
  rows,
  highlight,
}: {
  rows: ProcessRow[];
  highlight: "cpu" | "mem";
}) {
  if (rows.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Coletando amostras…
      </p>
    );
  }

  return (
    <>
      {/* No celular a tabela era o pior arranjo possível: PID, CPU e memória
          levavam 288px de largura fixa e sobravam ~50px para o nome, que é a
          única coluna que alguém lê primeiro. Aqui o nome ganha a linha
          inteira e os números viram uma linha de apoio. */}
      <ul className="divide-y sm:hidden">
        {rows.map((p) => (
          <li key={p.pid} className="py-2.5">
            <p className="truncate font-medium">{p.name}</p>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              <Metric strong={highlight === "cpu"}>
                {`${formatPct(p.cpu, 1)} CPU`}
              </Metric>
              {" · "}
              <Metric strong={highlight === "mem"}>{formatMem(p.memMB)}</Metric>
              {` · PID ${p.pid}`}
            </p>
          </li>
        ))}
      </ul>

      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Processo</TableHead>
              <TableHead className="w-20 text-right">PID</TableHead>
              <TableHead className="w-24 text-right">CPU</TableHead>
              <TableHead className="w-28 text-right">Memória</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={p.pid}>
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums">
                  {p.pid}
                </TableCell>
                <TableCell
                  className={
                    highlight === "cpu"
                      ? "text-right font-medium tabular-nums"
                      : "text-right text-muted-foreground tabular-nums"
                  }
                >
                  {formatPct(p.cpu, 1)}
                </TableCell>
                <TableCell
                  className={
                    highlight === "mem"
                      ? "text-right font-medium tabular-nums"
                      : "text-right text-muted-foreground tabular-nums"
                  }
                >
                  {formatMem(p.memMB)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

export function ProcessTable({
  byCpu,
  byMem,
}: {
  byCpu: ProcessRow[];
  byMem: ProcessRow[];
}) {
  return (
    <Tabs defaultValue="cpu">
      <TabsList>
        <TabsTrigger value="cpu">Por CPU</TabsTrigger>
        <TabsTrigger value="mem">Por memória</TabsTrigger>
      </TabsList>
      <TabsContent value="cpu">
        <Rows rows={byCpu} highlight="cpu" />
      </TabsContent>
      <TabsContent value="mem">
        <Rows rows={byMem} highlight="mem" />
      </TabsContent>
    </Tabs>
  );
}
