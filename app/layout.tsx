import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  description: "Ache produtos bons, teste campanhas pequenas no Facebook/Meta e aprove antes de subir.",
  title: "Painel de Anúncios Meta",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-navy font-sans">{children}</body>
    </html>
  );
}
