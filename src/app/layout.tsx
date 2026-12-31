import type { Metadata, Viewport } from "next";
import Topo from "@/components/Topo";
import Menu from "@/components/Menu";
import BotaoChat from "@/components/BotaoChat";
import TemaAuto from "@/components/TemaAuto";
import { scriptTema } from "@/lib/tema";
import "./globals.css";

export const metadata: Metadata = {
  title: "Navalha",
  description: "Barbearia Navalha: agende em 4 passos, veja o catálogo, promoções, produtos e o clube de fidelidade.",
  appleWebApp: { capable: true, title: "Navalha", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;600&family=Barlow+Condensed:wght@700&family=Oswald:wght@600&family=Tilt+Neon&family=Yellowtail&display=swap"
        />
      </head>
      <body>
        <TemaAuto />
        <main>
          <Topo />
          {children}
        </main>
        <BotaoChat />
        <Menu />
      </body>
    </html>
  );
}
