import type { Metadata } from "next";

import { Dashboard } from "@/components/dashboard/dashboard";

export const metadata: Metadata = {
  title: "Monitor",
  description: "Métricas do sistema em tempo real.",
};

export default function Home() {
  return <Dashboard />;
}
