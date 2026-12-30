import type { CloneEvent } from "./limits";
import type { Line } from "./lines";

const RATE = 24_000;

type Segment = {
  text: string;
  times: [number, number][];
  startAt: number | null; // on the audio clock
  endAt: number;
  sources: AudioBufferSourceNode[];
};

/** What is being heard at this moment. `word` is the index in the segment, `inWord` how far into it (0 to 1). */
export type Playing = { segment: number; text: string; word: number; inWord: number; over: boolean };

/** Plays the answer while it is still being generated, and says which word is being heard. */
export function createPlayer() {
  let context: AudioContext | undefined;
  let meter: AnalyserNode | undefined;
  let samples = new Float32Array(512);
  let segments: Segment[] = [];
  let complete = false; // nothing else is coming
  let peak = 0.08;
  let run = 0;

  /** Must be called inside a tap: browsers only let sound start after one. */
  function unlock() {
    if (!context) {
      context = new AudioContext({ latencyHint: "interactive" });
      meter = context.createAnalyser();
      meter.fftSize = 512;
      samples = new Float32Array(meter.fftSize);
      meter.connect(context.destination);
    }
    void context.resume().catch(() => {});
  }

  function stop() {
    run++;
    for (const { sources } of segments) for (const source of sources) source.stop();
    segments = [];
    complete = false;
  }

  function schedule(segment: Segment, buffer: AudioBuffer) {
    if (!context || !meter) return;
    const now = context.currentTime;
    if (segment.startAt === null) {
      const before = segments[segments.indexOf(segment) - 1];
      segment.startAt = segment.endAt = Math.max(now + 0.06, before?.endAt ?? 0);
    } else if (segment.endAt < now + 0.01) {
      // the network fell behind: go on from here instead of losing a piece
      segment.startAt += now + 0.03 - segment.endAt;
      segment.endAt = now + 0.03;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(meter);
    source.start(segment.endAt);
    segment.sources.push(source);
    segment.endAt += buffer.duration;
  }

  const add = (text: string, times: [number, number][] = []) => {
    const segment: Segment = { text, times, startAt: null, endAt: 0, sources: [] };
    segments.push(segment);
    return segment;
  };

  function push(event: CloneEvent) {
    if (event.t === "segment") add(event.text);
    else if (event.t === "words") {
      const times = segments[event.i]?.times;
      event.times.forEach((time, k) => times && (times[event.from + k] = time));
    } else if (event.t === "pcm") {
      const segment = segments[event.i];
      if (!segment || !context) return;
      const bytes = Uint8Array.from(atob(event.data), (char) => char.charCodeAt(0));
      const pcm = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
      if (!pcm.length) return;
      const buffer = context.createBuffer(1, pcm.length, RATE);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 32768;
      schedule(segment, buffer);
    } else if (event.t === "end" || event.t === "error") complete = true;
  }

  /** A line recorded beforehand. */
  async function say(line: Line) {
    stop();
    const mine = run;
    const segment = add(line.text, line.times);
    try {
      const file = await (await fetch(line.src)).arrayBuffer();
      const buffer = await context?.decodeAudioData(file);
      if (mine === run && buffer) schedule(segment, buffer);
    } catch {
      // without sound the text is still shown
    }
    if (mine !== run) return;
    if (segment.startAt === null && context) {
      segment.startAt = context.currentTime;
      segment.endAt = segment.startAt + (line.times.at(-1)?.[1] ?? 2) + 0.3;
    }
    complete = true;
  }

  function playing(): Playing | null {
    if (!context) return null;
    const now = context.currentTime;
    let i = -1;
    segments.forEach((segment, k) => {
      if (segment.startAt !== null && segment.startAt <= now) i = k;
    });
    const over = complete && (!segments.length || (segments.at(-1)!.startAt !== null && now >= segments.at(-1)!.endAt));
    if (i < 0) return over ? { segment: -1, text: "", word: -1, inWord: 0, over } : null;
    const { text, times, startAt } = segments[i];
    const at = now - startAt!;
    let word = -1;
    for (let k = 0; k < times.length; k++) if (times[k] && times[k][0] <= at) word = k;
    const [from, to] = times[word] ?? [0, 0];
    return { segment: i, text, word, inWord: to > from ? Math.min(1, (at - from) / (to - from)) : 1, over };
  }

  /** Loudness of what is coming out right now, from 0 to 1. */
  function level() {
    if (!meter) return 0;
    meter.getFloatTimeDomainData(samples);
    let power = 0;
    for (const value of samples) power += value * value;
    const rms = Math.sqrt(power / samples.length);
    peak = Math.max(peak * 0.9995, rms);
    return rms < 0.006 ? 0 : Math.min(1, (rms / peak) * 1.15);
  }

  function close() {
    stop();
    void context?.close().catch(() => {});
    context = meter = undefined;
  }

  return { unlock, stop, push, say, playing, level, close };
}
export type Player = ReturnType<typeof createPlayer>;
