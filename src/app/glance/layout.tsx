import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Glance",
  description: "Painel de vidro para tela sempre ligada.",
  // Adicionado à tela de início, abre sem a barra do navegador — que é
  // justamente o tipo de elemento estático que marca um painel OLED.
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Notify",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function GlanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Escuro forçado, independente do seletor de tema: numa tela OLED, pixel
  // preto é pixel desligado — menos calor e menos consumo.
  //
  // Não é mais `fixed inset-0`: aquilo existia para nada caber fora de uma
  // tela sem rolagem. Esta tela rola, então a altura é mínima, não teto.
  return (
    <div className="glance dark min-h-dvh overflow-x-clip bg-black text-foreground">
      {children}
    </div>
  );
}
