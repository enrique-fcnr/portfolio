"use client";

import { useEffect, useRef, useState } from "react";
import { CLONE_EYES, Eyes } from "@/components/eyes";
import { useLanguage } from "@/components/language";

/** How the face is right now. `open` and `brow` go from 0 to 1, `round` from -1 (as in "i") to 1 (as in "o"). */
export type Face = { open: number; round: number; brow: number };

// Everything is in pixels of public/boneco-clone.webp, with x counted from ORIGIN.
const { width: WIDTH, height: HEIGHT, origin: ORIGIN } = CLONE_EYES;

const VERTEX = `
attribute vec2 corner;
varying vec2 p;
void main() {
  p = vec2(corner.x, 1.0 - corner.y) * vec2(${WIDTH}.0, ${HEIGHT}.0) - vec2(${ORIGIN}.0, 0.0);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

// Pulls the drawn jaw down from the line between the lips and paints the inside of the mouth in the gap.
const FRAGMENT = `
precision highp float;
varying vec2 p;
uniform sampler2D picture;
uniform vec3 face; // open, round, brow

const float LEFT = 282.0;
const float RIGHT = 409.0;
const float MIDDLE = 345.5;

float bump(float x, float center, float spread) {
  float d = (x - center) / spread;
  return exp(-d * d);
}

void main() {
  float open = face.x;
  vec2 q = p;
  // "o" brings the corners of the mouth together, "i" pulls them apart
  q.x += (p.x - MIDDLE) * face.y * 0.2 * bump(p.x, MIDDLE, 92.0) * bump(p.y, 434.0, 40.0);

  float t = clamp((q.x - LEFT) / (RIGHT - LEFT), 0.0, 1.0);
  float arch = pow(4.0 * t * (1.0 - t), 0.8);
  float gap = open * (25.0 + 6.0 * face.y);
  float line = 418.4 + 4.0 * t * (1.0 - t) * 11.0;
  float top = line - 0.14 * gap * arch;
  float bottom = line + 0.86 * gap * arch;

  // the chin and the beard go down as one piece, the neck absorbs it
  float jaw = gap * 0.6 * (1.0 - smoothstep(48.0, 128.0, abs(p.x - MIDDLE)));
  float shift = mix(0.86 * gap * arch, jaw, smoothstep(bottom, bottom + 48.0, p.y));
  shift *= 1.0 - smoothstep(556.0, 640.0, p.y);
  float below = step(bottom, p.y);
  q.y -= shift * below;
  q.y += 0.14 * gap * arch * (1.0 - smoothstep(0.0, 20.0, top - p.y)) * step(p.y, top);
  // eyebrows
  q.y += face.z * 7.0 * bump(p.y, 256.0, 21.0) * smoothstep(208.0, 226.0, p.x) * (1.0 - smoothstep(466.0, 482.0, p.x));

  vec4 skin = texture2D(picture, (q + vec2(${ORIGIN}.0, 0.0)) / vec2(${WIDTH}.0, ${HEIGHT}.0));

  float height = max(bottom - top, 0.001);
  float depth = clamp((p.y - top) / height, 0.0, 1.0);
  vec3 inside = mix(vec3(0.13, 0.025, 0.035), vec3(0.30, 0.07, 0.08), depth);
  float tongue = smoothstep(0.5, 0.78, depth) * smoothstep(7.0, 16.0, height) * bump(p.x, MIDDLE, 36.0);
  inside = mix(inside, vec3(0.78, 0.33, 0.33), tongue);
  float teethEnd = min(0.36 * height, 8.0) * smoothstep(0.02, 0.3, arch);
  float teeth = (1.0 - smoothstep(teethEnd - 1.4, teethEnd + 0.6, p.y - top)) * smoothstep(4.0, 9.0, height) * smoothstep(0.1, 0.34, arch);
  inside = mix(inside, vec3(0.95, 0.92, 0.89) * (0.72 + 0.28 * arch), teeth);
  inside *= 0.62 + 0.38 * smoothstep(0.0, 5.0, p.y - top);

  float mouth = smoothstep(-0.9, 0.9, p.y - top) * (1.0 - smoothstep(-0.9, 0.9, p.y - bottom));
  mouth *= smoothstep(0.5, 2.0, height);
  gl_FragColor = mix(skin, vec4(inside, 1.0), mouth * skin.a);
}`;

/** Returns a function that draws one frame, or null when WebGL is not available. */
function painter(canvas: HTMLCanvasElement, picture: HTMLImageElement) {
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
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, "corner"), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  const uniform = gl.getUniformLocation(program, "face");
  return {
    draw({ open, round, brow }: Face) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform3f(uniform, open, round, brow);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    release: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}

/**
 * The character seen from the front, with a mouth that moves. `face` is read on every frame while
 * `awake`. Without WebGL the picture simply stays still.
 */
export function TalkingHead({
  face,
  awake,
  gaze = null,
  className = "",
}: {
  face: () => Face;
  awake: boolean;
  gaze?: { x: number; y: number } | null;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pictureRef = useRef<HTMLImageElement>(null);
  const paint = useRef<ReturnType<typeof painter>>(null);
  const [ready, setReady] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    if (!awake || paint.current) return;
    const canvas = canvasRef.current;
    const picture = pictureRef.current;
    if (!canvas || !picture) return;
    let gone = false;
    picture
      .decode()
      .then(() => {
        if (gone) return;
        const box = canvas.getBoundingClientRect();
        const width = Math.min(2 * WIDTH, Math.round(box.width * Math.min(devicePixelRatio, 2)));
        canvas.width = width;
        canvas.height = Math.round((width * HEIGHT) / WIDTH);
        paint.current = painter(canvas, picture);
        paint.current?.draw({ open: 0, round: 0, brow: 0 });
        setReady(!!paint.current);
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [awake]);

  useEffect(
    () => () => {
      paint.current?.release();
      paint.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!awake || !ready) return;
    let frame = 0;
    const now: Face = { open: 0, round: 0, brow: 0 };
    let last = "";
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const to = face();
      // opens faster than it closes, like a real jaw
      now.open += (to.open - now.open) * (to.open > now.open ? 0.5 : 0.32);
      now.round += (to.round - now.round) * 0.25;
      now.brow += (to.brow - now.brow) * 0.12;
      const key = `${now.open.toFixed(2)} ${now.round.toFixed(2)} ${now.brow.toFixed(2)}`;
      if (key === last) return;
      last = key;
      paint.current?.draw(now);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [awake, ready, face]);

  return (
    <div className={`pointer-events-none ${className}`} style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={pictureRef}
        src="/boneco-clone.webp"
        alt={t.talk.picture}
        width={WIDTH}
        height={HEIGHT}
        loading="lazy"
        className={`absolute inset-0 size-full ${ready ? "opacity-0" : ""}`}
      />
      <canvas ref={canvasRef} aria-hidden="true" className={`absolute inset-0 size-full ${ready ? "" : "opacity-0"}`} />
      <Eyes drawing={CLONE_EYES} gaze={gaze} />
    </div>
  );
}
