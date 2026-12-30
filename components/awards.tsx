"use client";

import { useEffect, useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { useLanguage } from "@/components/language";

const ROPES = ["wide:h-[24svh]", "wide:h-[36svh]", "wide:h-[16svh]"];
const FACES = ["bg-ink text-white", "bg-white text-cobalt", "bg-mist text-ink"];

const STEPS = 5;

/** The character walks in from the left as the page scrolls, and stops beside the medals. */
function Winner() {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 90%", "end end"],
  });
  const x = useTransform(scrollYProgress, [0, 1], ["-150%", "0%"]);
  const y = useTransform(
    scrollYProgress,
    (p) => `${-2.5 * Math.abs(Math.sin(p * Math.PI * STEPS))}%`,
  );
  const rotate = useTransform(
    scrollYProgress,
    (p) => 2 * Math.sin(p * Math.PI * STEPS),
  );

  return (
    <div
      ref={ref}
      className="pointer-events-none mx-auto mt-16 aspect-[1/2] h-[min(62svh,150vw)] wide:absolute wide:bottom-0 wide:left-[4vw] wide:mt-0 wide:h-[min(80svh,50vw)]"
    >
      <motion.img
        src="/boneco-trofeu.webp"
        alt={t.awards.picture}
        width={984}
        height={1968}
        loading="lazy"
        style={{ x, y, rotate }}
        className="size-full origin-bottom motion-reduce:transform-none!"
      />
    </div>
  );
}

/** Medals hang from ribbons: scrolling shakes them and the pointer pushes them. */
export function Awards() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const medals = useRef<(HTMLDivElement | null)[]>([]);
  const swing = useRef(ROPES.map(() => ({ angle: 0, speed: 0 })));
  const wake = useRef<() => void>(() => {});

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "start 15%"],
  });
  const clipPath = useTransform(
    scrollYProgress,
    [0, 1],
    ["inset(0% 12% 0% 12% round 64px)", "inset(0% 0% 0% 0% round 0px)"],
  );

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let last = 0;
    let visible = false;
    let scroll = window.scrollY;

    const tick = (time: number) => {
      const dt = Math.max(0, Math.min((time - last) / 1000, 1 / 30));
      last = time;
      let energy = 0;
      swing.current.forEach((s, i) => {
        // damped pendulum; longer ribbons swing more slowly
        const pull = [26, 19, 34][i];
        s.speed += (-pull * s.angle - 1.1 * s.speed) * dt;
        s.angle = Math.max(-38, Math.min(38, s.angle + s.speed * dt));
        energy += Math.abs(s.angle) + Math.abs(s.speed);
        const medal = medals.current[i];
        if (medal) medal.style.transform = `rotate(${s.angle.toFixed(2)}deg)`;
      });
      frame = visible && energy > 0.1 ? requestAnimationFrame(tick) : 0;
    };
    wake.current = () => {
      if (frame || !visible) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const onScroll = () => {
      const delta = window.scrollY - scroll;
      scroll = window.scrollY;
      if (!visible) return;
      swing.current.forEach((s, i) => {
        const push = Math.max(-60, Math.min(60, delta)) * 0.22;
        s.speed += push * (i % 2 ? -1 : 1);
      });
      wake.current();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake.current();
    });
    observer.observe(section);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      wake.current = () => {};
    };
  }, []);

  return (
    <section ref={sectionRef} id="awards" aria-labelledby="awards-title" className="bg-white">
      <motion.div style={{ clipPath }} className="relative overflow-hidden bg-cobalt text-white wide:min-h-svh wide:pb-20 wide:pl-[29vw]">
        <h2 id="awards-title" className="display px-5 pt-20 text-center text-[clamp(2.2rem,8.6vw,9rem)] wide:text-[min(8.2vw,9rem)]">
          {t.awards.title}
        </h2>
        <ul className="mx-auto mt-3 grid max-w-[1280px] gap-x-8 gap-y-14 px-5 wide:grid-cols-3 wide:gap-x-5 wide:pl-0 wide:pr-8">
          {t.awards.list.map((award, i) => (
            <li key={i}>
              <div
                ref={(node) => {
                  medals.current[i] = node;
                }}
                className="mx-auto w-fit origin-top"
                onPointerMove={(event) => {
                  // positive angles carry the medal to the left, so the push is inverted
                  swing.current[i].speed -= Math.max(-30, Math.min(30, event.movementX)) * 2.2;
                  wake.current();
                }}
              >
                <div className={`ribbon mx-auto h-24 ${ROPES[i]}`} />
                <div className={`medal display -mt-3 ${FACES[i]}`}><span className={award.place.length > 2 ? "text-[0.78em]" : undefined}>{award.place}</span></div>
              </div>
              <h3 className="display mt-7 text-center text-[clamp(1.35rem,1.9vw,1.75rem)]">{award.title}</h3>
              <p className="mx-auto mt-3 max-w-[32ch] text-center leading-normal text-balance">{award.text}</p>
            </li>
          ))}
        </ul>
        <Winner />
      </motion.div>
    </section>
  );
}
