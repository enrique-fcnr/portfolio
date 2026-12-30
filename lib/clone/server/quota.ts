import "server-only";
import { QUESTIONS } from "@/lib/clone/limits";

// Ceilings that hold even if someone clears cookies or changes network. With answers of at
// most 340 characters, a full month costs up to 85 thousand Cartesia credits.
const PER_ADDRESS = 6; // several people can share one address (offices, mobile networks)
const PER_DAY = 40;
const PER_MONTH = 250;
// Tries also count what was given back, such as silence, because listening to it has a cost too.
const TRIES_PER_ADDRESS = 15;
const TRIES_PER_DAY = 100;

const DAY = 86_400;

type Command = [string, ...string[]];
type Store = (commands: Command[]) => Promise<unknown[]>;

/** Runs all commands as one transaction on a Redis with a REST address (Upstash). */
function redis(url: string, token: string): Store {
  return async (commands) => {
    const response = await fetch(`${url.replace(/\/$/, "")}/multi-exec`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    const body: unknown = await response.json();
    if (!response.ok || !Array.isArray(body)) throw new Error(`quota store: ${response.status}`);
    return body.map((item: { result?: unknown; error?: string }) => {
      if (item.error) throw new Error("quota store: command refused");
      return item.result;
    });
  };
}

// Development only: it forgets everything when the server restarts.
const local = globalThis as typeof globalThis & { cloneCounters?: Map<string, { value: number; until: number }> };
const memory: Store = async (commands) => {
  const counters = (local.cloneCounters ??= new Map());
  return commands.map(([name, key, ...rest]) => {
    const found = counters.get(key);
    const live = found && found.until > Date.now() ? found : undefined;
    if (name === "GET") return live ? String(live.value) : null;
    if (name === "SET") {
      if (live) return null;
      counters.set(key, { value: 0, until: Date.now() + Number(rest[2]) * 1000 });
      return "OK";
    }
    const entry = live ?? { value: 0, until: Date.now() + DAY * 1000 };
    entry.value += name === "INCR" ? 1 : -1;
    counters.set(key, entry);
    return entry.value;
  });
};

/** In production the limits need a real database: without one there is no quota, and no clone. */
function store(): Store | null {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return redis(url, token);
  return process.env.NODE_ENV === "production" ? null : memory;
}

/** Three ways to recognise the same person, all needed: each one alone is easy to change. */
export type Who = { visitor: string; device: string; address: string };

function countersOf({ visitor, device, address }: Who) {
  const today = new Date().toISOString().slice(0, 10);
  return [
    { key: `clone:visitor:${visitor}`, max: QUESTIONS, ttl: DAY, reason: "limit", tries: false },
    { key: `clone:device:${device}`, max: QUESTIONS, ttl: DAY, reason: "limit", tries: false },
    { key: `clone:address:${address}`, max: PER_ADDRESS, ttl: DAY, reason: "limit", tries: false },
    { key: `clone:tries:${address}`, max: TRIES_PER_ADDRESS, ttl: DAY, reason: "limit", tries: true },
    { key: `clone:day:${today}`, max: PER_DAY, ttl: 2 * DAY, reason: "resting", tries: false },
    { key: `clone:month:${today.slice(0, 7)}`, max: PER_MONTH, ttl: 32 * DAY, reason: "resting", tries: false },
    { key: `clone:tries-day:${today}`, max: TRIES_PER_DAY, ttl: 2 * DAY, reason: "resting", tries: true },
  ] as const;
}
type Counter = ReturnType<typeof countersOf>[number];

const add = (counters: readonly Counter[], step: "INCR" | "DECR") =>
  counters.flatMap(({ key, ttl }): Command[] => [
    ["SET", key, "0", "EX", String(ttl), "NX"], // starts the clock only if there is none
    [step, key],
  ]);

const lowest = (counters: readonly Counter[], used: number[]) =>
  Math.max(0, Math.min(QUESTIONS, ...counters.map(({ max, reason }, i) => (reason === "limit" ? max - used[i] : QUESTIONS))));

export async function quotaLeft(who: Who): Promise<{ open: boolean; left: number }> {
  const run = store();
  if (!run) return { open: false, left: 0 };
  const counters = countersOf(who);
  const used = (await run(counters.map(({ key }) => ["GET", key]))).map((value) => Number(value ?? 0));
  return {
    open: counters.every(({ max, reason }, i) => reason === "limit" || used[i] < max),
    left: lowest(counters, used),
  };
}

export type Ticket =
  | { ok: true; left: number; giveBack: () => Promise<void> }
  | { ok: false; reason: "limit" | "resting" };

/** Counts the question before anything is spent. Counting first means two requests at once cannot both slip through. */
export async function takeQuestion(who: Who): Promise<Ticket> {
  const run = store();
  if (!run) return { ok: false, reason: "resting" };
  const counters = countersOf(who);
  const results = await run(add(counters, "INCR"));
  const used = counters.map((_, i) => Number(results[i * 2 + 1]));
  if (used.some((count) => !Number.isFinite(count))) throw new Error("quota store: unexpected answer");
  const broken = counters.find(({ max }, i) => used[i] > max);
  if (broken) {
    // refused at the door, so nothing was spent: insisting must not use up what is shared by everyone
    await run(add(counters.filter(({ tries, reason }) => !tries || reason === "resting"), "DECR"));
    return { ok: false, reason: broken.reason };
  }
  return {
    ok: true,
    left: lowest(counters, used),
    giveBack: async () => {
      await run(add(counters.filter(({ tries }) => !tries), "DECR"));
    },
  };
}
