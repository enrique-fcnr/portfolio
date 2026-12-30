// Records the fixed lines of the clone once, so greeting a visitor costs nothing.
//   node --experimental-strip-types --env-file=.env.local scripts/clone-lines.mjs <path to ffmpeg> [en] [pt]
// Only the languages named are recorded; the others stay as they are in lib/clone/lines.ts.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const TEXTS = {
  en: {
    hello: "Hey! I'm Enrique's AI clone. Go ahead, ask me!",
    silence: "Oops, I didn't catch that. Try again?",
    bye: "You're out of questions! Now go talk to the real Enrique.",
  },
  pt: {
    hello: "Oi! Aqui é o clone do Enrique. Pode perguntar!",
    silence: "Opa, não te ouvi. Tenta de novo?",
    bye: "Acabaram as perguntas! Agora fala com o Enrique de verdade.",
  },
};
const [ffmpeg = "ffmpeg", ...wanted] = process.argv.slice(2);
const { LINES } = await import("../lib/clone/lines.ts");

for (const [lang, name, text] of wanted.flatMap((lang) => Object.entries(TEXTS[lang]).map(([name, text]) => [lang, name, text]))) {
  const response = await fetch("https://api.cartesia.ai/tts/sse", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.CARTESIA_API_KEY}`,
      "Cartesia-Version": "2026-08-14",
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      model_id: "sonic-3.6",
      transcript: text,
      voice: lang === "en" ? process.env.CARTESIA_VOICE_EN : process.env.CARTESIA_VOICE_PT,
      language: lang === "en" ? "en" : "pt-BR",
      generation_config: { speed: 1.1 },
      add_timestamps: true,
      output_format: { container: "raw", encoding: "pcm_s16le", sample_rate: 24000 },
    }),
  });
  if (!response.ok) throw new Error(`Cartesia: ${response.status}`);
  const audio = [];
  const times = [];
  for (const frame of (await response.text()).split(/\r?\n\r?\n/)) {
    const data = frame.split(/\r?\n/).find((line) => line.startsWith("data:"));
    if (!data) continue;
    const event = JSON.parse(data.slice(5));
    if (event.type === "chunk") audio.push(Buffer.from(event.data, "base64"));
    if (event.type === "timestamps")
      event.word_timestamps.start.forEach((start, i) =>
        times.push([start, event.word_timestamps.end[i]].map((time) => Math.round(time * 100) / 100)),
      );
  }
  if (times.length !== text.split(" ").length) throw new Error(`${name}: ${times.length} times`);
  const { status } = spawnSync(
    ffmpeg,
    ["-v", "error", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "-", "-b:a", "64k", `public/clone/${name}-${lang}.mp3`],
    { input: Buffer.concat(audio), stdio: ["pipe", "inherit", "inherit"] },
  );
  if (status !== 0) throw new Error("ffmpeg failed");
  LINES[lang][name] = { src: `/clone/${name}-${lang}.mp3`, text, times };
}
writeFileSync(
  "lib/clone/lines.ts",
  `// Written by scripts/clone-lines.mjs: change the texts there.
export type Line = { src: string; text: string; times: [number, number][] };

export const LINES: Record<"en" | "pt", Record<"hello" | "silence" | "bye", Line>> = {
${Object.entries(LINES)
  .map(([lang, lines]) => `  ${lang}: {\n${Object.entries(lines).map(([name, line]) => `    ${name}: ${JSON.stringify(line)},`).join("\n")}\n  },`)
  .join("\n")}
};
`,
);
