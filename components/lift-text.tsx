"use client";

import { useState, type CSSProperties } from "react";

/** Big word whose letters rise under the pointer, with the neighbours following a little. */
export function LiftText({ text, wave = false }: { text: string; wave?: boolean }) {
  const [active, setActive] = useState<number | null>(null);

  return (
    <span
      aria-hidden="true"
      className={`whitespace-nowrap ${wave ? "wave" : ""}`}
      onPointerLeave={() => setActive(null)}
    >
      {[...text].map((letter, i) => (
        <span
          key={i}
          className="letter"
          data-lift={active === null ? 0 : Math.max(0, 2 - Math.abs(i - active))}
          style={{ "--i": i } as CSSProperties}
          onPointerEnter={() => setActive(i)}
        >
          <span>{letter}</span>
        </span>
      ))}
    </span>
  );
}
