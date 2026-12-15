"use client";

import { useRef } from "react";
import {
  motion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";

const TEXT =
  "Abri meu primeiro negócio aos 16 anos. Sozinho, vendi R$ 200 mil para mais de 400 clientes. Hoje uso essa cabeça de dono para construir produtos com IA.";
const WORDS = TEXT.split(" ");

function Word({
  word,
  index,
  progress,
}: {
  word: string;
  index: number;
  progress: MotionValue<number>;
}) {
  // words light up one after the other between 35% and 85% of the scroll
  const start = 0.35 + (index / WORDS.length) * 0.5;
  const opacity = useTransform(progress, [start, start + 0.05], [0.3, 1]);
  return (
    <>
      <motion.span style={{ opacity }}>{word}</motion.span>{" "}
    </>
  );
}

/** A cobalt panel opens from a small window to the whole screen, then the text lights up. */
export function About() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 60%", "end end"],
  });
  const clipPath = useTransform(
    scrollYProgress,
    [0, 0.32],
    ["inset(8% 34% 52% 34% round 48px)", "inset(0% 0% 0% 0% round 0px)"],
  );

  const textOpacity = useTransform(scrollYProgress, [0.18, 0.32], [0, 1]);

  return (
    <section ref={ref} id="sobre" aria-label="Sobre mim" className="about-fade h-[240svh]">
      <motion.div
        style={{ clipPath }}
        className="sticky top-0 flex h-svh items-center bg-cobalt px-5 text-white wide:px-10"
      >
        <motion.p style={{ opacity: textOpacity }} className="mx-auto max-w-[22ch] text-[clamp(2rem,min(5.2vw,9svh),5.5rem)] font-bold leading-[1.08] tracking-[-0.03em]">
          {WORDS.map((word, i) => (
            <Word key={i} word={word} index={i} progress={scrollYProgress} />
          ))}
        </motion.p>
      </motion.div>
    </section>
  );
}
