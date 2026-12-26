import { useRef, useState } from "react";

export default function Time({ note }: { note: (step: number) => void }) {
  const [at, move] = useState(0);
  const tick = useRef(0);
  const go = (value: number) => {
    move(value);
    const next = Math.round(value / 20);
    if (next !== tick.current) note(next);
    tick.current = next;
  };
  const label = at < 50 ? 2012 : 2026;
  return (
    <section id="time" className="time wrap">
      <header className="rise">
        <h2>Some places wait for you.</h2>
        <p>
          Two children on a bench in 2012. The same bench in 2026, and a letter
          left on it. Slide between them.
        </p>
      </header>
      <div className="years">
        <button aria-pressed={at < 50} onClick={() => go(0)}>
          2012
        </button>
        <input
          type="range"
          min="0"
          max="100"
          value={at}
          aria-label="Between 2012 and 2026"
          aria-valuetext={String(label)}
          style={{ "--at": at + "%" } as React.CSSProperties}
          onChange={(e) => go(Number(e.target.value))}
        />
        <button aria-pressed={at >= 50} onClick={() => go(100)}>
          2026
        </button>
      </div>
      <figure className="print rise">
        <div>
          <img
            src="/2012.jpg"
            alt="Two children sit on a stone bench overlooking the Hooghly."
            aria-hidden={at > 60}
          />
          <img
            src="/2026.jpg"
            alt="A folded letter rests on the empty bench."
            aria-hidden={at < 40}
            style={{ opacity: at / 100 }}
          />
        </div>
        <figcaption key={label}>Prinsep Ghat, {label}</figcaption>
      </figure>
    </section>
  );
}
