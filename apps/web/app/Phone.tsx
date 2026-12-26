import { useState } from "react";

// Real screens from the Android build, filled with the fictional sample.
const views = [
  {
    key: "home",
    title: "A light for every memory",
    text: "Home is a river. Each light on it opens something you kept.",
    alt: "The app’s home: a river scene with small lights, and a list of boards.",
  },
  {
    key: "board",
    title: "A table, not a feed",
    text: "Hold a memory to move it. Tie two together with a thread.",
    alt: "A board in the app with two photographs joined by a thread.",
  },
  {
    key: "memory",
    title: "Seasons and feelings, in your words",
    text: "Say when it was, or don’t. The app never guesses how you felt.",
    alt: "A memory in the app with its year, season and feeling above a photograph.",
  },
  {
    key: "years",
    title: "Then & now",
    text: "Two years of one place, side by side.",
    alt: "The app comparing photographs from two years.",
  },
];
export default function Phone({ tap }: { tap: (step: number) => void }) {
  const [at, show] = useState(0);
  return (
    <section id="app" className="phone wrap">
      <div className="device rise">
        {views.map((v, i) => (
          <div
            key={v.key}
            className={i === at ? "on" : ""}
            aria-hidden={i !== at}
          >
            <img loading="lazy" src={`/app/${v.key}-day.jpg`} alt={v.alt} />
            <img
              loading="lazy"
              className="after"
              src={`/app/${v.key}-night.jpg`}
              alt=""
            />
          </div>
        ))}
      </div>
      <div className="rise">
        <h2>Quiet enough to come back to.</h2>
        <div className="views" role="group" aria-label="Look inside the app">
          {views.map((v, i) => (
            <button
              key={v.key}
              aria-pressed={i === at}
              onClick={() => {
                show(i);
                tap(i);
              }}
            >
              <b>{v.title}</b>
              <span>{v.text}</span>
            </button>
          ))}
        </div>
        <p className="promise">
          It stays on your phone. No account, no feed, no streaks, and nothing
          that calls you back.
        </p>
      </div>
    </section>
  );
}
