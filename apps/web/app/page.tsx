"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { defaults, restore, type Settings } from "../../../packages/tokens";
import Board from "./Board";
import { Icon, Mark } from "./icons";
import Phone from "./Phone";
import Postcard from "./Postcard";
import Scene from "./Scene";
import { Sound, type Touch } from "./sound";
import Time from "./Time";
import Voices from "./Voices";

const chapters = [
  ["story", "Story"],
  ["boards", "Boards"],
  ["get-app", "Get app"],
  ["voices", "Voices"],
  ["letter", "Letter"],
] as const;
const key = "storyview.light-and-sound";
export default function River() {
  const [prefs, set] = useState(defaults);
  const [system, night] = useState(false);
  const [ready, begin] = useState(false);
  const [playing, play] = useState(false);
  const [warning, warn] = useState("");
  const [here, arrive] = useState<string>("story");
  const panel = useRef<HTMLDialogElement>(null);
  const sound = useRef<Sound | null>(null);
  const latest = useRef(prefs);
  latest.current = prefs;
  const dark = prefs.theme === "system" ? system : prefs.theme === "dark";
  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    if (sound.current) sound.current.dark = dark;
  }, [dark, ready]);
  const change = useCallback((patch: Partial<Settings>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    set(next);
    sound.current?.set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      warn("Settings last for this visit only.");
    }
    return next;
  }, []);
  // Audio is made only after a person asks for it.
  const start = useCallback(async () => {
    const saved = latest.current;
    const next = change({
      muted: false,
      river: true,
      master: saved.master || defaults.master,
      ambience: saved.ambience || defaults.ambience,
    });
    try {
      sound.current ??= new Sound();
      sound.current.dark = document.documentElement.dataset.theme === "dark";
      await sound.current.play(next);
      play(true);
      warn("");
    } catch {
      change({ muted: true });
      warn("Sound isn’t available here. The river is still yours.");
    }
  }, [change]);
  const stop = useCallback(() => {
    sound.current?.pause(change({ muted: true }));
    play(false);
  }, [change]);
  const listen = () => void (playing ? stop() : start());
  const touch = useCallback((kind: Touch, step = 0) => {
    if (!latest.current.muted) sound.current?.touch(kind, step);
  }, []);
  const note = useCallback((step: number) => touch("drop", step), [touch]);
  useEffect(() => {
    let saved = defaults;
    try {
      saved = restore(localStorage.getItem(key));
    } catch {
      warn("Settings last for this visit only.");
    }
    latest.current = saved;
    set(saved);
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => night(mq.matches);
    sync();
    begin(true);
    mq.addEventListener("change", sync);
    // Someone who left the sound on hears it again from their first touch.
    const resume = (e: Event) => {
      if ((e.target as Element).closest?.(".speaker,.listen,.piece3")) return;
      if (!latest.current.muted && !sound.current) void start();
    };
    addEventListener("click", resume, { once: true });
    const pause = () => {
      const ctx = sound.current?.ctx;
      if (document.hidden) void ctx?.suspend();
      else if (!latest.current.muted) void ctx?.resume();
    };
    document.addEventListener("visibilitychange", pause);
    const watch = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => e.isIntersecting && arrive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    document.querySelectorAll("section[id]").forEach((x) => watch.observe(x));
    return () => {
      mq.removeEventListener("change", sync);
      removeEventListener("click", resume);
      document.removeEventListener("visibilitychange", pause);
      watch.disconnect();
      void sound.current?.ctx.close();
      sound.current = null;
    };
  }, [start]);
  const slot = Math.max(
    0,
    chapters.findIndex(
      ([id]) => id === ({ time: "story", app: "voices" }[here] ?? here),
    ),
  );
  return (
    <main className={prefs.still ? "still" : ""}>
      <header className="top">
        <a className="brand" href="#story">
          <Mark />
          Storyview
        </a>
        <div className="tools">
          <button
            className={"speaker" + (playing ? " on" : "")}
            aria-pressed={playing}
            aria-label="Music and river"
            onClick={listen}
          >
            <span className="bars" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <em>{playing ? "Sound on" : "Sound off"}</em>
          </button>
          <button
            className="daylight"
            role="switch"
            aria-checked={ready && dark}
            aria-label="Night"
            onClick={() => {
              change({ theme: dark ? "light" : "dark" });
              touch(dark ? "day" : "night");
            }}
          >
            <i />
          </button>
          <button
            className="round"
            aria-label="Sound and light settings"
            onClick={() => {
              touch("drop", 1);
              panel.current?.showModal();
            }}
          >
            <Icon name="tune" />
          </button>
        </div>
      </header>
      <section id="story">
        <Scene place="river" dark={dark} still={prefs.still} note={note}>
          <div className="opening">
            <h1>
              What if the places you loved could <em>remember you</em> too?
            </h1>
            <p>
              A private scrapbook for the places you loved, and who you were in
              them.
            </p>
            <div className="actions">
              <button className="bubble solid listen" onClick={listen}>
                {playing ? "Pause the music" : "Begin with sound"}
              </button>
              <a
                className="bubble soft"
                href="#time"
                onClick={() => touch("drop")}
              >
                Wander in
              </a>
            </div>
            {warning && <p role="status">{warning}</p>}
          </div>
          <a
            className="drifting"
            href="#letter"
            aria-label="Catch the letter"
            onClick={() => touch("paper")}
          >
            <img src="/river/envelope.png" alt="" />
          </a>
          <p className="hint">Touch the water. It answers.</p>
        </Scene>
      </section>
      <Time note={note} />
      <Board touch={touch} playing={playing} listen={listen} />
      <Voices prefs={prefs} touch={touch} />
      <Phone tap={note} />
      <Postcard touch={touch} />
      <section id="get-app">
        <Scene place="bench" dark={dark} still={prefs.still} note={note}>
          <div className="opening">
            <h2>
              Where would you go if you could <em>visit a memory?</em>
            </h2>
            <p>
              Storyview is being made for Android and iOS. There are no
              downloads yet.
            </p>
            <div className="actions">
              <a className="bubble solid" href="#letter">
                Write to that place
              </a>
              <a className="bubble soft" href="#story">
                Return to the river
              </a>
            </div>
          </div>
        </Scene>
      </section>
      <nav aria-label="Chapters">
        <i
          className="firefly"
          aria-hidden="true"
          style={{ translate: slot * 100 + "%" }}
        />
        {chapters.map(([id, name], i) => (
          <a
            key={id}
            href={"#" + id}
            className={id === "get-app" ? "centre" : ""}
            aria-label={name}
            aria-current={slot === i ? "true" : undefined}
            onClick={() => touch("drop", i)}
          >
            {id === "get-app" ? (
              <b>
                <Icon name="down" />
              </b>
            ) : (
              <>
                <Icon name={id} />
                <span>{name}</span>
              </>
            )}
          </a>
        ))}
      </nav>
      <dialog
        className="sheet"
        ref={panel}
        aria-label="Sound and light"
        onClick={(e) => e.target === e.currentTarget && panel.current?.close()}
      >
        <button
          className="round"
          aria-label="Close"
          onClick={() => panel.current?.close()}
        >
          <Icon name="close" />
        </button>
        <h2>Sound & light</h2>
        <button className="bubble soft" onClick={listen}>
          {playing ? "Mute everything" : "Turn sound on"}
        </button>
        {(
          [
            ["master", "Overall"],
            ["ambience", "Music and river"],
            ["effects", "Touches"],
          ] as const
        ).map(([k, name]) => (
          <label className="level" key={k}>
            <span>{name}</span>
            <input
              type="range"
              aria-label={name}
              value={prefs[k]}
              style={{ "--at": prefs[k] + "%" } as React.CSSProperties}
              onChange={(e) => {
                change({ [k]: +e.target.value });
                if (k === "effects") note(+e.target.value / 12);
              }}
            />
          </label>
        ))}
        <label className="check">
          <input
            type="checkbox"
            checked={prefs.still}
            onChange={() => change({ still: !prefs.still })}
          />
          Still scene
        </label>
        <div className="three" role="group" aria-label="Appearance">
          {(["system", "light", "dark"] as const).map((t) => (
            <button
              key={t}
              aria-pressed={prefs.theme === t}
              onClick={() => change({ theme: t })}
            >
              {{ system: "Match device", light: "Day", dark: "Night" }[t]}
            </button>
          ))}
        </div>
      </dialog>
    </main>
  );
}
