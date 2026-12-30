import "server-only";
import type { CloneConfig } from "./env";
import { call, events } from "./sse";

const MAX_ANSWER_CHARS = 340; // the hard stop on what is ever sent to the voice

const clean = (text: string) => text.replace(/[*_#`[\]]/g, "").replace(/\s+/g, " ").trim();

function sentenceEnd(text: string, min: number): number {
  for (const match of text.matchAll(/[.!?…]+["'”’)]*(?=\s)/g)) {
    const end = match.index + match[0].length;
    if (end >= min) return end;
  }
  return -1;
}

/** Whole sentences as soon as they are written, until the answer reaches its limit. */
export async function* sentences(pieces: AsyncIterable<string>): AsyncGenerator<string> {
  let pending = "";
  let used = 0;
  // cuts at a word when even the first sentence is too long
  const fit = (text: string) =>
    used + text.length <= MAX_ANSWER_CHARS
      ? text
      : used === 0
        ? `${text.slice(0, MAX_ANSWER_CHARS - 1).replace(/\s\S*$/, "")}…`
        : "";
  for await (const piece of pieces) {
    pending += piece;
    for (;;) {
      // a short first sentence starts the voice sooner; the next ones keep its flow
      const end = sentenceEnd(pending, used ? 50 : 16);
      if (end < 0) break;
      const text = fit(clean(pending.slice(0, end)));
      if (!text) return;
      pending = pending.slice(end);
      used += text.length;
      yield text;
    }
    if (pending.length > MAX_ANSWER_CHARS * 2) break;
  }
  const rest = clean(pending);
  const text = rest && fit(rest);
  if (text) yield text;
}

const ENGLISH = /\b(the|and|is|are|was|i|you|to|of|it|that|this|what|with|for|my|your|have|did|how|why|who|in|on|at)\b/gi;
// without the words that English also has: "a", "as", "do", "no"
const PORTUGUESE = /[ãõçêâáéíóú]|\b(de|que|não|eu|você|pra|para|com|uma?|os?|meu|minha|por|mais|como|em|na|da|dos|das|foi)\b/gi;
export function isEnglish(text: string, doubt: boolean) {
  const lead = (text.match(ENGLISH)?.length ?? 0) - (text.match(PORTUGUESE)?.length ?? 0);
  return lead === 0 ? doubt : lead > 0;
}

// how the voice should read names that are not spelled the way they sound
const SPOKEN: Record<string, string> = {
  talk2urself: "talk to yourself",
  contto: "Conto",
  ongsave: "ONG Save",
  fastapi: "Fast A P I",
  pgvector: "P G vector",
};
const spoken = (word: string) =>
  word.replace(/[\p{L}\d]+/gu, (part) => SPOKEN[part.toLowerCase()] ?? part);

export type Voice = { pcm: string } | { from: number; times: [number, number][] };

/** The sentence in the cloned voice: audio as it is generated, and when each written word is said. */
export async function* speak(
  config: CloneConfig,
  text: string,
  english: boolean,
  signal: AbortSignal,
): AsyncGenerator<Voice> {
  const words = text.split(" ").map(spoken);
  const say = (voice: string) =>
    call("Cartesia", `${config.cartesiaUrl}/tts/sse`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.cartesiaKey}`,
        "Cartesia-Version": "2026-08-14",
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        model_id: "sonic-3.6",
        transcript: words.join(" "),
        voice,
        language: english ? "en" : "pt-BR",
        generation_config: { speed: 1.1 },
        add_timestamps: true,
        output_format: { container: "raw", encoding: "pcm_s16le", sample_rate: 24000 },
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
    });
  const response = await (english && config.voiceEn !== config.voicePt
    ? say(config.voiceEn).catch(() => say(config.voicePt)) // talk2urself can replace the English voice
    : say(config.voicePt));

  // one written word can be said as several ("talk2urself"): group the times back
  const sizes = words.map((word) => word.split(" ").length);
  const said: [number, number][] = [];
  let word = 0;
  let first = 0;
  let finished = false;
  for await (const event of events(response)) {
    if (event.type === "chunk" && typeof event.data === "string") yield { pcm: event.data };
    else if (event.type === "timestamps") {
      const timing = event.word_timestamps as { start?: number[]; end?: number[] } | undefined;
      timing?.start?.forEach((start, i) => said.push([start, timing.end?.[i] ?? start]));
      const from = word;
      const times: [number, number][] = [];
      while (word < sizes.length && first + sizes[word] <= said.length) {
        times.push([said[first][0], said[first + sizes[word] - 1][1]]);
        first += sizes[word++];
      }
      if (times.length) yield { from, times };
    } else if (event.type === "done") finished = true;
    else if (event.type === "error") break;
  }
  if (!finished) throw new Error("Cartesia: interrupted");
}
