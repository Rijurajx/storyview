import { useEffect, useRef, type ReactNode } from "react";

// The river, by day or by night. Light moves on it, and it answers a touch.
type Ring = { x: number; y: number; born: number; push: number };
const photo = { w: 1122, h: 700, horizon: 0.885, sun: 0.424, moon: 0.775 };
export default function Scene({
  dark,
  still,
  note,
  children,
}: {
  dark: boolean;
  still: boolean;
  note: (step: number) => void;
  children: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const plate = useRef<HTMLImageElement>(null);
  const rings = useRef<Ring[]>([]);
  const night = useRef(Number(dark));
  const goal = useRef(Number(dark));
  goal.current = Number(dark);
  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext("2d")!;
    const quiet =
      still || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0,
      seen = true,
      width = 0,
      height = 0;
    const seeded = (i: number, k: number) => {
      const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const size = () => {
      const scale = Math.min(devicePixelRatio, 2);
      width = el.clientWidth;
      height = el.clientHeight;
      el.width = width * scale;
      el.height = height * scale;
      g.setTransform(scale, 0, 0, scale, 0, 0);
      if (quiet) draw(4000);
    };
    const draw = (time: number) => {
      const s = time / 1000;
      night.current = quiet
        ? goal.current
        : night.current + (goal.current - night.current) * 0.03;
      const n = night.current;
      const p = plate.current!;
      const w = p.clientWidth,
        h = p.clientHeight;
      const zoom = Math.max(w / photo.w, h / photo.h);
      const span = photo.w * zoom;
      const left = (w - span) * 0.36;
      const shore = p.offsetTop + h - photo.h * zoom * (1 - photo.horizon);
      const light = left + span * (photo.sun + (photo.moon - photo.sun) * n);
      g.clearRect(0, 0, width, height);
      // Stars arrive one by one as the light goes.
      if (n > 0.02)
        for (let i = 0; i < 110; i++) {
          const a =
            Math.max(0, n * 1.6 - seeded(i, 3) * 0.6) *
            (0.35 + 0.35 * Math.sin(s * (0.4 + seeded(i, 4)) + i));
          if (a <= 0) continue;
          g.fillStyle = `rgba(255,246,222,${Math.min(0.9, a)})`;
          g.beginPath();
          g.arc(
            seeded(i, 1) * width,
            seeded(i, 2) ** 1.3 * shore * 0.7,
            0.5 + seeded(i, 5) * 1.1,
            0,
            7,
          );
          g.fill();
        }
      // Small waves, brighter under the sun or the moon.
      const depth = height - shore;
      for (let i = 0; i < 190; i++) {
        const row = (i * 0.618034) % 1;
        const near = i % 3 === 0;
        const reach = near ? (20 + row * 70) * (1 - n * 0.35) : width;
        const x =
          (near ? light : width / 2) +
          (seeded(i, 7) - 0.5) * (near ? 2 : 1) * reach +
          Math.sin(s * 0.5 + i) * (3 + row * 9);
        const y = shore + 4 + row * depth;
        const long = (6 + seeded(i, 8) * 26) * (0.4 + row * 1.5);
        const a =
          Math.max(0, Math.sin(s * (0.5 + seeded(i, 9) * 0.9) + i * 2.4)) *
          (near ? 0.6 * (1 - row) : 0.2 - n * 0.06);
        if (a < 0.02) continue;
        g.strokeStyle = near
          ? `rgba(255,${Math.round(226 - n * 4)},${Math.round(170 + n * 50)},${a})`
          : `rgba(${Math.round(255 - n * 105)},${Math.round(240 - n * 50)},${Math.round(224 - n * 20)},${a})`;
        g.lineWidth = 0.8 + row * 1.4;
        g.beginPath();
        g.moveTo(x - long, y);
        g.quadraticCurveTo(x, y - 1.6 - row, x + long, y);
        g.stroke();
      }
      rings.current = rings.current.filter((r) => time - r.born < 3200);
      for (const r of rings.current) {
        const flat = 0.2 + 0.12 * ((r.y - shore) / Math.max(1, depth));
        for (let k = 0; k < 3; k++) {
          const t = (time - r.born) / 3200 - k * 0.09;
          if (t <= 0) continue;
          const radius = (1 - (1 - t) ** 2.2) * 150 * r.push;
          g.strokeStyle = `rgba(255,244,218,${(1 - t) * (0.75 - k * 0.2)})`;
          g.lineWidth = 1.8 * (1 - t) + 0.3;
          g.beginPath();
          g.ellipse(r.x, r.y, radius, radius * flat, 0, 0, 7);
          g.stroke();
        }
      }
      // Fireflies by night, drifting seeds of light by day.
      for (let i = 0; i < 26; i++) {
        const x = (seeded(i, 11) + Math.sin(s * 0.09 + i * 1.7) * 0.03) * width;
        const y =
          shore * (0.62 + seeded(i, 12) * 0.5) +
          Math.sin(s * 0.33 + i * 2.1) * 16;
        const blink = Math.max(0, Math.sin(s * (0.35 + seeded(i, 13)) + i));
        const a = blink * (0.16 + n * 0.84);
        if (a < 0.03) continue;
        const r = 4 + n * 9;
        const glow = g.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, `rgba(255,240,190,${a})`);
        glow.addColorStop(0.25, `rgba(247,185,88,${a * 0.6})`);
        glow.addColorStop(1, "rgba(247,185,88,0)");
        g.fillStyle = glow;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    };
    const loop = (time: number) => {
      draw(time);
      frame = seen && !document.hidden ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => {
      if (!quiet && seen && !document.hidden && !frame)
        frame = requestAnimationFrame(loop);
    };
    const watch = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      wake();
    });
    watch.observe(el);
    const fit = new ResizeObserver(size);
    fit.observe(el);
    document.addEventListener("visibilitychange", wake);
    size();
    wake();
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      fit.disconnect();
      document.removeEventListener("visibilitychange", wake);
    };
  }, [still, still && dark]);
  return (
    <div
      className="scene"
      onPointerDown={(e) => {
        if ((e.target as Element).closest("a,button,input,h1,h2,p")) return;
        const box = canvas.current!.getBoundingClientRect();
        const x = e.clientX - box.left,
          y = e.clientY - box.top;
        if (y < box.height * 0.7) return;
        rings.current.push({
          x,
          y,
          born: performance.now(),
          push: 0.7 + (y / box.height) * 0.6,
        });
        note(Math.floor((x / box.width) * 9));
      }}
    >
      <div className="sky" aria-hidden="true">
        <i className="cloud" />
        <i className="cloud two" />
        <i className="sun" />
      </div>
      <div className="plates">
        <img
          ref={plate}
          src="/river/day.jpg"
          alt="A boatman rows across the Hooghly, with Howrah Bridge behind."
        />
        <img className="after" src="/river/night.jpg" alt="" />
      </div>
      <i className="moon" aria-hidden="true" />
      <canvas ref={canvas} aria-hidden="true" />
      <svg
        className="shore"
        viewBox="0 0 1440 90"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 38C240 4 420 62 700 40S1180 8 1440 34V90H0Z" />
        <path d="M0 60C300 34 520 82 820 60S1240 38 1440 62V90H0Z" />
      </svg>
      {children}
    </div>
  );
}
