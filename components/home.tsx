"use client";

import { About } from "@/components/about";
import { Awards } from "@/components/awards";
import { Contact } from "@/components/contact";
import { Hero } from "@/components/hero";
import { useLanguage } from "@/components/language";
import { Path } from "@/components/path";
import { Projects } from "@/components/projects";
import { Talk } from "@/components/talk";
import { Tools } from "@/components/tools";

export function Home() {
  const { lang } = useLanguage();
  return (
    <>
      <main>
        <Hero />
        <About />
        <Projects />
        <Awards />
        <Path />
        <Talk />
        {/* the blocks are measured before they fall, so other words need a new start */}
        <Tools key={lang} />
      </main>
      <Contact />
    </>
  );
}
