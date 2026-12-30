import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Read only on the server. Never give any of these the NEXT_PUBLIC_ prefix.
const read = (name: string) => process.env[name]?.trim() || undefined;

export type CloneConfig = {
  openaiKey: string;
  openaiUrl: string;
  model: string;
  cartesiaKey: string;
  cartesiaUrl: string;
  voicePt: string;
  voiceEn: string;
  secret: string;
  facts?: string;
};

/** Everything the clone needs, or null while something is missing or it is paused. */
export function cloneConfig(): CloneConfig | null {
  const openaiKey = read("OPENAI_API_KEY");
  const cartesiaKey = read("CARTESIA_API_KEY");
  const voicePt = read("CARTESIA_VOICE_PT");
  const secret = read("CLONE_SECRET");
  if (!openaiKey || !cartesiaKey || !voicePt || !secret || read("CLONE_PAUSED") === "1") return null;
  return {
    openaiKey,
    openaiUrl: read("OPENAI_BASE_URL") ?? "https://api.openai.com/v1",
    model: read("CLONE_MODEL") ?? "gpt-6-luna",
    cartesiaKey,
    cartesiaUrl: read("CARTESIA_BASE_URL") ?? "https://api.cartesia.ai",
    voicePt,
    voiceEn: read("CARTESIA_VOICE_EN") ?? voicePt,
    secret,
    facts: read("CLONE_FACTS"),
  };
}

export const digest = (value: string, secret: string) =>
  createHmac("sha256", secret).update(value).digest("base64url");

/** `value.signature`: the visitor can carry it, but not change it. */
export const sign = (value: string, secret: string) => `${value}.${digest(value, secret)}`;

export function unsign(signed: string | undefined, secret: string): string | null {
  const cut = signed?.lastIndexOf(".") ?? -1;
  if (!signed || cut < 1) return null;
  const value = signed.slice(0, cut);
  const given = Buffer.from(signed.slice(cut + 1));
  const right = Buffer.from(digest(value, secret));
  return given.length === right.length && timingSafeEqual(given, right) ? value : null;
}
