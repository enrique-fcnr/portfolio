"use client";

import { useEffect, useRef, type RefObject } from "react";
import { CLONE_EYES } from "@/components/eyes";

export type FieldMode = "calm" | "hearing" | "thinking" | "speaking";

// Positions are in pixels of public/boneco-clone.webp, even for the dots far outside of it.
const { width: WIDTH } = CLONE_EYES;
const MIDDLE = WIDTH / 2;
const ROWS = 15;
const MEMORY = 64; // how many moments of sound are on the screen at once

const VERTEX = `
precision highp float;
attribute vec3 spot;  // distance from the middle, row from -1 (far) to 1 (near), and a random number
uniform vec2 size;    // of the canvas, in CSS pixels
uniform vec3 head;    // left, top, and how many CSS pixels one pixel of the picture has
uniform vec3 pointer; // x, y, strength
uniform float time;
uniform float density;
uniform float hearing;
uniform float sound[${MEMORY}];
varying vec4 colour;
varying float width;

const vec3 COBALT = vec3(0.184, 0.357, 1.0);
const vec3 INK = vec3(0.047, 0.071, 0.188);
const vec3 PALE = vec3(0.56, 0.67, 1.0);

void main() {
  float x = spot.x;
  float row = spot.y;
  float away = sqrt(x * x + 8100.0); // from the middle, without a sharp turn there
  float d = away / 345.0;
  // his voice leaves him and goes to the edges; the visitor's comes from the edges to him
  float edge = size.x * 0.5 / head.z / 345.0;
  float age = clamp(mix(d - 0.25, edge - d, step(0.5, hearing)) * 17.0, 0.0, ${MEMORY - 2}.0);
  int moment = int(age);
  float loud = mix(sound[moment], sound[moment + 1], fract(age));

  // one cloth of dots from edge to edge: it passes low in front of him and rises at the sides
  float side = smoothstep(0.7, 2.7, d);
  float y = mix(872.0, 760.0, side) + row * mix(96.0, 118.0, side);
  float swing = sin(away * 0.0125 - time * 2.3 + row * 0.9) * 0.72
              + sin(away * 0.0290 - time * 3.7 + row * 2.1) * 0.34
              + sin(x * 0.0060 + time * 0.9 + row * 1.4) * 0.30;
  float move = (swing - 0.42 * loud) * (17.0 + 200.0 * loud) * mix(0.5, 1.0, smoothstep(0.5, 1.7, d));
  // free to rise, but it never goes down into the words below
  float room = 985.0 - y;
  y += move > 0.0 ? room * (1.0 - exp(-move / room)) : move;

  float radius = (3.1 + 1.0 * row + 3.4 * loud) * mix(1.0, 0.9, side);
  vec3 paint = mix(spot.z > 0.82 ? PALE : COBALT, INK, hearing);
  // over the dark sweatshirt the dots light up
  float over = (1.0 - smoothstep(250.0, 400.0, abs(x))) * (1.0 - smoothstep(820.0, 960.0, y));
  paint = mix(paint, vec3(0.72, 0.80, 1.0), over);

  vec2 place = head.xy + vec2(${MIDDLE}.0 + x, y) * head.z;
  vec2 gone = place - pointer.xy;
  float close = 1.0 - smoothstep(0.0, 130.0, length(gone));
  place += normalize(gone + 0.001) * close * close * 50.0 * pointer.z;

  width = 2.0 * radius * head.z * density;
  colour = vec4(paint, 1.0);
  gl_PointSize = width + 1.0;
  gl_Position = vec4(place / size * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

const FRAGMENT = `
precision mediump float;
varying vec4 colour;
varying float width;
void main() {
  float far = length(gl_PointCoord - 0.5) * (width + 1.0);
  gl_FragColor = colour * clamp(width * 0.5 - far + 0.5, 0.0, 1.0);
}`;

function dots() {
  const numbers: number[] = [];
  for (let i = 0; i < ROWS; i++)
    for (let far = 5, gap = 10; far < 2700; far += gap, gap = Math.min(17, gap + 0.08))
      for (const side of [-1, 1]) numbers.push(side * far, (i / (ROWS - 1)) * 2 - 1, Math.random());
  return new Float32Array(numbers);
}

function painter(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.error(gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  const numbers = dots();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, numbers, gl.STATIC_DRAW);
  const spot = gl.getAttribLocation(program, "spot");
  gl.enableVertexAttribArray(spot);
  gl.vertexAttribPointer(spot, 3, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const [size, head, pointer, sound, time, density, hearing] = ["size", "head", "pointer", "sound", "time", "density", "hearing"].map(
    (name) => gl.getUniformLocation(program, name),
  );
  return {
    draw(now: { size: number[]; head: number[]; pointer: number[]; sound: Float32Array; time: number; density: number; hearing: number }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2fv(size, now.size);
      gl.uniform3fv(head, now.head);
      gl.uniform3fv(pointer, now.pointer);
      gl.uniform1fv(sound, now.sound);
      gl.uniform1f(time, now.time);
      gl.uniform1f(density, now.density);
      gl.uniform1f(hearing, now.hearing);
      gl.drawArrays(gl.POINTS, 0, numbers.length / 3);
    },
    release: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}

type State = { paint: ReturnType<typeof painter>; time: number; hearing: number; sound: Float32Array };

/** A cloth of dots that fills its parent and swings with the sound, passing in front of the picture in `head`. */
export function VoiceField({
  head,
  level,
  mode,
  awake,
  still,
}: {
  head: RefObject<HTMLElement | null>;
  level: RefObject<number>;
  mode: FieldMode;
  awake: boolean;
  still: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef(mode);
  useEffect(() => {
    live.current = mode;
  }, [mode]);
  const kept = useRef<State | null>(null);

  useEffect(
    () => () => {
      kept.current?.paint?.release();
      kept.current = null;
    },
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!awake || !canvas) return;
    const state = (kept.current ??= { paint: painter(canvas), time: 0, hearing: 0, sound: new Float32Array(MEMORY) });
    if (!state.paint) return;
    let frame = 0;
    let before = 0;
    let owed = 0;
    const pointer = { x: 0, y: 0, strength: 0, wanted: 0 };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.wanted = 1;
    };

    const tick = (now: number) => {
      const him = head.current;
      if (!him) return;
      if (!still) frame = requestAnimationFrame(tick);
      const passed = Math.min(0.05, (now - (before || now)) / 1000);
      before = now;
      state.time += passed;
      state.hearing += ((live.current === "hearing" ? 1 : 0) - state.hearing) * Math.min(1, passed * 9);
      pointer.strength += (pointer.wanted - pointer.strength) * Math.min(1, passed * 6);
      // while he thinks there is no sound, so regular rings leave him
      const loudness = live.current === "thinking" ? 0.42 * Math.max(0, Math.sin(state.time * 5.2)) ** 3 : (level.current ?? 0);
      for (owed += passed; owed > 1 / 60; owed -= 1 / 60) {
        state.sound.copyWithin(1, 0);
        state.sound[0] += (loudness - state.sound[0]) * 0.45;
      }

      const box = canvas.getBoundingClientRect();
      const his = him.getBoundingClientRect();
      const density = Math.min(devicePixelRatio, 2);
      const width = Math.round(box.width * density);
      const height = Math.round(box.height * density);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      state.paint?.draw({
        size: [box.width, box.height],
        head: [his.left - box.left, his.top - box.top, his.width / WIDTH],
        pointer: [pointer.x - box.left, pointer.y - box.top, pointer.strength],
        sound: state.sound,
        time: state.time,
        density,
        hearing: state.hearing,
      });
    };

    frame = requestAnimationFrame(tick);
    const redraw = new ResizeObserver(() => still && requestAnimationFrame(tick));
    redraw.observe(canvas);
    if (!still) window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      redraw.disconnect();
      window.removeEventListener("pointermove", onPointer);
    };
  }, [awake, still, head, level]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />;
}
