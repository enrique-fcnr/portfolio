"use client";

import { Character } from "@/components/character";
import { LanguageSwitch, useLanguage } from "@/components/language";
import { LiftText } from "@/components/lift-text";
import { CV, EMAIL, GITHUB, LINKEDIN } from "@/lib/content";

const link = "underline-offset-4 hover:underline";

export function Hero() {
  const { lang, t } = useLanguage();
  return (
    <section className="hero-fade relative flex min-h-svh flex-col overflow-hidden text-ink wide:h-svh wide:min-h-[600px]">
      <header className="relative z-20 flex items-center justify-between px-5 py-4 text-[15px] font-semibold max-[430px]:text-[13px] wide:px-10 wide:py-5">
        <p>Product Engineer</p>
        <nav aria-label={t.nav.label} className="flex items-center gap-6 max-wide:gap-3.5">
          <a className={`${link} max-wide:hidden`} href="#projects">{t.nav.projects}</a>
          <a className={`${link} max-wide:hidden`} href="#awards">{t.nav.awards}</a>
          <a className={`${link} max-wide:hidden`} href="#path">{t.nav.path}</a>
          <a className={`${link} max-wide:hidden`} href="#clone">{t.nav.clone}</a>
          <a className={link} href={LINKEDIN}>LinkedIn</a>
          <a className={link} href={GITHUB}>GitHub</a>
          <LanguageSwitch />
        </nav>
      </header>

      <div className="relative mt-4 wide:absolute wide:inset-x-0 wide:bottom-[calc(var(--figure)*0.78)] wide:mt-0">
        <h1 className="name text-center">
          <span className="sr-only">Enrique Fernandes Rolim</span>
          <LiftText text="ENRIQUE" wave />
        </h1>
      </div>

      <Character
        priority
        className="relative z-10 -mt-[6vw] -mb-[5vw] w-[min(104vw,62svh)] max-w-none shrink-0 self-center wide:absolute wide:-bottom-[min(4vh,2.5vw)] wide:left-1/2 wide:my-0 wide:h-(--figure) wide:w-auto wide:-translate-x-[44%]"
      />

      <div className="relative z-20 flex grow flex-col gap-5 bg-white px-5 pb-10 pt-8 wide:pointer-events-none wide:mt-auto wide:grow-0 wide:flex-row wide:items-end wide:justify-between wide:bg-transparent wide:px-10 wide:pb-12 wide:pt-0">
        <p className="max-w-[15ch] text-[clamp(1.75rem,2.7vw,2.9rem)] font-bold leading-[1.05] tracking-[-0.02em] text-balance wide:pointer-events-auto">
          {t.hero.title}
        </p>
        <div className="max-w-[40ch] wide:pointer-events-auto wide:w-[21vw] wide:min-w-[200px]">
          <p className="text-lg font-medium leading-snug text-pretty wide:text-[clamp(1.05rem,1.35vw,1.5rem)]">
            {t.hero.text}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <a
              href={`mailto:${EMAIL}`}
              className="rounded-full border-2 border-cobalt bg-cobalt px-5 py-2.5 font-semibold text-white transition-colors hover:border-ink hover:bg-ink"
            >
              {t.hero.contact}
            </a>
            <a
              href={CV[lang]}
              download
              className="rounded-full border-2 border-ink px-5 py-2.5 font-semibold text-ink transition-colors hover:bg-ink hover:text-white"
            >
              {t.hero.cv}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
