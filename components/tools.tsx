"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/language";
import { toolsOf } from "@/lib/content";

const COLORS = ["bg-cobalt text-white", "bg-ink text-white", "bg-white text-ink"];

/**
 * The tools are a normal wrapped list until the section is on screen. Then each
 * one becomes a physical block that falls and can be thrown around.
 */
export function Tools() {
  const { t } = useLanguage();
  const boxRef = useRef<HTMLUListElement>(null);
  const [falling, setFalling] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let disposed = false;
    let stop = () => {};

    const start = async () => {
      const { Engine, Bodies, Body, Composite, Constraint } = (await import("matter-js")).default;
      if (disposed) return;

      const chips = [...box.children] as HTMLElement[];
      const sizes = chips.map((chip) => ({ w: chip.offsetWidth, h: chip.offsetHeight }));
      let width = box.clientWidth;
      const height = box.clientHeight;
      const engine = Engine.create({ enableSleeping: true });
      const still = { isStatic: true };
      const floor = Bodies.rectangle(width / 2, height + 50, 6000, 100, still);
      const left = Bodies.rectangle(-50, height / 2, 100, height * 6, still);
      const right = Bodies.rectangle(width + 50, height / 2, 100, height * 6, still);
      const bodies = sizes.map(({ w, h }, i) =>
        Bodies.rectangle(
          w / 2 + 10 + Math.random() * Math.max(1, width - w - 20),
          -60 - i * 52,
          w,
          h,
          {
            chamfer: { radius: h / 2 - 1 },
            angle: (Math.random() - 0.5) * 0.9,
            restitution: 0.35,
            friction: 0.4,
          },
        ),
      );
      Composite.add(engine.world, [floor, left, right, ...bodies]);

      let frame = 0;
      let visible = false;
      let last = 0;
      const tick = (time: number) => {
        // the first frame can carry a time from before `last`: never step backwards
        Engine.update(engine, Math.max(4, Math.min(time - last, 1000 / 60)));
        last = time;
        bodies.forEach((body, i) => {
          const { w, h } = sizes[i];
          // a hard throw can tunnel through a wall: bring the block back in
          if (body.position.y > height + 80 || body.position.x < -80 || body.position.x > width + 80) {
            Body.setPosition(body, { x: width / 2, y: -60 });
            Body.setVelocity(body, { x: 0, y: 0 });
          }
          chips[i].style.transform = `translate(${body.position.x - w / 2}px, ${body.position.y - h / 2}px) rotate(${body.angle}rad)`;
        });
        frame = visible ? requestAnimationFrame(tick) : 0;
      };
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !frame) {
          last = performance.now();
          frame = requestAnimationFrame(tick);
        }
      });

      let grip: Matter.Constraint | null = null;
      const point = (event: PointerEvent) => {
        const rect = box.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
      };
      const awake = () => bodies.forEach((body) => { body.isSleeping = false; });
      const onDown = (event: PointerEvent) => {
        const chip = (event.target as HTMLElement).closest("li");
        const body = chip && bodies[chips.indexOf(chip)];
        if (!body) return;
        awake();
        if (event.pointerType === "touch") {
          // a finger needs to keep scrolling the page, so a touch makes the block jump
          Body.setVelocity(body, { x: (Math.random() - 0.5) * 12, y: -15 });
          Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.3);
          return;
        }
        event.preventDefault();
        const at = point(event);
        grip = Constraint.create({
          pointA: at,
          bodyB: body,
          pointB: { x: at.x - body.position.x, y: at.y - body.position.y },
          stiffness: 0.12,
          damping: 0.1,
          length: 0,
        });
        Composite.add(engine.world, grip);
      };
      const onMove = (event: PointerEvent) => {
        if (!grip) return;
        awake();
        grip.pointA = point(event);
      };
      const onUp = () => {
        if (!grip) return;
        Composite.remove(engine.world, grip);
        grip = null;
      };
      const resize = new ResizeObserver(() => {
        if (box.clientWidth === width) return;
        width = box.clientWidth;
        Body.setPosition(right, { x: width + 50, y: height / 2 });
        bodies.forEach((body, i) => {
          const limit = width - sizes[i].w / 2;
          if (body.position.x > limit) Body.setPosition(body, { x: limit, y: body.position.y });
        });
        awake();
      });

      setFalling(true);
      observer.observe(box);
      resize.observe(box);
      box.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      stop = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        resize.disconnect();
        box.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        Composite.clear(engine.world, false);
        Engine.clear(engine);
      };
    };

    const enter = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        enter.disconnect();
        void start();
      },
      { threshold: 0.35 },
    );
    enter.observe(box);
    return () => {
      disposed = true;
      enter.disconnect();
      stop();
    };
  }, []);

  return (
    <section aria-labelledby="tools-title" className="relative overflow-hidden bg-mist">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 px-5 pt-16 wide:px-10 wide:pt-20">
        <h2 id="tools-title" className="display text-[clamp(2.2rem,8.6vw,9rem)] text-cobalt">
          {t.tools.title}
        </h2>
        <p className="mt-4 max-w-[34ch] text-lg leading-normal">
          {t.tools.text}
          <span className="motion-reduce:hidden"> {t.tools.play}</span>
        </p>
      </div>
      <ul
        ref={boxRef}
        className={`relative h-[max(100svh,840px)] w-full motion-reduce:h-auto motion-reduce:min-h-[88svh] motion-reduce:pt-56 wide:h-[max(88svh,620px)] wide:motion-reduce:pt-72 ${
          falling ? "select-none" : "flex flex-wrap content-end justify-center gap-2 px-5 wide:gap-3 pb-10"
        }`}
      >
        {toolsOf(t).map((tool, i) => (
          <li
            key={tool}
            className={`w-max whitespace-nowrap rounded-full px-[1.2em] py-[0.62em] text-[clamp(0.98rem,1.9vw,1.75rem)] font-bold leading-none ${COLORS[i % 3]} ${
              falling ? "absolute left-0 top-0 cursor-grab will-change-transform active:cursor-grabbing" : ""
            }`}
          >
            {tool}
          </li>
        ))}
      </ul>
    </section>
  );
}
