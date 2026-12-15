"use client";

import { useEffect, useId, useRef } from "react";

// Everything is in pixels of public/boneco.webp (1620 x 1580), so the drawing
// lies exactly over the eyes of the picture. Only the irises move; `opening`
// cuts them along the eyelids, which stay part of the picture.
const EYES = [
  {
    id: "eye-left",
    opening:
      "M511 411.5 C515 407 519 404 524 401.8 C533 397.5 544 395 556 394.8 C566 394.8 576 397.5 583.5 402 C592 408.5 598 418 601.5 431 C592 432.3 580 433 570 432.8 C558 432.5 547 431.9 538 429.4 C528 426 517 419 511 411.5 Z",
    iris: { x: 559, y: 411 },
    pupil: { x: 561, y: 410 },
    glint: { x: 571.6, y: 405.3 },
    white: ["#a3949b", "#eee6e2", "#e9d3c8"],
  },
  {
    id: "eye-right",
    opening:
      "M701.5 442 C704 436 709 428 715.5 422 C724 416.5 734 414.8 744.5 415 C753 416.5 761 419.5 766.5 422.5 C773 427.5 777.5 434 780 440.5 C779.5 445 775 449.5 768.5 452 C761 453.5 752 453.6 744.5 452.4 C733 451.4 722 449.8 715.5 447.4 C710 445.6 705 443.6 701.5 442 Z",
    iris: { x: 732.5, y: 431.7 },
    pupil: { x: 730.7, y: 429.7 },
    glint: { x: 742.7, y: 423.3 },
    white: ["#d9c0b8", "#f3ebe6", "#f5ece5"],
  },
];

const MIDDLE = { x: 646 / 1620, y: 421 / 1580 };
const REACH = { x: 10, y: 5 };

export function Eyes() {
  const svgRef = useRef<SVGSVGElement>(null);
  const uid = useId();

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const look = (x: number, y: number) => {
      svg.style.setProperty("--look-x", `${x * REACH.x}px`);
      svg.style.setProperty("--look-y", `${y * REACH.y}px`);
    };
    const onPointer = (event: PointerEvent) => {
      const box = svg.getBoundingClientRect();
      const dx = event.clientX - (box.left + box.width * MIDDLE.x);
      const dy = event.clientY - (box.top + box.height * MIDDLE.y);
      // full reach once the pointer is about a head away from the eyes
      const distance = Math.max(Math.hypot(dx, dy), box.width * 0.3);
      look(dx / distance, dy / distance);
    };
    const onLeave = () => look(0, 0);

    window.addEventListener("pointermove", onPointer);
    window.addEventListener("pointerdown", onPointer);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1620 1580"
      aria-hidden="true"
      className="absolute inset-0 size-full"
    >
      <defs>
        <radialGradient id={`${uid}iris`} cx="0.45" cy="0.68" r="0.6">
          <stop offset="0" stopColor="#6b3a31" />
          <stop offset="0.6" stopColor="#4a2722" />
          <stop offset="1" stopColor="#1d0f0f" />
        </radialGradient>
        <filter id={`${uid}soft`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.9" />
        </filter>
      </defs>
      {EYES.map(({ id, opening, iris, pupil, glint, white }) => (
        <g key={id} clipPath={`url(#${uid}${id})`}>
          <clipPath id={`${uid}${id}`}>
            <path d={opening} />
          </clipPath>
          <linearGradient id={`${uid}${id}-white`}>
            <stop offset="0" stopColor={white[0]} />
            <stop offset="0.5" stopColor={white[1]} />
            <stop offset="1" stopColor={white[2]} />
          </linearGradient>
          <path d={opening} fill={`url(#${uid}${id}-white)`} />
          <g className="iris" filter={`url(#${uid}soft)`}>
            <circle cx={iris.x} cy={iris.y} r="22" fill={`url(#${uid}iris)`} stroke="#0d0506" strokeWidth="3" />
            <circle cx={pupil.x} cy={pupil.y} r="14" fill="#020101" />
          </g>
          {/* the reflection comes from the room's light, so it barely follows */}
          <ellipse className="glint" cx={glint.x} cy={glint.y} rx="4.8" ry="4" fill="white" filter={`url(#${uid}soft)`} />
        </g>
      ))}
    </svg>
  );
}
