import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TARGET LEAGUE · RE/MAX Target İzmir",
  description: "RE/MAX Target İzmir yarışma ve şampiyonluk yönetim platformu",
};
export const viewport: Viewport = { themeColor: "#050c1f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
