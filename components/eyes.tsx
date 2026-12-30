"use client";

import { useEffect, useId, useRef } from "react";

type Eye = {
  id: string;
  opening: string; // cuts the iris along the eyelids, which stay part of the picture
  iris: { x: number; y: number };
  pupil: { x: number; y: number };
  glint: { x: number; y: number };
  white: string[];
  lid?: { skin: [string, string]; lash: string }; // with an eyelid, the eye blinks: skin above and below it
};

/** Eyes drawn exactly over the ones of a picture, in pixels of that picture. */
export type EyesDrawing = {
  width: number;
  height: number;
  origin?: number; // where x = 0 is, when the positions do not start at the left edge
  middle: { x: number; y: number };
  reach: { x: number; y: number };
  iris: number; // radius: pupil and glint follow from it
  pupil: number;
  colours: [string, string, string];
  eyes: Eye[];
};

/** public/boneco.webp */
export const HERO_EYES: EyesDrawing = {
  width: 1620,
  height: 1580,
  middle: { x: 646, y: 421 },
  reach: { x: 10, y: 5 },
  iris: 22,
  pupil: 14,
  colours: ["#6b3a31", "#4a2722", "#1d0f0f"],
  eyes: [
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
  ],
};

/** public/boneco-clone.webp */
export const CLONE_EYES = {
  width: 896,
  height: 960,
  origin: 110,
  middle: { x: 346, y: 301 },
  reach: { x: 9, y: 4.5 },
  iris: 17.4,
  pupil: 9.4,
  colours: ["#6a4a42", "#4a322d", "#2a1a18"] as [string, string, string],
  eyes: [
    {
      id: "clone-left",
      opening:
        "M242.6 305.4 C247 300 252 295.5 258.5 292.2 C264.5 289 271.5 287.3 278.5 287.3 C287 287.3 294 289.3 299.5 294 C304.5 298.5 307.3 305 308.3 313.4 C304.5 315 298 316 291.5 316.6 C283.5 317.2 274 317.2 266.5 316.8 C259 316 251 312.5 246.5 309.6 C244.8 308.3 243.5 306.8 242.6 305.4 Z",
      iris: { x: 280.4, y: 301.2 },
      pupil: { x: 279.4, y: 302 },
      glint: { x: 288.8, y: 297.4 },
      white: ["#c9bfc4", "#eee7e4", "#dccfc9"],
      lid: {
        skin: ["#a5694e", "#d8916d"] as [string, string],
        lash: "M308.3 313.4 C304.5 315 298 316 291.5 316.6 C283.5 317.2 274 317.2 266.5 316.8 C259 316 251 312.5 246.5 309.6 L242.6 305.4",
      },
    },
    {
      id: "clone-right",
      opening:
        "M384.6 313.6 C385.3 306 388 299.5 393 295 C399 289.5 407 287.3 416 287.2 C424 287.2 431.5 289 438 292.5 C444 296 448 300.5 450.3 305.4 C450 309 447 312.5 440 315 C435 317 428 318 421 318 C411 318 401 317.3 393.5 316.4 C390 315.8 387 314.8 384.6 313.6 Z",
      iris: { x: 412.4, y: 301.6 },
      pupil: { x: 411.6, y: 301.8 },
      glint: { x: 419.6, y: 296.8 },
      white: ["#ddd2cc", "#f1ebe8", "#efe8e4"],
      lid: {
        skin: ["#cf8f69", "#eba77e"] as [string, string],
        lash: "M384.6 313.6 C387 314.8 390 315.8 393.5 316.4 C401 317.3 411 318 421 318 C428 318 435 317 440 315 C447 312.5 450 309 450.3 305.4",
      },
    },
  ],
} satisfies EyesDrawing;

/** Follow the pointer, unless `gaze` says where to look (each axis from -1 to 1). */
export function Eyes({ drawing = HERO_EYES, gaze = null }: { drawing?: EyesDrawing; gaze?: { x: number; y: number } | null }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gazeX = gaze?.x;
  const gazeY = gaze?.y;
  const uid = useId();
  const { width, height, origin = 0, middle, reach, colours } = drawing;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const look = (x: number, y: number) => {
      svg.style.setProperty("--look-x", `${x * reach.x}px`);
      svg.style.setProperty("--look-y", `${y * reach.y}px`);
    };
    if (gazeX !== undefined && gazeY !== undefined) {
      look(gazeX, gazeY);
      return () => look(0, 0);
    }
    const onPointer = (event: PointerEvent) => {
      const box = svg.getBoundingClientRect();
      const dx = event.clientX - (box.left + (box.width * (middle.x + origin)) / width);
      const dy = event.clientY - (box.top + (box.height * middle.y) / height);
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
  }, [gazeX, gazeY, width, height, origin, middle, reach]);

  return (
    <svg
      ref={svgRef}
      viewBox={`${-origin} 0 ${width} ${height}`}
      aria-hidden="true"
      className="absolute inset-0 size-full"
    >
      <defs>
        <radialGradient id={`${uid}iris`} cx="0.45" cy="0.68" r="0.6">
          <stop offset="0" stopColor={colours[0]} />
          <stop offset="0.6" stopColor={colours[1]} />
          <stop offset="1" stopColor={colours[2]} />
        </radialGradient>
        <filter id={`${uid}soft`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.9" />
        </filter>
      </defs>
      {drawing.eyes.map(({ id, opening, iris, pupil, glint, white, lid }) => (
        <g key={id}>
          <clipPath id={`${uid}${id}`}>
            <path d={opening} />
          </clipPath>
          <linearGradient id={`${uid}${id}-white`}>
            <stop offset="0" stopColor={white[0]} />
            <stop offset="0.5" stopColor={white[1]} />
            <stop offset="1" stopColor={white[2]} />
          </linearGradient>
          <g clipPath={`url(#${uid}${id})`}>
            <path d={opening} fill={`url(#${uid}${id}-white)`} />
            <g className="iris" filter={`url(#${uid}soft)`}>
              <circle cx={iris.x} cy={iris.y} r={drawing.iris} fill={`url(#${uid}iris)`} stroke="#0d0506" strokeWidth={drawing.iris * 0.136} />
              <circle cx={pupil.x} cy={pupil.y} r={drawing.pupil} fill="#020101" />
            </g>
            {/* the reflection comes from the room's light, so it barely follows */}
            <ellipse className="glint" cx={glint.x} cy={glint.y} rx={drawing.iris * 0.2} ry={drawing.iris * 0.18} fill="white" filter={`url(#${uid}soft)`} />
            {lid && <path className="lid" d={opening} fill={lid.skin[0]} />}
          </g>
          {/* the upper lash is part of the picture: once the eye is closed, skin covers it and the line is below */}
          {lid && (
            <g className="lid-closed">
              <linearGradient id={`${uid}${id}-skin`} x2="0" y2="1">
                <stop offset="0" stopColor={lid.skin[0]} />
                <stop offset="1" stopColor={lid.skin[1]} />
              </linearGradient>
              <path d={opening} fill={`url(#${uid}${id}-skin)`} stroke={`url(#${uid}${id}-skin)`} strokeWidth="13" strokeLinejoin="round" filter={`url(#${uid}soft)`} />
              <path d={lid.lash} fill="none" stroke="#1d0f0f" strokeWidth="4.5" strokeLinecap="round" />
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}
