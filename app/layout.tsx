import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: "Kobo! · Agent Payments Demo",
  description: "A local dashboard for pay-per-call sample digital codes on Solana devnet.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}