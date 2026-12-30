import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import type { ReactNode } from "react";
import { LanguageProvider, type Lang } from "@/components/language";
import { en } from "@/lib/texts/en";
import { pt } from "@/lib/texts/pt";
import "@/app/globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

export const metadataOf = (lang: Lang): Metadata => ({
  metadataBase: new URL("https://enriquefernandes.com"),
  ...(lang === "en" ? en : pt).meta,
  alternates: {
    canonical: lang === "en" ? "/" : "/pt",
    languages: { en: "/", "pt-BR": "/pt", "x-default": "/" },
  },
});

/** The root of both sites: English at "/" and Portuguese at "/pt". */
export function Document({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={(lang === "en" ? en : pt).code} className={`${archivo.variable} antialiased`}>
      <body>
        <LanguageProvider initial={lang}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
