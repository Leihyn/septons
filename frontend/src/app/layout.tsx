import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Septons — AI Agents Platform",
  description: "Protocol-agnostic AI agents. Market Scout, Autonomous Trader, Portfolio Manager, Intelligence Advisor.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
