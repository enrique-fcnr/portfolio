import { AUDIO_RATE, MAX_AUDIO_BYTES, MAX_RECORDING_SECONDS } from "./limits";

export type Recorder = {
  /** Loudness of the microphone, from 0 to 1. */
  level: () => number;
  /** Ends the recording and sends what there is. */
  finish: () => void;
  cancel: () => void;
};

const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];
const PAUSE = 1.2; // seconds of silence that end a question
const GIVE_UP = 7; // seconds without a word

/** The recording as raw 16-bit mono sound. Decoding here also turns every browser's format into the same one. */
async function rawSound(recording: Blob) {
  const sound = await new OfflineAudioContext(1, 1, AUDIO_RATE).decodeAudioData(await recording.arrayBuffer());
  const samples = sound.getChannelData(0).subarray(0, MAX_AUDIO_BYTES / 2);
  return new Blob([Int16Array.from(samples, (value) => Math.max(-1, Math.min(1, value)) * 32767)]);
}

/** Records one question. It ends by itself when the person stops talking; `onDone` gets null when nobody spoke. */
export async function record(onDone: (audio: Blob | null) => void): Promise<Recorder> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const type = TYPES.find((name) => MediaRecorder.isTypeSupported(name));
  const recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32_000 });
  const context = new AudioContext();
  const meter = context.createAnalyser();
  meter.fftSize = 1024;
  context.createMediaStreamSource(stream).connect(meter);
  void context.resume().catch(() => {});

  const samples = new Float32Array(meter.fftSize);
  const pieces: Blob[] = [];
  const started = performance.now();
  let last = started;
  let loud = 0;
  let floor = 0.01;
  let spoken = 0;
  let quiet = 0;
  let state: "on" | "done" | "cancelled" = "on";
  let forced = false; // the person said it is over, so a very low voice still counts

  const listen = () => {
    meter.getFloatTimeDomainData(samples);
    let power = 0;
    for (const value of samples) power += value * value;
    const rms = Math.sqrt(power / samples.length);
    const now = performance.now();
    const step = (now - last) / 1000;
    last = now;
    // the room's own noise: falls at once, rises slowly
    floor = rms < floor ? rms : Math.min(0.03, floor + step * 0.004);
    const speaking = rms > Math.max(0.012, floor * 3);
    loud += (Math.min(1, rms / 0.12) - loud) * 0.4;
    if (speaking) {
      spoken += step;
      quiet = 0;
    } else quiet += step;
    const total = (now - started) / 1000;
    if (total > MAX_RECORDING_SECONDS || (spoken > 0.3 && quiet > PAUSE) || (spoken <= 0.3 && total > GIVE_UP)) end("done");
  };
  const timer = window.setInterval(listen, 40);

  const end = (how: "done" | "cancelled") => {
    if (state !== "on") return;
    state = how;
    window.clearInterval(timer);
    if (recorder.state !== "inactive") recorder.stop();
  };
  recorder.ondataavailable = ({ data }) => data.size && pieces.push(data);
  recorder.onstop = () => {
    window.clearInterval(timer);
    for (const track of stream.getTracks()) track.stop();
    void context.close().catch(() => {});
    if (state === "cancelled") return;
    if ((spoken <= 0.3 && !forced) || !pieces.length) return onDone(null);
    rawSound(new Blob(pieces, { type: recorder.mimeType || type })).then(onDone, () => onDone(null));
  };
  recorder.start(250);

  return { level: () => loud, finish: () => {
      forced = performance.now() - started > 800;
      end("done");
    }, cancel: () => end("cancelled") };
}
