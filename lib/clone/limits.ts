// Shared by the page and the server. The server is the one that enforces them.
export const QUESTIONS = 2; // per visitor, every 24 hours
export const MAX_QUESTION_CHARS = 400; // of what was heard; the rest is dropped
export const MAX_RECORDING_SECONDS = 15;
// The recording travels as raw sound (16-bit mono), so its size says exactly how long it is.
export const AUDIO_RATE = 16_000;
export const MAX_AUDIO_BYTES = AUDIO_RATE * 2 * (MAX_RECORDING_SECONDS + 1);

/** What the server sends while it answers: one JSON object per line. */
export type CloneEvent =
  | { t: "heard"; text: string; left: number }
  | { t: "segment"; i: number; text: string; english: boolean }
  // when each word of the segment is said, in seconds from its start
  | { t: "words"; i: number; from: number; times: [number, number][] }
  | { t: "pcm"; i: number; data: string } // base64, 16-bit mono, 24 kHz
  | { t: "end"; left: number; memory: string }
  | { t: "error"; code: CloneError; left?: number };

export type CloneError = "silence" | "refused" | "limit" | "resting" | "invalid" | "failed";
