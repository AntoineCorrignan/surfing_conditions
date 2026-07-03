import type { Metadata } from "next";
import "./globals.css";
import { SessionTimeout } from "@/components/auth/session-timeout";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Surf Conditions",
  description: "Prévisions surf lisibles par spot avec carte, score et résumé intelligent."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <SessionTimeout />
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
