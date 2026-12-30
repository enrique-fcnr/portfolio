"use client";

import { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { useLanguage } from "@/components/language";
import { LiftText } from "@/components/lift-text";
import { Meditating } from "@/components/meditating";
import { EMAIL, GITHUB, LINKEDIN } from "@/lib/content";

export function Contact() {
  const { t } = useLanguage();
  const ref = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end end"],
  });
  const clipPath = useTransform(
    scrollYProgress,
    [0, 0.55, 1],
    ["circle(5% at 50% 22%)", "circle(38% at 50% 30%)", "circle(120% at 50% 40%)"],
  );
  // the character pops up from behind the bottom edge at the very end
  const y = useTransform(scrollYProgress, [0.62, 1], ["75%", "0%"]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${EMAIL}`;
    }
  };

  const button = "rounded-full px-6 py-3 font-semibold transition-colors";

  return (
    <footer ref={ref} id="contact" className="bg-mist">
      <motion.div style={{ clipPath }} className="relative flex min-h-svh flex-col items-center overflow-hidden bg-cobalt px-5 pt-[clamp(1.5rem,5svh,4rem)] text-center text-white">
        <h2 className="display contact-title">
          <span className="sr-only">{t.contact.title.join(" ")}</span>
          <LiftText text={t.contact.title[0]} />
          <br aria-hidden="true" />
          <LiftText text={t.contact.title[1]} />
        </h2>
        <div className="relative z-20 mt-7 flex flex-wrap justify-center gap-3">
          <a href={`mailto:${EMAIL}`} className={`${button} bg-white text-ink hover:bg-ink hover:text-white`}>{t.contact.email}</a>
          <button type="button" onClick={copy} className={`${button} bg-ink text-white hover:bg-white hover:text-ink`}>
            <span aria-live="polite">{copied ? t.contact.copied : t.contact.copy}</span>
          </button>
          <a href={LINKEDIN} className={`${button} underline-offset-4 hover:underline`}>LinkedIn</a>
          <a href={GITHUB} className={`${button} underline-offset-4 hover:underline`}>GitHub</a>
        </div>
        <motion.div style={{ y }} className="mt-auto pt-6">
          <Meditating className="w-[min(82vw,42svh)]" />
        </motion.div>
      </motion.div>
    </footer>
  );
}
