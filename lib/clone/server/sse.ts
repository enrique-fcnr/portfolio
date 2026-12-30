import "server-only";

/** The JSON payloads of a server-sent event stream. */
export async function* events(response: Response): AsyncGenerator<Record<string, unknown>> {
  if (!response.body) return;
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      pending += value ?? "";
      const frames = pending.split(/\r?\n\r?\n/);
      pending = done ? "" : (frames.pop() ?? "");
      for (const frame of frames) {
        const data = frame
          .split(/\r?\n/)
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trim())
          .join("");
        if (data && data !== "[DONE]") yield JSON.parse(data);
      }
      if (done) return;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

/** Fails with the service and the status only: provider messages can repeat what was sent. */
export async function call(service: string, url: string, init: RequestInit): Promise<Response> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  if (response.ok) return response;
  await response.body?.cancel();
  throw new Error(`${service}: ${response.status}`);
}
