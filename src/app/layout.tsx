import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Döner macht schöner",
  description: "Persönliche Döner-Bewertungen von Elias & Johanna",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="de">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
