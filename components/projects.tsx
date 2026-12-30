"use client";

import { useRef, useState, type PointerEvent } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useLanguage } from "@/components/language";
import { PROJECTS, projectsIn } from "@/lib/content";

const LAST = PROJECTS.length - 1;
const STEP = 13; // degrees between two cards on the wheel

/** Scroll 0..1 to a card position, resting on each card before turning to the next. */
function toPosition(progress: number) {
  const t = Math.max(0, Math.min(1, progress)) * LAST;
  const card = Math.min(Math.floor(t), LAST - 1);
  const turn = Math.max(0, Math.min(1, (t - card - 0.25) / 0.5));
  return card + turn * turn * (3 - 2 * turn);
}

function Card({
  project,
  index,
  position,
  active,
  onSelect,
}: {
  project: ReturnType<typeof projectsIn>[number];
  index: number;
  position: MotionValue<number>;
  active: boolean;
  onSelect: () => void;
}) {
  const { t } = useLanguage();
  const rotate = useTransform(position, (p) => (index - p) * STEP);
  const scale = useTransform(position, (p) =>
    Math.max(0.78, 1 - Math.abs(index - p) * 0.16),
  );
  const zIndex = useTransform(position, (p) =>
    Math.round(20 - Math.abs(index - p) * 2),
  );

  return (
    <motion.div className="wheel-arm" style={{ rotate, zIndex }}>
      <motion.a
        href={project.url}
        target="_blank"
        rel="noreferrer"
        draggable={false}
        tabIndex={active ? 0 : -1}
        aria-hidden={!active}
        aria-label={t.projects.openNamed(project.name)}
        onClick={(event) => {
          if (active) return;
          event.preventDefault();
          onSelect();
        }}
        style={{ scale }}
        className="group relative block overflow-hidden rounded-[clamp(16px,2vw,28px)] bg-ink outline outline-1 -outline-offset-1 outline-ink/15"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={project.image}
          alt=""
          width={1600}
          height={1000}
          loading="lazy"
          draggable={false}
          className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <span
          className={`absolute bottom-4 right-4 rounded-full bg-cobalt px-5 py-2.5 text-[15px] font-semibold text-white transition-[clip-path] duration-300 ${
            active
              ? "[clip-path:inset(0_0_0_100%_round_99px)] group-hover:[clip-path:inset(0_0_0_0_round_99px)] group-focus-visible:[clip-path:inset(0_0_0_0_round_99px)]"
              : "hidden"
          }`}
        >
          {t.projects.open}
        </span>
      </motion.a>
    </motion.div>
  );
}

export function Projects() {
  const { t } = useLanguage();
  const projects = projectsIn(t);
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });
  const target = useTransform(scrollYProgress, toPosition);
  const smooth = useSpring(target, { stiffness: 170, damping: 26 });
  const drag = useMotionValue(0);
  const position = useTransform(() =>
    (reduced ? Math.round(target.get()) : smooth.get()) - drag.get(),
  );
  useMotionValueEvent(target, "change", (p) => setActive(Math.round(p)));

  // Scroll is the only source of truth: arrows, names and drags just scroll the page.
  const goTo = (index: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const card = Math.max(0, Math.min(LAST, index));
    const top = section.getBoundingClientRect().top + window.scrollY;
    const length = section.offsetHeight - window.innerHeight;
    window.scrollTo({
      top: top + (card / LAST) * length,
      behavior: reduced ? "auto" : "smooth",
    });
  };

  const start = useRef<number | null>(null);
  const dragged = useRef(false);
  const onPointerDown = (event: PointerEvent) => {
    start.current = event.clientX;
    dragged.current = false;
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (start.current === null) return;
    const dx = event.clientX - start.current;
    if (Math.abs(dx) > 8 && !dragged.current) {
      dragged.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (dragged.current) drag.set(Math.max(-1, Math.min(1, dx / 420)));
  };
  const onPointerEnd = () => {
    if (start.current === null) return;
    start.current = null;
    const moved = drag.get();
    if (Math.abs(moved) > 0.12) goTo(active - Math.sign(moved));
    animate(drag, 0, { type: "spring", stiffness: 170, damping: 26 });
  };

  const arrow =
    "grid size-12 shrink-0 place-items-center rounded-full bg-ink text-white transition-colors hover:bg-cobalt disabled:opacity-25 disabled:hover:bg-ink";

  const pill =
    "inline-flex items-center gap-2 whitespace-nowrap rounded-full border-2 px-4 py-2 text-[15px] max-wide:px-3.5 font-semibold transition-colors";

  return (
    <section
      ref={sectionRef}
      id="projects"
      aria-labelledby="projects-title"
      className="projects relative bg-white"
      style={{ height: `${PROJECTS.length * 85}svh` }}
    >
      <div className="sticky top-0 flex h-svh flex-col overflow-hidden pb-6 pt-[clamp(1.25rem,4svh,2.5rem)]">
        <h2 id="projects-title" className="display px-5 text-center text-[clamp(1.9rem,min(5vw,8svh),4.5rem)] text-cobalt">
          {t.projects.title}
        </h2>

        <div
          className="wheel mt-[clamp(1.25rem,4svh,2.75rem)] cursor-grab active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onClickCapture={(event) => {
            if (!dragged.current) return;
            dragged.current = false;
            event.preventDefault();
            event.stopPropagation();
          }}
        >
          {projects.map((project, i) => (
            <Card
              key={project.id}
              project={project}
              index={i}
              position={position}
              active={i === active}
              onSelect={() => goTo(i)}
            />
          ))}
        </div>

        <div className="relative z-30 grid grow px-5 pt-[clamp(1rem,3.5svh,2rem)] wide:px-10">
          {projects.map((project, i) => (
            <article
              key={project.id}
              inert={i !== active}
              data-active={i === active}
              className="details col-start-1 row-start-1 mx-auto grid w-full max-w-(--details) content-start gap-x-8 gap-y-3 wide:grid-cols-[1fr_1.15fr_0.95fr]"
            >
              <div>
                <h3 className="display text-[clamp(1.6rem,2.7vw,2.6rem)]">{project.name}</h3>
                <p className="mt-2 text-[15px] font-semibold text-cobalt">{project.role}</p>
              </div>
              <div>
                <p className="text-[clamp(1rem,1.25vw,1.15rem)] leading-normal text-pretty">{project.text}</p>
                <p className="mt-2 text-[15px] leading-normal text-ink/70 max-wide:hidden">{project.stack}</p>
              </div>
              {"skill" in project ? (
                <div>
                  <div className="flex flex-wrap gap-2">
                    <a href={project.skill.url} className={`${pill} border-cobalt bg-cobalt text-white hover:border-ink hover:bg-ink`}>
                      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.75" aria-hidden="true"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14" /></svg>
                      {project.skill.download}
                    </a>
                    <a href={project.url} target="_blank" rel="noreferrer" className={`${pill} border-ink hover:bg-ink hover:text-white`}>
                      {project.skill.open}
                    </a>
                  </div>
                  <p className="mt-2.5 text-[15px] leading-snug">
                    {project.skill.text}{" "}
                    <a href={project.skill.repository} target="_blank" rel="noreferrer" className="whitespace-nowrap font-semibold text-cobalt underline underline-offset-4 hover:text-ink">
                      {project.skill.code}
                    </a>
                  </p>
                </div>
              ) : (
                <p className="max-wide:flex max-wide:items-baseline max-wide:gap-3">
                  <strong className="display block shrink-0 whitespace-nowrap text-[clamp(1.4rem,2.3vw,2.2rem)] text-cobalt">
                    {project.value}
                  </strong>
                  <span className="block text-[15px] leading-snug text-balance wide:mt-2">{project.label}</span>
                </p>
              )}
            </article>
          ))}
        </div>

        <div className="relative z-30 flex items-center justify-center gap-4 px-5">
          <button type="button" className={arrow} aria-label={t.projects.previous} disabled={active === 0} onClick={() => goTo(active - 1)}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" /></svg>
          </button>
          <div className="flex max-wide:hidden">
            {projects.map((project, i) => (
              <button
                key={project.id}
                type="button"
                aria-current={i === active}
                onClick={() => goTo(i)}
                className="whitespace-nowrap rounded-full px-4 py-2.5 text-[15px] font-semibold transition-colors hover:text-cobalt aria-[current=true]:bg-mist aria-[current=true]:text-cobalt"
              >
                {project.name}
              </button>
            ))}
          </div>
          <p className="min-w-14 text-center font-semibold tabular-nums wide:hidden">{t.projects.count(active + 1, PROJECTS.length)}</p>
          <button type="button" className={arrow} aria-label={t.projects.next} disabled={active === LAST} onClick={() => goTo(active + 1)}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
          </button>
        </div>
      </div>
    </section>
  );
}
