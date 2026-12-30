import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { MAX_AUDIO_BYTES, MAX_QUESTION_CHARS, type CloneError, type CloneEvent } from "@/lib/clone/limits";
import { cloneConfig, digest, sign, unsign, type CloneConfig } from "@/lib/clone/server/env";
import { instructions } from "@/lib/clone/server/knowledge";
import { isAbusive, reply, transcribe, type Exchange } from "@/lib/clone/server/openai";
import { quotaLeft, takeQuestion, type Who } from "@/lib/clone/server/quota";
import { en } from "@/lib/texts/en";
import { pt } from "@/lib/texts/pt";
import { isEnglish, sentences, speak, type Voice } from "@/lib/clone/server/speech";

export const maxDuration = 60;

const COOKIE = "clone_id";
// questions are spoken: the only texts accepted are the ones written on the page
const SUGGESTIONS = [...en.talk.suggestions, ...pt.talk.suggestions];
const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

const refuse = (code: CloneError, status: number, left?: number) =>
  Response.json({ t: "error", code, left } satisfies CloneEvent, { status, headers: HEADERS });

/** Provider and status only: never the question, the answer or a key. */
const log = (error: unknown) => console.error("clone:", error instanceof Error ? error.message : "unknown error");

/**
 * Who is asking. The cookie follows the browser when it changes network; the device (network and
 * browser together) is still the same after clearing cookies or opening a private window.
 * Both are only kept as keyed hashes, for a day, to count questions.
 */
function whoIs(request: NextRequest, visitor: string, secret: string): Who {
  const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  // one home gets a whole /64 of IPv6, so only that part says who it is
  const network = address.includes(":") ? address.split(":").slice(0, 4).join(":") : address;
  const browser = (request.headers.get("user-agent") ?? "").slice(0, 400);
  const hash = (value: string) => digest(value, secret).slice(0, 24);
  return { visitor, address: hash(`address:${network}`), device: hash(`device:${network} ${browser}`) };
}

/** Only this site may ask: another page cannot spend the credits through its visitors. */
function sameSite(request: NextRequest) {
  const origin = request.headers.get("origin");
  try {
    return !!origin && new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

function readMemory(token: string, secret: string): Exchange | null {
  try {
    const value = unsign(token, secret);
    const memory = value && JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    return memory && memory.until > Date.now() ? { question: memory.question, answer: memory.answer } : null;
  } catch {
    return null;
  }
}

const writeMemory = (exchange: Exchange, secret: string) =>
  sign(Buffer.from(JSON.stringify({ ...exchange, until: Date.now() + 3_600_000 })).toString("base64url"), secret);

/** Starts reading right away and keeps what arrives, so the next sentence is ready when its turn comes. */
function ahead<T>(source: AsyncIterable<T>): AsyncIterable<T> {
  const items: T[] = [];
  let state: "open" | "done" | { error: unknown } = "open";
  let wake = () => {};
  void (async () => {
    try {
      for await (const item of source) {
        items.push(item);
        wake();
      }
      state = "done";
    } catch (error) {
      state = { error };
    }
    wake();
  })();
  return {
    async *[Symbol.asyncIterator]() {
      for (let i = 0; ; ) {
        if (i < items.length) yield items[i++];
        else if (state === "done") return;
        else if (state !== "open") throw state.error;
        else await new Promise<void>((resolve) => (wake = resolve));
      }
    },
  };
}

export async function GET(request: NextRequest) {
  const config = cloneConfig();
  const visitor = config && unsign(request.cookies.get(COOKIE)?.value, config.secret);
  if (!config) return Response.json({ open: false, left: 0 }, { headers: HEADERS });
  try {
    return Response.json(await quotaLeft(whoIs(request, visitor || "new", config.secret)), { headers: HEADERS });
  } catch (error) {
    log(error);
    return Response.json({ open: false, left: 0 }, { headers: HEADERS });
  }
}

export async function POST(request: NextRequest) {
  if (!sameSite(request)) return refuse("invalid", 403);
  const config = cloneConfig();
  if (!config) return refuse("resting", 503);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_AUDIO_BYTES + 20_000) return refuse("invalid", 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return refuse("invalid", 400);
  }
  const audio = form.get("audio");
  const tapped = String(form.get("text") ?? "");
  const english = form.get("lang") !== "pt"; // the language of the page, for when the question leaves doubt
  if (audio instanceof File) {
    if (audio.size < 8_000 || audio.size > MAX_AUDIO_BYTES || audio.size % 2) return refuse("invalid", 400);
  } else if (!SUGGESTIONS.includes(tapped)) return refuse("invalid", 400);

  const visitor = unsign(request.cookies.get(COOKIE)?.value, config.secret) || randomUUID();
  const cookie = `${COOKIE}=${sign(visitor, config.secret)}; Path=/api/clone; Max-Age=2592000; HttpOnly; SameSite=Strict${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

  const ticket = await takeQuestion(whoIs(request, visitor, config.secret)).catch((error) => {
    log(error);
    return { ok: false as const, reason: "resting" as const };
  });
  if (!ticket.ok) return refuse(ticket.reason, ticket.reason === "limit" ? 429 : 503, 0);

  const previous = readMemory(String(form.get("memory") ?? ""), config.secret);
  const stop = new AbortController();
  request.signal.addEventListener("abort", () => stop.abort(), { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      let voiced = false;
      const send = (event: CloneEvent) => {
        if (stop.signal.aborted) return;
        if (event.t === "pcm") voiced = true;
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      const fail = async (code: CloneError, keepCount = false) => {
        // Nothing was heard, so the question goes back to the visitor. Hanging up does not count:
        // by then it was already paid for, and it would be a way to ask for ever.
        const back = !keepCount && !voiced && !stop.signal.aborted;
        if (back) await ticket.giveBack().catch(log);
        send({ t: "error", code, left: ticket.left + (back ? 1 : 0) });
      };
      try {
        const question = audio instanceof File ? await transcribe(config, audio, stop.signal) : tapped;
        if (question.replace(/[^\p{L}\d]/gu, "").length < 2) return await fail("silence");
        const heard = question.slice(0, MAX_QUESTION_CHARS);
        send({ t: "heard", text: heard, left: ticket.left });
        const result = await answer(config, heard, english, previous, send, stop.signal);
        if (!result) return await fail("refused", true);
        send({ t: "end", left: ticket.left, memory: writeMemory({ question: heard, answer: result }, config.secret) });
      } catch (error) {
        if (!stop.signal.aborted) log(error);
        await fail("failed");
      } finally {
        stop.abort();
        try {
          controller.close();
        } catch {
          // the visitor already hung up
        }
      }
    },
    cancel() {
      stop.abort();
    },
  });
  return new Response(stream, {
    headers: { ...HEADERS, "Content-Type": "application/x-ndjson; charset=utf-8", "Set-Cookie": cookie },
  });
}

/** Writes and speaks the answer at the same time. Returns null when the question should not be answered. */
async function answer(
  config: CloneConfig,
  question: string,
  english: boolean,
  previous: Exchange | null,
  send: (event: CloneEvent) => void,
  signal: AbortSignal,
): Promise<string | null> {
  const abusive = isAbusive(config, question, signal);
  abusive.catch(() => {}); // awaited below, before the first word is voiced
  const said: string[] = [];
  let turn: Promise<void> = Promise.resolve();

  for await (const text of sentences(reply(config, instructions(english, config.facts), question, previous, signal))) {
    if (!said.length && (await abusive)) return null;
    const i = said.push(text) - 1;
    english = isEnglish(text, english); // a sentence that could be both keeps the language of the one before
    const voice: AsyncIterable<Voice> = ahead(speak(config, text, english, signal));
    const before = turn;
    const language = english;
    turn = (async () => {
      await before;
      send({ t: "segment", i, text, english: language });
      for await (const part of voice) {
        if ("pcm" in part) send({ t: "pcm", i, data: part.pcm });
        else send({ t: "words", i, ...part });
      }
    })();
    turn.catch(() => {}); // awaited at the end
  }
  await turn;
  if (!said.length) throw new Error("OpenAI answer: empty");
  return said.join(" ");
}
