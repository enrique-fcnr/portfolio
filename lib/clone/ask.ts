import type { CloneEvent } from "./limits";

/** Sends one question and hands over each event of the answer as it arrives. */
export async function ask(
  question: { text: string } | { audio: Blob },
  lang: "en" | "pt",
  memory: string,
  onEvent: (event: CloneEvent) => void,
  signal: AbortSignal,
) {
  const form = new FormData();
  if ("text" in question) form.set("text", question.text);
  else form.set("audio", question.audio, "question");
  form.set("lang", lang);
  if (memory) form.set("memory", memory);
  const response = await fetch("/api/clone", { method: "POST", body: form, signal });
  if (!response.body) throw new Error("empty response");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  let finished = false;
  for (;;) {
    const { value, done } = await reader.read();
    pending += value ?? "";
    const lines = pending.split("\n");
    pending = done ? "" : (lines.pop() ?? "");
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as CloneEvent;
      finished ||= event.t === "end" || event.t === "error";
      onEvent(event);
    }
    if (done) break;
  }
  if (!finished) onEvent({ t: "error", code: "failed" });
}
