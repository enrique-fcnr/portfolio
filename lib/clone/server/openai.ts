import "server-only";
import { AUDIO_RATE } from "@/lib/clone/limits";
import type { CloneConfig } from "./env";
import { call, events } from "./sse";

const limit = (signal: AbortSignal, seconds: number) =>
  AbortSignal.any([signal, AbortSignal.timeout(seconds * 1000)]);

// names the transcription would otherwise spell its own way
const NAMES = ["Enrique", "talk2urself", "Cortex", "Contto", "ONGSave", "Menux", "Alertaê", "ShiftLabs", "FIAP", "Up Forces"];

/** The header that makes raw sound a WAV file. Written here, so its length cannot be made up. */
function wavHeader(bytes: number) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + bytes, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(AUDIO_RATE, 24);
  header.writeUInt32LE(AUDIO_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(bytes, 40);
  return header;
}

export async function transcribe(config: CloneConfig, audio: File, signal: AbortSignal): Promise<string> {
  const form = new FormData();
  form.set("file", new File([wavHeader(audio.size), audio], "question.wav", { type: "audio/wav" }));
  form.set("model", "gpt-transcribe");
  form.set("response_format", "json");
  form.append("languages[]", "pt");
  form.append("languages[]", "en");
  form.set(
    "prompt",
    "Pergunta curta de um visitante do portfólio do Enrique, em português brasileiro ou em inglês. Transcrever no idioma falado, sem traduzir. Os termos sugeridos são só pistas: não incluir se não forem falados.",
  );
  for (const name of NAMES) form.append("keywords[]", name);
  const response = await call("OpenAI transcription", `${config.openaiUrl}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.openaiKey}` },
    body: form,
    signal: limit(signal, 20),
  });
  const { text } = (await response.json()) as { text?: unknown };
  return typeof text === "string" ? text.trim() : "";
}

/** Free check for hate, threats, sexual content and the like. */
export async function isAbusive(config: CloneConfig, text: string, signal: AbortSignal): Promise<boolean> {
  const response = await call("OpenAI moderation", `${config.openaiUrl}/moderations`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.openaiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "omni-moderation-latest", input: text }),
    signal: limit(signal, 8),
  });
  const { results } = (await response.json()) as { results?: { flagged?: boolean }[] };
  return results?.[0]?.flagged !== false;
}

export type Exchange = { question: string; answer: string };

/** The answer, piece by piece, as the model writes it. */
export async function* reply(
  config: CloneConfig,
  instructions: string,
  question: string,
  previous: Exchange | null,
  signal: AbortSignal,
): AsyncGenerator<string> {
  const response = await call("OpenAI answer", `${config.openaiUrl}/responses`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.openaiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: config.model,
      instructions,
      input: [
        ...(previous
          ? [
              { role: "user", content: previous.question },
              { role: "assistant", content: previous.answer },
            ]
          : []),
        { role: "user", content: question },
      ],
      store: false,
      stream: true,
      reasoning: { effort: "none" },
      max_output_tokens: 220,
    }),
    signal: limit(signal, 30),
  });
  for await (const event of events(response)) {
    if (event.type === "response.output_text.delta" && typeof event.delta === "string") yield event.delta;
    else if (event.type === "error" || event.type === "response.failed") throw new Error("OpenAI answer: failed");
  }
}
