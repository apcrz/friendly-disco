import Link from "next/link";
import { ArrowUpRight, Bell, BookOpen, Sparkles } from "lucide-react";

import { SubscribeForm } from "@/components/subscribe-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const STACK = [
  {
    name: "Next.js 16",
    description: "App Router, Server Components e Turbopack no dev.",
  },
  {
    name: "Tailwind CSS 4",
    description: "Engine nova, config via CSS e tokens em @theme.",
  },
  {
    name: "shadcn/ui",
    description: "Preset radix-nova, componentes no seu repo, não no bundle.",
  },
  {
    name: "TanStack Query",
    description: "Cache, revalidação e estado de servidor sem dor.",
  },
  {
    name: "React Hook Form + Zod",
    description: "Validação tipada compartilhada entre client e server.",
  },
  {
    name: "next-themes + Sonner",
    description: "Dark mode sem flash e toasts que não irritam.",
  },
];

export default function Home() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <Bell className="size-5" />
            Notify
          </Link>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              asChild
              aria-label="Documentação"
            >
              <a
                href="https://nextjs.org/docs"
                target="_blank"
                rel="noreferrer noopener"
              >
                <BookOpen className="size-4" />
              </a>
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
        <section className="flex flex-col items-start gap-6">
          <Badge variant="secondary">
            <Sparkles className="size-3" />
            Projeto zerado, stack completa
          </Badge>
          <h1 className="max-w-2xl font-heading text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Notificações do jeito que deveriam ser.
          </h1>
          <p className="max-w-xl text-lg text-pretty text-muted-foreground">
            Comece a construir daqui. O boilerplate já veio com tema,
            formulários validados, cache de dados e uma biblioteca de
            componentes inteira.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild>
              <a href="#comecar">
                Começar
                <ArrowUpRight className="size-4" />
              </a>
            </Button>
            <Button variant="outline" asChild>
              <a
                href="https://ui.shadcn.com/docs/components"
                target="_blank"
                rel="noreferrer noopener"
              >
                Ver componentes
              </a>
            </Button>
          </div>
        </section>

        <section className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STACK.map((item) => (
            <Card key={item.name}>
              <CardHeader>
                <CardTitle>{item.name}</CardTitle>
                <CardDescription>{item.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </section>

        <section id="comecar" className="mt-20 scroll-mt-20">
          <Card className="mx-auto max-w-md">
            <CardHeader>
              <CardTitle>Entrar na lista</CardTitle>
              <CardDescription>
                Exemplo funcional de React Hook Form + Zod + Sonner.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SubscribeForm />
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto w-full max-w-5xl px-6 py-6 text-sm text-muted-foreground">
          Notify — feito com Next.js e shadcn/ui.
        </div>
      </footer>
    </div>
  );
}
