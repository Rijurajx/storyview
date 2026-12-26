import { useEffect, useRef, useState } from "react";
import type { Touch } from "./sound";
import { volume, type Settings } from "../../../packages/tokens";

// Written by us, not generated. Every reply uses only the memory quoted in it.
const voices = [
  {
    who: "The place",
    name: "Prinsep Ghat",
    image: "/2012.jpg",
    pace: 0.84,
    memory: "We made them from old school notebooks. The bench was still warm.",
    lines: [
      ["place", "You told me the bench was still warm."],
      ["you", "It was. We stayed until the light went."],
      ["place", "I’d like to keep that. What did the warmth remind you of?"],
    ],
  },
  {
    who: "The song",
    name: "The boatman’s tune",
    image: "/river/vinyl.png",
    pace: 0.98,
    memory: "He hummed it twice, once going out and once coming back.",
    lines: [
      ["song", "Twice, you said. Once out, once back."],
      ["you", "The second time was slower."],
      ["song", "Then hum me the slower one. Who was beside you?"],
    ],
  },
  {
    who: "The memory",
    name: "Paper boats",
    image: "/river/boat.jpg",
    pace: 0.91,
    memory: "Yours turned back toward us.",
    lines: [
      ["memory", "One boat turned back toward you."],
      ["you", "I pretended it was mine."],
      ["memory", "I won’t tell. What would you write inside it now?"],
    ],
  },
] as const;

export default function Voices({
  prefs,
  touch,
}: {
  prefs: Settings;
  touch: (kind: Touch, step?: number) => void;
}) {
  const [index, choose] = useState(0);
  const [shown, show] = useState(1);
  const [playing, play] = useState(false);
  const [aloud, speak] = useState(false);
  const [local, find] = useState<SpeechSynthesisVoice | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const voice = voices[index];
  // Only a voice already on this device. Nothing is sent away to be read.
  useEffect(() => {
    const speech = window.speechSynthesis;
    if (!speech) return;
    const look = () =>
      find(
        speech
          .getVoices()
          .find((v) => v.localService && v.lang.startsWith("en")) ?? null,
      );
    look();
    speech.addEventListener("voiceschanged", look);
    return () => {
      speech.removeEventListener("voiceschanged", look);
      speech.cancel();
    };
  }, []);
  const level = volume({ ...prefs, taps: true }, "effects");
  const audible = aloud && !!local && level > 0;
  useEffect(() => {
    if (!playing) return;
    const line = voice.lines[shown - 1];
    let live = true;
    const next = () => {
      if (!live) return;
      if (shown >= voice.lines.length) return play(false);
      show(shown + 1);
      touch("drop", shown + index);
    };
    if (audible && line[0] !== "you") {
      const said = new SpeechSynthesisUtterance(line[1]);
      said.voice = local;
      said.lang = local!.lang;
      said.rate = voice.pace;
      said.volume = prefs.master / 100;
      said.onend = () => (timer.current = setTimeout(next, 700));
      said.onerror = said.onend;
      speechSynthesis.speak(said);
    } else timer.current = setTimeout(next, 1100 + line[1].length * 55);
    return () => {
      live = false;
      clearTimeout(timer.current);
      window.speechSynthesis?.cancel();
    };
  }, [playing, shown, index, audible]);
  useEffect(() => {
    const away = () => document.hidden && play(false);
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  }, []);
  const turn = (i: number) => {
    play(false);
    choose(i);
    show(1);
  };
  return (
    <section id="voices" className="voices wrap">
      <header className="rise">
        <h2>If it could answer you.</h2>
        <p>
          A place, a song or a memory can ask you to stay a little, using only
          the words you kept.
        </p>
      </header>
      <div className="speakers" role="group" aria-label="Who is speaking">
        {voices.map((v, i) => (
          <button
            key={v.name}
            aria-pressed={i === index}
            onClick={() => {
              turn(i);
              touch("drop", i * 2);
            }}
          >
            <img src={v.image} alt="" />
            <span>{v.who}</span>
          </button>
        ))}
      </div>
      <article
        className="talk"
        aria-label={"A conversation with " + voice.name}
      >
        <h3>{voice.name}</h3>
        <p className="kept">
          You kept: <q>{voice.memory}</q>
        </p>
        <ol aria-live="polite">
          {voice.lines.slice(0, shown).map(([from, text]) => (
            <li key={index + text} className={from === "you" ? "you" : ""}>
              <span className="hush">
                {from === "you" ? "You: " : voice.who + ": "}
              </span>
              {text}
            </li>
          ))}
          {playing && shown < voice.lines.length && (
            <li className="wait" aria-hidden="true">
              <i />
              <i />
              <i />
            </li>
          )}
        </ol>
        <div className="controls">
          <button
            className="bubble solid"
            onClick={() => {
              if (playing) return play(false);
              if (shown === voice.lines.length) show(1);
              play(true);
            }}
          >
            {playing
              ? "Pause"
              : shown === voice.lines.length
                ? "Again"
                : "Let them talk"}
          </button>
          {shown < voice.lines.length && !playing && (
            <button
              className="bubble soft"
              onClick={() => show(voice.lines.length)}
            >
              Read it all
            </button>
          )}
          {local && level > 0 && (
            <label className="check">
              <input
                type="checkbox"
                checked={aloud}
                onChange={() => speak(!aloud)}
              />
              Read aloud
            </label>
          )}
        </div>
      </article>
      <p className="fine">
        A written example. In the app, replies are made on your phone from the
        memories you choose. They are imagined, and never your place speaking.
      </p>
    </section>
  );
}
