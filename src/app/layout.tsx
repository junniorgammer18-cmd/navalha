import type { Metadata, Viewport } from "next";
import Menu from "@/components/Menu";
import "./globals.css";

export const metadata: Metadata = {
  title: "Navalha",
  description: "Agende seu horário na barbearia em 4 passos, sem senha.",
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
    <html lang="pt-BR">
      <body>
        <main>{children}</main>
        <Menu />
      </body>
    </html>
  );
}
