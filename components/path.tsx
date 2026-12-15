"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { CV_EN, CV_PT, PATH } from "@/lib/content";

function Row({ item }: { item: (typeof PATH)[number] }) {
  const ref = useRef<HTMLLIElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 95%", "start 55%"],
  });
  const clipPath = useTransform(
    scrollYProgress,
    [0, 1],
    ["inset(0% 100% 0% 0%)", "inset(0% 0% 0% 0%)"],
  );
  const x = useTransform(scrollYProgress, [0, 1], ["-6vw", "0vw"]);

  return (
    <li ref={ref} className="group relative border-t-2 border-ink last:border-b-2">
      {/* cobalt sheet that rises from the bottom edge on hover */}
      <div aria-hidden="true" className="absolute inset-0 bg-cobalt transition-[clip-path] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] [clip-path:inset(100%_0_0_0)] group-hover:[clip-path:inset(0)]" />
      <motion.div
        style={{ clipPath }}
        className="relative grid gap-x-10 gap-y-2 px-5 py-8 transition-colors duration-300 group-hover:text-white wide:grid-cols-[1.5fr_1fr] wide:items-center wide:px-10 wide:py-11"
      >
        <motion.h3 style={{ x }} className={`display text-cobalt transition-colors duration-300 group-hover:text-white ${
            // long names get a smaller size, so they take two lines and not three
            item.name.length > 14
              ? "text-[clamp(2.1rem,5.2vw,5.4rem)]"
              : "text-[clamp(2.1rem,6.4vw,6.5rem)]"
          }`}>
          {item.name}
        </motion.h3>
        <div>
          <p className="flex flex-wrap justify-between gap-x-6 text-lg font-bold">
            <span>{item.role}</span>
            <span className="tabular-nums">{item.dates}</span>
          </p>
          <p className="mt-2 max-w-[52ch] leading-normal text-pretty">{item.text}</p>
        </div>
      </motion.div>
    </li>
  );
}

export function Path() {
  return (
    <section id="trajetoria" aria-labelledby="trajetoria-titulo" className="overflow-x-clip bg-white pb-24 pt-24 wide:pb-32 wide:pt-32">
      <h2 id="trajetoria-titulo" className="mb-10 max-w-[18ch] px-5 text-[clamp(1.9rem,3.6vw,3.4rem)] font-bold leading-[1.05] tracking-[-0.03em] wide:px-10">
        De dono de loja a engenheiro de produto
      </h2>
      <ol>
        {PATH.map((item) => (
          <Row key={item.name} item={item} />
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-5 px-5 wide:mt-14 wide:px-10">
        <p className="text-[clamp(1.3rem,1.9vw,1.9rem)] font-bold leading-tight tracking-[-0.02em]">
          Quer levar o resumo?
        </p>
        <div className="flex flex-wrap gap-2.5 font-semibold">
          <a href={CV_PT} download className="rounded-full border-2 border-cobalt bg-cobalt px-5 py-2.5 text-white transition-colors hover:border-ink hover:bg-ink">
            CV em português
          </a>
          <a href={CV_EN} download hrefLang="en" className="rounded-full border-2 border-ink px-5 py-2.5 transition-colors hover:bg-ink hover:text-white">
            CV em inglês
          </a>
        </div>
      </div>
    </section>
  );
}
