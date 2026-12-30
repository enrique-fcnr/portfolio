"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { useLanguage } from "@/components/language";
import { TalkingHead, type Face } from "@/components/talking-head";
import { VoiceField, type FieldMode } from "@/components/voice-field";
import { ask } from "@/lib/clone/ask";
import { MAX_RECORDING_SECONDS, QUESTIONS, type CloneEvent } from "@/lib/clone/limits";
import { LINES, type Line } from "@/lib/clone/lines";
import { createPlayer, type Player } from "@/lib/clone/player";
import { record, type Recorder } from "@/lib/clone/recorder";

type Phase = "ready" | "listening" | "thinking" | "speaking" | "over";
/** The sentence being said, and the word he is at. */
type Voice = { text: string; segment: number; word: number };

const STILL: Face = { open: 0, round: 0, brow: 0 };

/** The mouth for the letter being said: how open, compared with the loudness, and how round. */
function mouthOf(word: string, inWord: number): [number, number] {
  const letters = word.normalize("NFD").toLowerCase().replace(/[^a-z]/g, "");
  const letter = letters[Math.min(letters.length - 1, Math.floor(inWord * letters.length))] ?? "";
  if ("bmp".includes(letter) && letter) return [0.08, 0];
  if ("fv".includes(letter) && letter) return [0.35, -0.2];
  if ("ouw".includes(letter) && letter) return [0.85, 1];
  if ("ei".includes(letter) && letter) return [0.75, -0.8];
  return letter === "a" ? [1.1, 0] : [0.7, 0];
}

const Icon = ({ d, className = "size-6" }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const MIC = "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21";
const SOUND = "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11";

export function Talk() {
  const sectionRef = useRef<HTMLElement>(null);
  const near = useInView(sectionRef, { margin: "100% 0px", once: true });
  const visible = useInView(sectionRef);
  const reduced = useReducedMotion();
  const { lang, t } = useLanguage();

  const [status, setStatus] = useState<{ open: boolean; left: number } | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [speech, setSpeech] = useState<string[]>([]); // what he said, sentence by sentence
  const [voice, setVoice] = useState<Voice | null>(null); // the sentence coming out right now
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState<string[]>([]);
  const [notice, setNotice] = useState<"refused" | "failed" | "noMicrophone" | null>(null);
  const [spokenText, setSpokenText] = useState(""); // for screen readers

  const player = useRef<Player>(null);
  const recorder = useRef<Recorder>(null);
  const request = useRef<AbortController>(null);
  const memory = useRef("");
  const next = useRef<"ready" | "over" | "bye">("ready"); // what comes after he stops talking
  const face = useRef<Face>(STILL);
  const loudness = useRef(0);
  const head = useRef<HTMLDivElement>(null);
  const entered = useInView(head, { once: true, amount: 0.6 });
  const mainButton = useRef<HTMLButtonElement>(null);
  const turn = useRef(0); // tells apart the callbacks of a question that was already dropped

  const left = status?.left ?? QUESTIONS;
  const setLeft = (value: number) => setStatus((now) => ({ open: now?.open ?? true, left: Math.max(0, value) }));

  useEffect(() => {
    if (!near) return;
    let gone = false;
    fetch("/api/clone")
      .then((response) => response.json())
      .then((value) => !gone && setStatus(value))
      .catch(() => !gone && setStatus({ open: false, left: 0 }));
    return () => {
      gone = true;
    };
  }, [near]);

  useEffect(
    () => () => {
      turn.current++;
      request.current?.abort();
      recorder.current?.cancel();
      player.current?.close();
      player.current = null;
    },
    [],
  );

  /** Browsers only let sound start inside a tap, so every button calls this first. */
  const wake = () => {
    player.current ??= createPlayer();
    player.current.unlock();
    player.current.stop();
    setNotice(null);
  };

  const say = useCallback((line: Line, then: "ready" | "over", show = true) => {
    next.current = then;
    setVoice(null);
    if (show) {
      setSpeech([line.text]);
      setSpokenText(line.text);
    }
    setPhase("speaking");
    void player.current?.say(line);
  }, []);

  const afterSpeech = useCallback(() => {
    // the goodbye does not replace the last answer, which stays there to be read
    if (next.current === "bye") say(LINES[lang].bye, "over", false);
    else setPhase(next.current);
  }, [say, lang]);

  const send = async (content: { text: string } | { audio: Blob }) => {
    const mine = ++turn.current;
    const controller = new AbortController();
    request.current = controller;
    wake();
    mainButton.current?.focus({ preventScroll: true });
    setSpeech([]);
    setVoice(null);
    setQuestion("text" in content ? content.text : "");
    setPhase("thinking");
    let answer = "";
    let voiced = false;

    const onEvent = (event: CloneEvent) => {
      if (mine !== turn.current) return;
      player.current?.push(event);
      if (event.t === "heard") {
        setQuestion(event.text);
        setAsked((list) => [...list, event.text]);
        setLeft(event.left);
      } else if (event.t === "segment") {
        answer += `${event.text} `;
        setSpeech((list) => [...list, event.text]);
      } else if (event.t === "pcm" && !voiced) {
        voiced = true;
        next.current = "ready";
        setPhase("speaking");
      } else if (event.t === "end") {
        memory.current = event.memory;
        next.current = event.left > 0 ? "ready" : "bye";
        setSpokenText(answer.trim());
      } else if (event.t === "error") {
        if (event.left !== undefined) setLeft(event.left);
        if (event.code === "resting") setStatus({ open: false, left: 0 });
        if (event.code === "silence") return say(LINES[lang].silence, "ready");
        const more = event.left === undefined || event.left > 0;
        next.current = event.code === "limit" || event.code === "resting" || !more ? "over" : "ready";
        if (event.code === "refused") setNotice("refused");
        else if (event.code === "failed" || event.code === "invalid") setNotice("failed");
        if (!voiced) {
          setSpeech([]);
          setPhase(next.current);
        }
      }
    };
    try {
      await ask(content, lang, memory.current, onEvent, controller.signal);
    } catch {
      if (!controller.signal.aborted) onEvent({ t: "error", code: "failed" });
    }
  };

  const listen = async () => {
    const mine = ++turn.current;
    wake();
    try {
      const started = await record((audio) => {
        if (mine !== turn.current) return;
        recorder.current = null;
        if (audio) void send({ audio });
        else say(LINES[lang].silence, "ready");
      });
      if (mine !== turn.current) return started.cancel();
      recorder.current = started;
      setPhase("listening");
    } catch {
      if (mine === turn.current) setNotice("noMicrophone");
    }
  };

  /** Stops whatever he is doing. What was still coming is not needed any more. */
  const quiet = useCallback(() => {
    turn.current++;
    request.current?.abort();
    recorder.current?.cancel();
    recorder.current = null;
    player.current?.stop();
    face.current = STILL;
    setPhase(next.current === "ready" ? "ready" : "over");
  }, []);

  const onMainButton = () => {
    if (phase === "ready") void listen();
    else if (phase === "listening") recorder.current?.finish();
    else if (phase === "speaking") {
      if (left === 0) next.current = "over";
      quiet();
    }
  };

  // One loop drives everything that follows the voice: mouth, dots and text.
  useEffect(() => {
    if (phase === "ready" || phase === "over") {
      face.current = STILL;
      loudness.current = 0;
      return;
    }
    let frame = 0;
    let shown = "";
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const listening = phase === "listening";
      const playing = phase === "speaking" ? (player.current?.playing() ?? null) : null;
      const level = listening ? (recorder.current?.level() ?? 0) : phase === "speaking" ? (player.current?.level() ?? 0) : 0;

      if (playing) {
        const [open, round] = mouthOf(playing.text.split(" ")[playing.word] ?? "", playing.inWord);
        face.current = { open: Math.min(1, level * open), round: level ? round * 0.8 : 0, brow: level > 0.8 ? 0.7 : 0 };
        const key = `${playing.segment} ${playing.word}`;
        if (key !== shown && playing.segment >= 0) {
          shown = key;
          setVoice({ text: playing.text, segment: playing.segment, word: playing.word });
        }
      } else face.current = listening ? { open: 0, round: 0, brow: 0.9 } : phase === "thinking" ? { open: 0, round: 0.6, brow: 0.5 } : STILL;

      loudness.current = level;
      if (playing?.over) afterSpeech(); // more than once: the goodbye starts in this same phase, and ends too
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [phase, afterSpeech]);

  useEffect(() => {
    if (phase !== "listening" && phase !== "speaking") return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && quiet();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, quiet]);

  // never keep the microphone open, or keep talking, on another part of the page
  useEffect(() => {
    if (visible || (phase !== "listening" && phase !== "speaking")) return;
    const timer = window.setTimeout(quiet, 0);
    return () => window.clearTimeout(timer);
  }, [visible, phase, quiet]);

  const getFace = useCallback(() => face.current, []);
  const closed = status !== null && (!status.open || (status.left === 0 && phase !== "speaking" && phase !== "thinking"));
  const suggestions = t.talk.suggestions.filter((text) => !asked.includes(text));
  const answered = asked.length > 0;
  const mode: FieldMode = phase === "listening" ? "hearing" : phase === "thinking" || phase === "speaking" ? phase : "calm";

  const balloons = suggestions.map((text) => (
    <li key={text} className="max-wide:nth-[n+3]:hidden">
      <button type="button" onClick={() => void send({ text })} className="rounded-full bg-white px-4 py-2 text-[15px] font-semibold leading-snug transition-colors hover:bg-ink hover:text-white">
        {text}
      </button>
    </li>
  ));
  const big = "text-[1.25rem] leading-tight wide:text-[1.75rem]";
  const label = phase === "listening" ? t.talk.finish : phase === "speaking" ? t.talk.stop : phase === "thinking" ? t.talk.thinking : t.talk.ask;

  return (
    <section ref={sectionRef} id="clone" aria-labelledby="clone-title" className="talk relative overflow-clip px-5 pb-10 pt-[min(3rem,5svh)] text-center wide:px-10">
      <h2 id="clone-title" className="display text-[clamp(1.75rem,9.4vw,4rem)] text-cobalt wide:text-[min(5vw,10svh)] wide:whitespace-nowrap">
        {t.talk.title[0]} <br className="wide:hidden" />
        {t.talk.title[1]}
      </h2>
      {/* the picture itself dissolves before his arms or his chest end, behind the dots */}
      <div ref={head} className="relative left-1/2 mt-3 w-[min(100vw,40svh)] -translate-x-1/2 wide:w-[min(44vw,62svh-100px,600px)]">
        <motion.div initial={reduced ? false : { y: "16%", opacity: 0 }} animate={entered ? { y: 0, opacity: 1 } : undefined} transition={{ type: "spring", stiffness: 90, damping: 16, mass: 1.1 }}>
          <TalkingHead face={getFace} awake={visible} gaze={phase === "thinking" ? { x: 0.5, y: -1 } : null} className="relative w-full" />
        </motion.div>
      </div>
      <VoiceField head={head} level={loudness} mode={mode} awake={visible} still={!!reduced} />

      <div className="relative mx-auto mt-5 flex max-w-[900px] flex-col items-center">
        <div className="flex min-h-[7.5rem] flex-col items-center justify-center pb-4 font-semibold text-balance wide:min-h-[7rem]">
          {phase === "listening" ? (
            <p className={big}>{t.talk.listening}</p>
          ) : phase === "thinking" ? (
            <p className={big}>{question ? `“${question}”` : t.talk.wait}</p>
          ) : phase === "speaking" ? (
            <p aria-hidden="true" className={big}>
              {(voice?.text ?? speech[0] ?? "").split(" ").map((word, i) => (
                <span key={`${voice?.segment} ${i}`}>
                  <span className="said" data-heard={!voice || i > voice.word ? "no" : i === voice.word ? "now" : "yes"}>{word}</span>{" "}
                </span>
              ))}
            </p>
          ) : answered && speech.length ? (
            <p aria-hidden="true" className="text-[1.05rem] leading-normal text-pretty">{speech.join(" ")}</p>
          ) : closed ? (
            <p className={big}>{status.open ? t.talk.over : t.talk.resting}</p>
          ) : (
            <>
              <p className="text-[1.1rem] leading-snug">{t.talk.intro}</p>
              <ul className="mt-3 flex flex-wrap justify-center gap-2">{balloons}</ul>
            </>
          )}
        </div>
        <p className="sr-only" aria-live="polite">{spokenText}</p>
        {notice && <p role="status" className="mb-4 rounded-2xl bg-ink px-4 py-2.5 font-semibold text-white">{t.talk[notice]}</p>}

        {closed ? (
          <>
            {status.open && answered && <p className="mb-4 font-semibold">{t.talk.over}</p>}
            <a href="#contact" className="rounded-full bg-cobalt px-8 py-5 text-lg font-bold text-white transition-colors hover:bg-ink">{t.talk.original}</a>
          </>
        ) : (
          <>
            {phase === "ready" && answered && suggestions.length > 0 && <ul className="mb-4 flex flex-wrap justify-center gap-2">{balloons}</ul>}
            <div className="flex items-center justify-center gap-2.5">
              <button
                ref={mainButton}
                type="button"
                onClick={onMainButton}
                aria-disabled={phase === "thinking"}
                className="flex h-[64px] items-center gap-2.5 whitespace-nowrap rounded-full bg-cobalt pl-2 pr-5 text-base wide:h-[68px] wide:pl-3 wide:pr-8 wide:text-lg font-bold text-white transition-colors hover:bg-ink aria-disabled:bg-white aria-disabled:text-cobalt"
              >
                <span className="relative grid size-12 place-items-center rounded-full bg-white/20">
                  {phase === "listening" || phase === "speaking" ? <span className="size-4 rounded-[4px] bg-current" /> : <Icon d={MIC} />}
                  {phase === "listening" && (
                    <svg viewBox="0 0 48 48" aria-hidden="true" className="absolute inset-0 -rotate-90">
                      <motion.circle cx="24" cy="24" r="21.5" fill="none" stroke="#fff" strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: MAX_RECORDING_SECONDS, ease: "linear" }} />
                    </svg>
                  )}
                </span>
                {label}
              </button>
              {phase === "ready" && !answered && (
                <button
                  type="button"
                  onClick={() => {
                    wake();
                    say(LINES[lang].hello, "ready");
                  }}
                  className="flex h-[64px] items-center gap-2.5 rounded-full border-2 border-ink px-5 text-lg wide:h-[68px] wide:px-6 font-bold transition-colors hover:bg-ink hover:text-white"
                >
                  <Icon d={SOUND} className="size-5.5" />
                  <span className="max-wide:sr-only">{t.talk.hear}</span>
                </button>
              )}
            </div>
          </>
        )}
        <p className="mt-4 text-[13px] leading-normal text-ink/75">
          {!closed && `${t.talk.left(left)} `}
          {t.talk.privacy}
        </p>
      </div>
    </section>
  );
}
