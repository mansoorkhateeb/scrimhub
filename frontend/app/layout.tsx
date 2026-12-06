import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ScrimHub | Esports Hub",
  description: "Competitive esports teams, scrims, tournaments, and results.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body>{children}</body></html>;
}
