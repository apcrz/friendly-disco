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
              {p.memMB.toLocaleString("pt-BR")} MB
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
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
