"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { en } from "@/lib/texts/en";
import { pt, type Texts } from "@/lib/texts/pt";

export type Lang = "en" | "pt";
const TEXTS: Record<Lang, Texts> = { en, pt };
const ADDRESS: Record<Lang, string> = { en: "/", pt: "/pt" };

type Language = { lang: Lang; t: Texts; change: (to: Lang, from: HTMLElement) => void };
const LanguageContext = createContext<Language | null>(null);

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage needs a LanguageProvider");
  return value;
}

/**
 * Each address is a full page in its own language. Changing it here does not load the other one:
 * the texts are swapped in place, and the new page opens as a circle from the switch.
 */
export function LanguageProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, setLang] = useState(initial);
  const t = TEXTS[lang];

  useEffect(() => {
    document.documentElement.lang = t.code;
    document.title = t.meta.title;
  }, [t]);

  const change = (to: Lang, from: HTMLElement) => {
    const swap = () => {
      flushSync(() => setLang(to));
      window.history.replaceState(null, "", ADDRESS[to] + window.location.hash);
    };
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return swap();
    const box = from.getBoundingClientRect();
    const root = document.documentElement;
    root.style.setProperty("--from-x", `${box.left + box.width / 2}px`);
    root.style.setProperty("--from-y", `${box.top + box.height / 2}px`);
    root.dataset.language = "changing";
    void document.startViewTransition(swap).finished.finally(() => delete root.dataset.language);
  };

  return <LanguageContext value={{ lang, t, change }}>{children}</LanguageContext>;
}

/** Works like a light and dark switch: the knob carries the language that is on. */
export function LanguageSwitch() {
  const { lang, t, change } = useLanguage();
  const other = lang === "en" ? "pt" : "en";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={lang === "pt"}
      aria-label={t.nav.language}
      onClick={(event) => change(other, event.currentTarget)}
      className="group relative flex h-9 w-[70px] shrink-0 items-center justify-between rounded-full bg-cobalt px-[11px] text-[12px] font-bold leading-none text-white transition-colors hover:bg-ink"
    >
      <span aria-hidden="true">EN</span>
      <span aria-hidden="true">PT</span>
      <span
        aria-hidden="true"
        className={`absolute left-1 top-1 grid size-7 place-items-center rounded-full bg-white text-cobalt transition-[translate,color] duration-300 ease-[cubic-bezier(0.3,1.5,0.5,1)] group-hover:text-ink ${lang === "pt" ? "translate-x-[34px]" : ""}`}
      >
        {lang.toUpperCase()}
      </span>
    </button>
  );
}
