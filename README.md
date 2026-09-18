# Notify

App Next.js com a stack já montada e validada.

## Stack

| Camada       | Escolha                                            |
| ------------ | -------------------------------------------------- |
| Framework    | Next.js 16 (App Router, Turbopack, RSC)            |
| Linguagem    | TypeScript 5                                       |
| Estilo       | Tailwind CSS 4 (tokens em `@theme`, sem config JS) |
| Componentes  | shadcn/ui — preset `radix-nova`, ícones Lucide     |
| Tema         | next-themes (claro / escuro / sistema)             |
| Formulários  | React Hook Form + Zod + `@hookform/resolvers`      |
| Dados        | TanStack Query 5                                   |
| Toasts       | Sonner                                             |
| Gráficos     | Recharts (via `components/ui/chart`)               |
| Lint/Format  | ESLint (`eslint-config-next`) + Prettier           |

## Comandos

```bash
pnpm dev           # servidor de desenvolvimento
pnpm build         # build de produção
pnpm start         # serve o build
pnpm lint          # ESLint
pnpm typecheck     # tsc --noEmit
pnpm format        # Prettier --write
```

## Estrutura

```
src/
  app/
    layout.tsx          # fontes, metadata, Providers, Toaster
    page.tsx            # landing de exemplo
    globals.css         # tokens de tema (light/dark)
  components/
    providers.tsx       # QueryClient + ThemeProvider + TooltipProvider
    theme-toggle.tsx    # seletor de tema
    subscribe-form.tsx  # exemplo RHF + Zod + Sonner
    ui/                 # componentes shadcn (seu código, edite à vontade)
  hooks/
    use-mobile.ts
  lib/
    utils.ts            # cn()
    validations.ts      # schemas Zod
```

## Adicionar componentes

O registry agora exige namespace:

```bash
pnpm dlx shadcn@latest add "@shadcn/calendar" "@shadcn/carousel"
pnpm dlx shadcn@latest search "@shadcn" -l 200   # listar tudo
```

## Notas

- `form.tsx` não existe mais neste preset — o padrão atual é `field.tsx` + `register()` do React Hook Form. Veja [subscribe-form.tsx](src/components/subscribe-form.tsx).
- `lucide-react` v1 removeu ícones de marca (GitHub, Twitter etc.).
- Cores e raio ficam em `src/app/globals.css`, nos blocos `:root` e `.dark`.
