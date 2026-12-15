"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  animate,
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { PERSONAL } from "@/lib/content";

// All positions are pixels of public/boneco-meditando.webp (1472 x 1748).
// x0..x1 is the line of the closed lashes; `low` is how far that line hangs.
const EYES = [
  { x0: 611, y0: 387, x1: 694, y1: 390, low: 414 },
  { x0: 785, y0: 390, x1: 867, y1: 387, low: 414 },
];
const LIFT = 92; // how far the middle of the upper lid travels when fully open
// how far around him he notices the pointer: a share of his own width and height
const REACH = { x: 1, y: 0.4 };
const PEEK = 0.45; // how far a peek opens the eye, from 0 to 1

function Eye({
  eye,
  open,
  lookX,
  lookY,
}: {
  eye: (typeof EYES)[number];
  open: MotionValue<number>;
  lookX: MotionValue<number>;
  lookY: MotionValue<number>;
}) {
  const id = useId();
  const { x0, y0, x1, y1, low } = eye;
  const middle = (x0 + x1) / 2;

  const opacity = useTransform(open, [0, 0.06], [0, 1]);
  // between the upper lid, which moves, and the lower lid, which does not
  const shape = useTransform(
    open,
    (o) =>
      `M${x0} ${y0} Q${middle} ${low - o * LIFT} ${x1} ${y1} Q${middle} ${low + 3} ${x0} ${y0} Z`,
  );
  // the lashes ride on the upper lid: thick in the middle, thin at the corners
  const lashes = useTransform(open, (o) => {
    const top = low - o * LIFT;
    return `M${x0 - 2} ${y0 - 1} Q${middle} ${top - 9} ${x1 + 2} ${y1 - 1} Q${middle} ${top + 6} ${x0 - 2} ${y0 - 1} Z`;
  });
  const glintX = useTransform(lookX, (x) => x * 0.6);
  const glintY = useTransform(lookY, (y) => y * 0.6);

  return (
    <motion.g style={{ opacity }}>
      <clipPath id={`${id}lid`}>
        <rect x={x0 - 12} y="352" width={x1 - x0 + 24} height="70" />
      </clipPath>
      <image
        href="/boneco-meditando-palpebras.webp"
        x="596"
        y="350"
        width="288"
        height="74"
        clipPath={`url(#${id}lid)`}
      />
      <clipPath id={`${id}eye`}>
        <motion.path d={shape} />
      </clipPath>
      <g clipPath={`url(#${id}eye)`}>
        <rect x={x0 - 5} y="340" width={x1 - x0 + 10} height="80" fill="#f1e8e3" />
        <motion.g style={{ x: lookX, y: lookY }}>
          <circle cx={middle} cy="389" r="20" fill="#4a2722" stroke="#0d0506" strokeWidth="3" />
          <circle cx={middle} cy="389" r="12" fill="#020101" />
        </motion.g>
        <motion.ellipse style={{ x: glintX, y: glintY }} cx={middle + 8} cy="386" rx="4" ry="3.5" fill="white" />
      </g>
      <motion.path d={lashes} fill="#1a0504" />
    </motion.g>
  );
}

// twinkles around the character: position in % of the box, size in % of its width, delay in s
const SPARKLES = [
  { x: 15, y: 17, size: 8, delay: 0 },
  { x: 84, y: 11, size: 6, delay: 1.3 },
  { x: 92, y: 39, size: 9, delay: 2.4 },
  { x: 6, y: 45, size: 5.5, delay: 3.2 },
  { x: 75, y: 27, size: 4, delay: 0.7 },
];

// around the character, in an order that always jumps far from the previous spot
const HINT_SPOTS = [
  // beside the head, right
  "bottom-[99%] right-0 origin-bottom-left rounded-bl-none wide:bottom-[87%] wide:left-[69%] wide:right-auto",
  // beside the feet, left
  "bottom-[3%] -left-[7%] origin-top-right rounded-tr-none wide:bottom-[6%] wide:left-auto wide:right-[82%]",
  // on the chest
  "inset-x-0 top-[52%] mx-auto origin-top",
  // beside the head, left
  "bottom-[99%] left-0 origin-bottom-right rounded-br-none wide:bottom-[87%] wide:left-auto wide:right-[69%]",
  // beside the feet, right
  "bottom-[3%] -right-[7%] origin-top-left rounded-tl-none wide:bottom-[6%] wide:left-[82%] wide:right-auto",
  // on the crossed legs
  "inset-x-0 bottom-[14%] mx-auto origin-top",
  // beside the shoulder, right
  "top-[36%] -right-[7%] origin-bottom-left rounded-bl-none wide:left-[86%] wide:right-auto",
  // beside the shoulder, left
  "top-[36%] -left-[7%] origin-bottom-right rounded-br-none wide:left-auto wide:right-[86%]",
];

/** A speech bubble that comes and goes while the character is in view, each time in another spot. */
function Hint() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.7 });
  // counts up: odd while the bubble is visible, even while it rests
  const [step, setStep] = useState(0);
  const shown = step % 2 === 1;

  useEffect(() => {
    if (!inView) return;
    const wait = step === 0 ? 900 : shown ? 4500 : 3000;
    const timer = window.setTimeout(() => setStep(step + 1), wait);
    return () => window.clearTimeout(timer);
  }, [inView, step, shown]);

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 z-10">
      <AnimatePresence>
        {shown && (
          <motion.p
            key={step}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 420, damping: 20 }}
            className={`absolute w-max rounded-full bg-white px-4 py-2.5 text-[15px] font-bold leading-none text-ink ${HINT_SPOTS[((step - 1) / 2) % HINT_SPOTS.length]}`}
          >
            Clica em mim
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

// In the pixels of the fighter at half size (496 x 986): the height of each text and the
// point where its line ends, a little away from his outline.
const LINKS = {
  left: [
    { y: 130, to: [116, 166] },
    { y: 440, to: [12, 420] },
    { y: 760, to: [10, 732] },
  ],
  right: [
    { y: 130, to: [370, 166] },
    { y: 440, to: [504, 420] },
    { y: 760, to: [474, 745] },
  ],
};

/** Three facts on each side of the fighter, tied to him by thin lines that draw themselves. */
function Facts({ side }: { side: "left" | "right" }) {
  const isLeft = side === "left";
  const delay = (i: number) => 0.75 + (i * 2 + (isLeft ? 0 : 1)) * 0.14;
  const line = (i: number, gap: number) => {
    const { y, to } = LINKS[side][i];
    return `M${to[0]} ${to[1]} L${isLeft ? -gap : 496 + gap} ${y}`;
  };

  return (
    <motion.div
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      className="pointer-events-none absolute bottom-0 left-1/2 z-10 aspect-[496/986] h-[92%] -translate-x-1/2 wide:h-[110%]"
    >
      <svg viewBox="0 0 496 986" aria-hidden="true" className="absolute inset-0 size-full overflow-visible" fill="none" stroke="white" strokeLinecap="round">
        {LINKS[side].map(({ y, to }, i) => (
          <g key={y}>
            <motion.circle
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: delay(i), duration: 0.2 }}
              cx={to[0]}
              cy={to[1]}
              r="7"
              fill="white"
              stroke="none"
            />
            {/* the texts sit closer to him on narrow screens, so the lines are shorter */}
            {[42, 100].map((gap) => (
              <motion.path
                key={gap}
                className={gap === 42 ? "wide:hidden" : "max-wide:hidden"}
                strokeWidth={gap === 42 ? 4.5 : 3.2}
                d={line(i, gap)}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ delay: delay(i), duration: 0.35, ease: "easeOut", opacity: { delay: delay(i), duration: 0.01 } }}
              />
            ))}
          </g>
        ))}
      </svg>
      <ul>
        {PERSONAL[side].map(({ title, text }, i) => (
          <li
            key={title}
            style={{ top: `${(LINKS[side][i].y / 986) * 100}%` }}
            className={`absolute w-[calc(50vw-50%-max(22px,14%))] max-w-60 -translate-y-1/2 wide:w-max ${
              isLeft ? "right-[calc(100%+max(16px,11%))] text-right wide:right-[122.5%]" : "left-[calc(100%+max(16px,11%))] text-left wide:left-[122.5%]"
            }`}
          >
            <motion.p
              initial={{ opacity: 0, x: isLeft ? 14 : -14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: delay(i) + 0.22, duration: 0.3, ease: "easeOut" }}
              className="text-[12px] leading-tight text-white text-balance max-[359px]:text-[11px] wide:text-base"
            >
              <strong className="block text-[14px] leading-tight max-[359px]:text-[12px] wide:text-xl">{title}</strong>
              {text}
            </motion.p>
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

const BELOW = "112%"; // out of sight: the footer clips whatever goes under its bottom edge

/**
 * Sits with closed eyes, but peeks with the eye on the side of the pointer, then pretends nothing happened.
 * A click sends him down and brings up the personal version, in a jiu-jitsu gi. Another one swaps back.
 */
export function Meditating({ className = "" }: { className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [clicked, setClicked] = useState(false);
  const [personal, setPersonal] = useState(false);
  const swapTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(swapTimer.current), []);

  const swap = () => {
    setClicked(true);
    window.clearTimeout(swapTimer.current);
    // he opens one eye first, then leaves
    if (personal) setPersonal(false);
    else swapTimer.current = window.setTimeout(() => setPersonal(true), reduced ? 0 : 420);
  };
  // down fast and accelerating, up with a bounce once the other one is gone
  const move = (shown: boolean) => ({
    initial: false as const,
    animate: { y: shown ? "0%" : BELOW, visibility: shown ? ("visible" as const) : ("hidden" as const) },
    transition: reduced
      ? { duration: 0 }
      : shown
        ? { y: { type: "spring" as const, stiffness: 260, damping: 19, delay: 0.26 }, visibility: { duration: 0, delay: 0.26 } }
        : { y: { duration: 0.3, ease: [0.5, 0, 0.9, 0.4] as const }, visibility: { duration: 0, delay: 0.3 } },
  });
  // One value drives both eyes: below zero opens the left one, above zero the right one.
  // To go from one to the other it has to cross zero, so they can never be open together.
  const lids = useMotionValue(0);
  const left = useTransform(lids, (v) => Math.max(0, -v));
  const right = useTransform(lids, (v) => Math.max(0, v));
  const targetX = useMotionValue(0);
  const targetY = useMotionValue(0);
  const lookX = useSpring(targetX, { stiffness: 260, damping: 26 });
  const lookY = useSpring(targetY, { stiffness: 260, damping: 26 });

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let side: "left" | "right" | null = null; // the eye of the last peek
    let busy = false;
    let closeTimer = 0;
    let restTimer = 0;

    const move = (to: number, duration: number) =>
      animate(lids, to, { duration: reduced ? 0 : duration, ease: "easeInOut" });
    const shut = () => {
      window.clearTimeout(closeTimer);
      move(0, 0.14);
    };
    // only ever one eye: the one on the same side as the pointer
    const peek = (event: PointerEvent, amount: number, force = false) => {
      const rect = box.getBoundingClientRect();
      const offset = (event.clientX - rect.left) / rect.width - 0.5;
      // around the middle the last eye keeps its turn, so they do not flicker
      const next = side && Math.abs(offset) < 0.03 ? side : offset < 0 ? "left" : "right";
      if (busy && next === side && !force) return;
      busy = true;
      side = next;
      window.clearTimeout(closeTimer);
      window.clearTimeout(restTimer);
      move(next === "left" ? -amount : amount, 0.3);
      closeTimer = window.setTimeout(shut, 1500);
      restTimer = window.setTimeout(() => {
        busy = false;
      }, 2300);
    };
    const look = (event: PointerEvent) => {
      const rect = box.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height * 0.22);
      const distance = Math.max(Math.hypot(dx, dy), rect.width * 0.25);
      targetX.set((dx / distance) * 15);
      targetY.set((dy / distance) * 3);
    };
    let near = false;
    const onMove = (event: PointerEvent) => {
      // a finger on the page is scrolling: only a tap on him counts
      if (event.pointerType === "touch") return;
      const rect = box.getBoundingClientRect();
      const was = near;
      near =
        event.clientX > rect.left - rect.width * REACH.x &&
        event.clientX < rect.right + rect.width * REACH.x &&
        event.clientY > rect.top - rect.height * REACH.y &&
        event.clientY < rect.bottom;
      if (!near) {
        if (was) shut();
        return;
      }
      look(event);
      peek(event, PEEK);
    };
    const onDown = (event: PointerEvent) => {
      look(event);
      peek(event, 0.7, true);
    };
    window.addEventListener("pointermove", onMove);
    box.addEventListener("pointerdown", onDown);
    return () => {
      window.clearTimeout(closeTimer);
      window.clearTimeout(restTimer);
      window.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerdown", onDown);
    };
  }, [lids, targetX, targetY, reduced]);

  return (
    <div ref={boxRef} className={`group relative aspect-[1472/1748] cursor-pointer select-none ${className}`}>
      <div aria-hidden="true" className="aura" />
      <motion.div {...move(!personal)} className="absolute inset-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/boneco-meditando.webp"
          alt="Ilustração 3D de Enrique meditando de pernas cruzadas e olhos fechados"
          width={1472}
          height={1748}
          loading="lazy"
          draggable={false}
          className="absolute inset-0 size-full"
        />
        <svg viewBox="0 0 1472 1748" aria-hidden="true" className="absolute inset-0 size-full">
          <Eye eye={EYES[0]} open={left} lookX={lookX} lookY={lookY} />
          <Eye eye={EYES[1]} open={right} lookX={lookX} lookY={lookY} />
        </svg>
      </motion.div>
      <motion.div {...move(personal)} className="absolute inset-x-0 bottom-0 flex h-[92%] justify-center wide:h-[110%]">
        {/* loaded ahead of the click, so the swap never shows an empty space */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/boneco-jiujitsu.webp"
          alt="Ilustração 3D de Enrique de kimono branco e faixa azul, em posição de luta de jiu-jitsu"
          width={992}
          height={1972}
          fetchPriority="low"
          draggable={false}
          className="guard h-full w-auto max-w-none"
        />
      </motion.div>
      {!clicked && <Hint />}
      <AnimatePresence>
        {personal && <Facts key="left" side="left" />}
        {personal && <Facts key="right" side="right" />}
      </AnimatePresence>
      {/* they invite the click, and would cross the texts of the fighter */}
      {!personal && SPARKLES.map(({ x, y, size, delay }) => (
        <svg
          key={delay}
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="sparkle"
          style={{ left: `${x}%`, top: `${y}%`, width: `${size}%`, animationDelay: `${delay}s` }}
        >
          <path d="M12 0C12.8 8 16 11.2 24 12C16 12.8 12.8 16 12 24C11.2 16 8 12.8 0 12C8 11.2 11.2 8 12 0Z" fill="white" />
        </svg>
      ))}
      <button
        type="button"
        onClick={swap}
        aria-label={personal ? "Voltar ao Enrique meditando" : "Mostrar a versão pessoal do Enrique"}
        className="absolute inset-0 z-20 cursor-pointer rounded-3xl outline-offset-4 focus-visible:outline-3 focus-visible:outline-white"
      />
    </div>
  );
}
