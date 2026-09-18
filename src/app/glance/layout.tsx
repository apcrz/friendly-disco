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
  // Escuro forçado, independente do seletor de tema: numa tela OLED acesa o
  // dia inteiro, pixel preto é pixel desligado — menos calor, menos consumo e
  // menos retenção de imagem.
  return (
    <div className="glance dark fixed inset-0 overflow-hidden bg-black">
      {children}
    </div>
  );
}
