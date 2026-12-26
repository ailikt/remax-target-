import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: "TARGET LEAGUE · RE/MAX Target İzmir",
  description: "RE/MAX Target İzmir yarışma ve şampiyonluk yönetim platformu",
};

export async function generateViewport(): Promise<Viewport> {
  const light = (await cookies()).get("tl_tema")?.value === "light";
  return { themeColor: light ? "#f0f3f9" : "#050c1f", width: "device-width", initialScale: 1 };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Tema sunucuda çerezden okunur: sayfa açılırken renk "yanıp sönmez"
  const light = (await cookies()).get("tl_tema")?.value === "light";
  return (
    <html lang="tr" className={light ? "light" : undefined}>
      <body>{children}</body>
    </html>
  );
}
