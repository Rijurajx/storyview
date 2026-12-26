import { useEffect, useRef, useState } from "react";
import { sample } from "../../../packages/demo";
import { Icon } from "./icons";
import type { Touch } from "./sound";

// The app's table, small enough to try here. Nothing you move is stored.
type Spot = { x: number; y: number };
const wide: Spot[] = [
  { x: 5, y: 7 },
  { x: 58, y: 40 },
  { x: 57, y: 3 },
  { x: 24, y: 63 },
];
const tall: Spot[] = [
  { x: 1, y: 2 },
  { x: 40, y: 34 },
  { x: 51, y: 10 },
  { x: 6, y: 66 },
];
const names = [
  sample.memories[0].title,
  sample.memories[1].title,
  "A letter",
  "The boatman’s tune",
];
const threads = [
  [0, 2, ""],
  [0, 1, "the same evening"],
  [1, 3, ""],
] as const;
const details = [
  {
    photo: "/river/hands.jpg",
    alt: "Folding a boat from notebook paper",
    tags: ["July 2012", "Monsoon", "Joyful"],
  },
  {
    photo: "/river/ferry.jpg",
    alt: "A ferry crossing the Hooghly at dusk",
    tags: ["July 2012", "Monsoon", "Longing"],
  },
];
export default function Board({
  touch,
  playing,
  listen,
}: {
  touch: (kind: Touch, step?: number) => void;
  playing: boolean;
  listen: () => void;
}) {
  const table = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [spots, place] = useState(wide);
  const [order, lift] = useState([0, 1, 2, 3]);
  const [held, hold] = useState<number | null>(null);
  const [open, show] = useState(0);
  const [sizes, measure] = useState<{ w: number; h: number }[]>([]);
  const [area, survey] = useState({ w: 1, h: 1 });
  const drag = useRef({ id: -1, x: 0, y: 0, from: wide[0], moved: false });
  const moved = useRef(false);
  useEffect(() => {
    const small = matchMedia("(max-width: 720px)");
    const arrange = () => !moved.current && place(small.matches ? tall : wide);
    const look = () => {
      const el = table.current!;
      survey({ w: el.clientWidth, h: el.clientHeight });
      measure(
        [...el.querySelectorAll<HTMLElement>(".piece")].map((x) => ({
          w: x.offsetWidth,
          h: x.offsetHeight,
        })),
      );
    };
    arrange();
    const fit = new ResizeObserver(look);
    fit.observe(table.current!);
    table.current!.querySelectorAll(".piece").forEach((x) => fit.observe(x));
    small.addEventListener("change", arrange);
    return () => {
      fit.disconnect();
      small.removeEventListener("change", arrange);
    };
  }, []);
  const put = (i: number, x: number, y: number) => {
    moved.current = true;
    const size = sizes[i];
    place((all) =>
      all.map((s, k) =>
        k === i
          ? {
              x: Math.max(0, Math.min(100 - (size.w / area.w) * 100, x)),
              y: Math.max(0, Math.min(100 - (size.h / area.h) * 100, y)),
            }
          : s,
      ),
    );
  };
  const press = (i: number) => {
    if (i < 2) {
      touch("paper", i);
      show(i);
      dialog.current?.showModal();
    } else if (i === 2) {
      touch("fold");
      document.getElementById("letter")?.scrollIntoView();
    } else listen();
  };
  const middle = (i: number) => ({
    x: (spots[i].x / 100) * area.w + (sizes[i]?.w ?? 0) / 2,
    y: (spots[i].y / 100) * area.h + (sizes[i]?.h ?? 0) / 2,
  });
  const item = sample.memories[open];
  return (
    <section id="boards" className="boards wrap">
      <header className="rise">
        <h2>Lay them out like paper on a table.</h2>
        <p>
          A board holds what belongs together: photos, letters, a tune. Pick
          something up and move it. Tap to open it.
        </p>
      </header>
      <div className="table" ref={table}>
        <svg className="threads" aria-hidden="true">
          {sizes.length > 0 &&
            threads.map(([a, b, words]) => {
              const p = middle(a),
                q = middle(b);
              // Loose thread hangs below whichever end is lower.
              const low = Math.max(p.y, q.y) + 60 + Math.abs(p.x - q.x) * 0.12;
              const dx = (q.x - p.x) * 0.3;
              return (
                <g key={a + "-" + b}>
                  <path
                    d={`M${p.x} ${p.y}C${p.x + dx} ${low} ${q.x - dx} ${low} ${q.x} ${q.y}`}
                  />
                  {words && (
                    <text
                      x={(p.x + q.x) / 2}
                      y={(p.y + q.y) / 8 + low * 0.75 - 14}
                    >
                      {words}
                    </text>
                  )}
                </g>
              );
            })}
        </svg>
        {names.map((name, i) => (
          <button
            key={name}
            className={`piece piece${i}${held === i ? " held" : ""}`}
            aria-label={
              i === 3
                ? (playing ? "Pause " : "Play ") + "the boatman’s tune"
                : i === 2
                  ? "Open the letter"
                  : "Open " + name
            }
            aria-description="Arrow keys move it"
            style={{
              left: spots[i].x + "%",
              top: spots[i].y + "%",
              zIndex: order.indexOf(i) + 2,
            }}
            onPointerDown={(e) => {
              if (e.button) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = {
                id: i,
                x: e.clientX,
                y: e.clientY,
                from: spots[i],
                moved: false,
              };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (d.id !== i) return;
              const dx = e.clientX - d.x,
                dy = e.clientY - d.y;
              if (!d.moved) {
                if (Math.hypot(dx, dy) < 7) return;
                d.moved = true;
                hold(i);
                lift((all) => [...all.filter((k) => k !== i), i]);
                touch("lift");
              }
              put(
                i,
                d.from.x + (dx / area.w) * 100,
                d.from.y + (dy / area.h) * 100,
              );
            }}
            onPointerUp={() => {
              if (drag.current.moved) touch("note", i);
              drag.current.id = -1;
              hold(null);
            }}
            onPointerCancel={() => {
              drag.current.id = -1;
              hold(null);
            }}
            onClick={() => {
              // A drag also ends in a click. Only a real tap opens.
              if (drag.current.moved) return void (drag.current.moved = false);
              press(i);
            }}
            onKeyDown={(e) => {
              const step = {
                ArrowLeft: [-3, 0],
                ArrowRight: [3, 0],
                ArrowUp: [0, -3],
                ArrowDown: [0, 3],
              }[e.key];
              if (!step) return;
              e.preventDefault();
              put(i, spots[i].x + step[0], spots[i].y + step[1]);
            }}
          >
            {i < 2 ? (
              <span className="cutting">
                <img
                  draggable={false}
                  src={i ? "/river/ferry.jpg" : "/river/boat.jpg"}
                  alt=""
                />
                <b>{name}</b>
              </span>
            ) : (
              <img
                draggable={false}
                className={i === 3 && playing ? "spinning" : ""}
                src={i === 3 ? "/river/vinyl.png" : "/river/envelope.png"}
                alt=""
              />
            )}
          </button>
        ))}
      </div>
      <dialog
        className="sheet"
        ref={dialog}
        aria-label={item.title}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
      >
        <button
          className="round"
          aria-label="Close memory"
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" />
        </button>
        <h2>{item.title}</h2>
        <ul className="chips">
          {details[open].tags.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <img src={details[open].photo} alt={details[open].alt} />
        <p className="words">{item.note}</p>
        <button
          className="bubble soft"
          onClick={() => {
            touch("paper", open + 2);
            show(1 - open);
          }}
        >
          Next memory <Icon name="next" />
        </button>
      </dialog>
    </section>
  );
}
