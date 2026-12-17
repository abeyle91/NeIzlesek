import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Neİzlesek — Türkiye Platformlarına Göre Akıllı Film Önerici",
  description: "Sahip olduğun izleme platformlarına, sevdiğin filmlere ve IMDb/Rotten Tomatoes puanlarına göre film önerileri."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className="dark" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col">{children}</body>
    </html>
  );
}
