"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  defaults,
  palettes,
  restore,
  volume,
  type Settings,
} from "../../../packages/tokens";
import { sample } from "../../../packages/demo";
import Postcard from "./Postcard";
import Voices from "./Voices";
function Wave() {
  return (
    <svg
      width="125"
      height="30"
      viewBox="0 0 125 30"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      {[
        4, 7, 12, 8, 17, 26, 22, 11, 16, 6, 4, 11, 9, 6, 15, 19, 11, 7, 5, 9, 6,
        4, 7, 13, 18, 10, 8, 5, 8, 4, 3,
      ].map((h, i) => (
        <path key={i} d={"M" + (i * 4 + 2) + " " + (15 - h / 2) + "v" + h} />
      ))}
    </svg>
  );
}
const chapters = ["Story", "Boards", "Voices", "Letter", "Get app"];
const key = "storyview.light-and-sound";
export default function River() {
  const [prefs, set] = useState(defaults);
  const [system, night] = useState(false);
  const [year, time] = useState(2012);
  const [page, go] = useState(0);
  const [menu, toggle] = useState(false);
  const [playing, play] = useState(false);
  const [warning, warn] = useState("");
  const [index, select] = useState(0);
  const detail = useRef<HTMLDialogElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  function openMemory(i: number) {
    select(i);
    detail.current?.showModal();
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const water = useRef<HTMLAudioElement>(null),
    drop = useRef<HTMLAudioElement>(null);
  const last = useRef(0);
  const dark = prefs.theme === "system" ? system : prefs.theme === "dark";
  const level = drag ?? Number(dark);
  const palette = level >= 0.5 ? palettes.dark : palettes.light;
  function commit(value: number) {
    setDrag(null);
    change({ theme: value >= 0.5 ? "dark" : "light" });
  }
  const item = sample.memories[index];
  useEffect(() => {
    try {
      set(restore(localStorage.getItem(key)));
    } catch {
      warn("Settings last for this visit only.");
    }
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => night(mq.matches);
    const route = () => {
      go(
        Math.max(
          0,
          chapters.findIndex((x) => hash(x) === location.hash),
        ),
      );
      toggle(false);
    };
    const pause = () => {
      if (document.hidden) {
        stop();
        drop.current?.pause();
      }
    };
    sync();
    route();
    mq.addEventListener("change", sync);
    window.addEventListener("hashchange", route);
    document.addEventListener("visibilitychange", pause);
    return () => {
      mq.removeEventListener("change", sync);
      window.removeEventListener("hashchange", route);
      document.removeEventListener("visibilitychange", pause);
    };
  }, []);
  function hash(x: string) {
    return "#" + x.toLowerCase().replace(" ", "-");
  }
  function stop() {
    water.current?.pause();
    play(false);
  }
  function change(patch: Partial<Settings>) {
    const next = { ...prefs, ...patch };
    set(next);
    if (!volume(next, "ambience")) stop();
    if (!volume(next, "effects")) drop.current?.pause();
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      warn("Settings last for this visit only.");
    }
    return next;
  }
  function listen() {
    if (playing) return stop();
    const next = change({ muted: false, river: true });
    const audio = water.current!;
    audio.volume = volume(next, "ambience");
    if (!audio.volume) {
      dialog.current?.showModal();
      return;
    }
    audio
      .play()
      .then(() => play(true))
      .catch(() => warn("Sound unavailable. The river is still here."));
  }
  function bead() {
    const audio = drop.current!;
    if (!volume(prefs, "effects") || Date.now() - last.current < 320) return;
    last.current = Date.now();
    audio.volume = volume(prefs, "effects");
    audio.currentTime = 0;
    audio.play().catch(() => warn("Playback unavailable."));
  }
  useEffect(() => {
    water.current!.volume = volume(prefs, "ambience");
    drop.current!.volume = volume(prefs, "effects");
  }, [prefs]);
  return (
    <main
      className={
        (level >= 0.5 ? "night " : "") +
        (drag !== null ? "dragging " : "") +
        (prefs.still ? "still " : "") +
        "chapter" +
        page
      }
      style={
        {
          "--dusk": level,
          "--ink": palette.ink,
          "--paper": palette.paper,
        } as CSSProperties
      }
    >
      <audio ref={water} src="/river.wav" loop preload="none" />
      <audio ref={drop} src="/drop.wav" preload="none" />
      <div
        className="scene"
        role="img"
        aria-label={
          level >= 0.5
            ? "Moonlight and amber bridge lights on the Hooghly."
            : "Morning light on the Hooghly. A boatman rows past the bridge."
        }
      >
        <div className="land" />
        <div className="twilight" />
        <div className="lights">
          {Array.from({ length: 13 }, (_, i) => (
            <b
              key={i}
              style={{
                left: 4 + ((i * 37) % 93) + "%",
                bottom: 4 + ((i * 13) % 23) + "%",
                animationDelay: -i * 1.7 + "s",
              }}
            />
          ))}
        </div>
      </div>
      <header>
        <a className="brand" href="#story">
          <svg
            viewBox="0 0 48 36"
            width="46"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M2 23Q13 19 24 23T46 23M2 30Q13 26 24 30T46 30M12 19A12 12 0 0 1 36 19M24 0V5M13 3L15 7M4 10L9 13M35 3L33 7M44 10L39 13" />
          </svg>
          Storyview
        </a>
        <button
          className="mix"
          onClick={() => dialog.current?.showModal()}
          aria-label="Sound and appearance"
        >
          <svg
            width="26"
            height="26"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            viewBox="0 0 26 26"
          >
            <path d="M3 10H8L14 5V21L8 16H3Z" />
            <path
              d={
                prefs.muted
                  ? "M18 10L24 16M24 10L18 16"
                  : "M18 9Q22 13 18 17M21 5Q29 13 21 21"
              }
            />
          </svg>
        </button>
        <a className="bookmark" href="#get-app">
          <span>↓</span>Get app
        </a>
      </header>
      <button
        className="menu"
        aria-expanded={menu}
        onClick={() => toggle(!menu)}
      >
        0{page + 1} · {chapters[page]} ⌄
      </button>
      <nav aria-label="Chapters" className={menu ? "shown" : ""}>
        {chapters.map((x, i) => (
          <a
            href={hash(x)}
            key={x}
            aria-current={page === i ? "page" : undefined}
            onClick={() => {
              toggle(false);
              bead();
            }}
          >
            0{i + 1}　{x}
          </a>
        ))}
      </nav>
      <section aria-live="polite">
        {page === 0 ? (
          <>
            <h1>
              What if places
              <br />
              <em>
                remembered <br />
                you?
              </em>
            </h1>
            <button className="listen" onClick={listen}>
              <Wave />
              {playing ? "Pause the river" : "Hear the river"}
            </button>
            <footer>
              <input
                aria-label="Year"
                type="range"
                min="2012"
                max="2026"
                step="14"
                value={year}
                onChange={(e) => {
                  time(+e.target.value);
                  bead();
                }}
              />
              <div>
                {[2012, 2026].map((y) => (
                  <button
                    key={y}
                    aria-pressed={year === y}
                    onClick={() => {
                      time(y);
                      bead();
                    }}
                  >
                    {y}
                  </button>
                ))}
              </div>
            </footer>
          </>
        ) : page === 1 ? (
          <>
            <h1>
              One place,
              <br />
              <em>many stories.</em>
            </h1>
            <p>Open a memory to find its photos, letters and sounds.</p>
          </>
        ) : page === 2 ? (
          <>
            <h1>
              If it could
              <br />
              <em>answer you</em>
            </h1>
            <p>A place, a song or a memory can ask you to stay a little.</p>
          </>
        ) : page === 3 ? (
          <>
            <h1>
              A letter to
              <br />
              <em>somewhere</em>
            </h1>
            <p>Write here. Save it on your device.</p>
          </>
        ) : (
          <>
            <h1>
              Where would you go
              <br />
              <em>
                if you could visit
                <br />a memory?
              </em>
            </h1>
            <p>
              Storyview is in development for iOS and Android. No downloads yet.
            </p>
            <a href="#story">Return to the river ↗</a>
          </>
        )}
        {warning && <p role="status">{warning}</p>}
      </section>
      {page < 2 ? (
        <div className="arrangement" key={page}>
          <a className="letter" href="#letter" aria-label="Open a letter">
            <img alt="" src="/river/envelope.png" />
          </a>
          <button
            className="record"
            aria-label={playing ? "Pause river sounds" : "Play river sounds"}
            onClick={listen}
          >
            <img
              className={playing ? "spinning" : ""}
              src="/river/vinyl.png"
              alt=""
            />
          </button>
          <button
            className="print"
            aria-label={page === 0 ? "Explore the board" : "Open Paper boats"}
            onClick={() => {
              bead();
              if (!page) location.hash = "boards";
              else openMemory(0);
            }}
          >
            {page === 0 ? (
              <>
                <img
                  className="photo"
                  src="/2012.jpg"
                  alt="Two children sit on a stone bench overlooking the Hooghly."
                  aria-hidden={year !== 2012}
                />
                <img
                  className="photo second"
                  src="/2026.jpg"
                  alt="A folded letter rests on the empty bench."
                  style={{ opacity: year === 2026 ? 1 : 0 }}
                  aria-hidden={year !== 2026}
                />
              </>
            ) : (
              <img
                className="photo"
                src="/river/boat.jpg"
                alt="Paper boat on the Hooghly"
              />
            )}
            <span>{page === 0 ? "Prinsep Ghat, " + year : "July 2012"}</span>
          </button>
          <button
            className="smallPrint"
            aria-label={
              page === 0 ? "Open sample board" : "Open The last ferry"
            }
            onClick={() => {
              bead();
              if (page === 0) location.hash = "boards";
              else openMemory(1);
            }}
          >
            <img
              alt=""
              src={page === 0 ? "/river/boat.jpg" : "/river/ferry.jpg"}
            />
          </button>
          <svg
            className="thread"
            viewBox="0 0 540 470"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M217 73C299 70 245 206 292 274S366 201 416 219Q445 226 449 266"
              stroke="currentColor"
              strokeWidth="1.35"
            />
            {[
              [217, 73],
              [416, 219],
              [449, 266],
            ].map(([x, y]) => (
              <circle
                key={x}
                cx={x}
                cy={y}
                r="4"
                fill="#ffcc6b"
                stroke="#fff6c8"
                strokeWidth="2"
              />
            ))}
          </svg>
          <button
            className="strip"
            aria-label={
              page === 0
                ? "See memories"
                : playing
                  ? "Pause the river"
                  : "Hear the river"
            }
            onClick={() => {
              if (page === 0) location.hash = "boards";
              else listen();
            }}
          >
            {page === 0 ? (
              <strong>Open the board →</strong>
            ) : (
              <>
                <span>{playing ? "Ⅱ" : "▶"}</span>
                <Wave />
              </>
            )}
          </button>
        </div>
      ) : page === 2 ? (
        <Voices prefs={prefs} hush={stop} />
      ) : page === 3 ? (
        <Postcard />
      ) : (
        <a className="last" aria-label="Return to the story" href="#story">
          <img alt="An empty bench beside the river" src="/river/bench.jpg" />
        </a>
      )}
      <dialog className="memory" ref={detail} aria-label={item.title}>
        <button
          className="close"
          onClick={() => detail.current?.close()}
          aria-label="Close memory"
        >
          ×
        </button>
        <h2>{item.title}</h2>
        <img
          alt={
            index
              ? "Ferry crossing the Hooghly"
              : "Folding a boat from notebook paper"
          }
          src={index ? "/river/ferry.jpg" : "/river/hands.jpg"}
        />
        <p>{item.note}</p>
        <a href="#letter" onClick={() => detail.current?.close()}>
          Read the letter ↗
        </a>
        <button onClick={() => select(1 - index)}>Next memory →</button>
      </dialog>
      <aside aria-label="Day and night">
        <button
          aria-label="Day"
          aria-pressed={!dark}
          onClick={() => change({ theme: "light" })}
        >
          ☼
        </button>
        <div className="arc">
          <svg
            viewBox="0 0 54 300"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M3 0 Q93 150 3 300"
              fill="none"
              stroke="currentColor"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <i style={{ offsetDistance: level * 94 + 3 + "%" }} />
          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(level * 100)}
            aria-label="Day or night"
            aria-valuetext={
              level === 1 ? "Night" : level === 0 ? "Day" : "Twilight"
            }
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag(level);
            }}
            onPointerUp={(e) => commit(Number(e.currentTarget.value) / 100)}
            onPointerCancel={() => setDrag(null)}
            onKeyDown={(e) => {
              if (
                [
                  "ArrowDown",
                  "ArrowRight",
                  "End",
                  "ArrowUp",
                  "ArrowLeft",
                  "Home",
                ].includes(e.key)
              ) {
                e.preventDefault();
                commit(
                  ["ArrowDown", "ArrowRight", "End"].includes(e.key) ? 1 : 0,
                );
              }
            }}
            onChange={(e) => {
              const value = Number(e.target.value) / 100;
              if (drag !== null) setDrag(value);
              else commit(value);
            }}
          />
        </div>
        <button
          aria-label="Night"
          aria-pressed={dark}
          onClick={() => change({ theme: "dark" })}
        >
          ☾
        </button>
      </aside>
      <dialog ref={dialog} aria-label="Sound and appearance">
        <button
          className="close"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
        <h2>Sound & light</h2>
        <button onClick={() => change({ muted: !prefs.muted })}>
          {prefs.muted ? "Unmute" : "Mute all"}
        </button>{" "}
        · <button onClick={bead}>Preview drop</button>
        {(["master", "effects", "ambience"] as const).map((k) => (
          <label key={k}>
            {k} {prefs[k]}
            <input
              type="range"
              aria-label={k}
              value={prefs[k]}
              onChange={(e) => change({ [k]: +e.target.value })}
            />
          </label>
        ))}
        {(["taps", "river", "still"] as const).map((k, i) => (
          <label key={k}>
            {["Water drops", "River ambience", "Still scene"][i]}
            <input
              type="checkbox"
              checked={prefs[k]}
              onChange={() => change({ [k]: !prefs[k] })}
            />
          </label>
        ))}
        <label>
          Appearance
          <select
            value={prefs.theme}
            onChange={(e) =>
              change({ theme: e.target.value as Settings["theme"] })
            }
          >
            <option>system</option>
            <option value="light">Day</option>
            <option value="dark">Night</option>
          </select>
        </label>
        {warning && <p>{warning}</p>}
      </dialog>
    </main>
  );
}
