import { useRef, useState } from "react";

export default function Postcard() {
  const [message, setMessage] = useState(
    "I still remember the sound of the oars.",
  );
  const [status, announce] = useState("");
  const card = useRef<HTMLElement>(null);
  async function save() {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 831;
      const ctx = canvas.getContext("2d")!;
      const paper = new Image();
      paper.src = "/river/postcard.jpg";
      await Promise.all([paper.decode(), document.fonts.load("76px Hand")]);
      ctx.drawImage(paper, 0, 0, 1280, 831);
      ctx.fillStyle = "#193529";
      ctx.font = "76px Hand";
      ctx.fillText("Dear Prinsep Ghat,", 86, 292);
      const lines: string[] = [];
      ctx.font = "62px Hand, serif";
      for (const paragraph of message.split("\n")) {
        let line = "";
        for (const word of paragraph.split(" ")) {
          const next = line ? line + " " + word : word;
          if (line && ctx.measureText(next).width > 1100) {
            lines.push(line);
            line = word;
          } else line = next;
        }
        lines.push(line);
      }
      if (lines.length > 5) {
        announce("Please shorten the letter to five lines.");
        return;
      }
      lines.forEach((line, i) => {
        ctx.fillText(line, 86, 390 + i * 87, 1100);
        ctx.fillRect(86, 404 + i * 87, 1100, 2);
      });
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = "A letter to Prinsep Ghat.png";
      link.click();
      announce("Postcard ready. Check your downloads.");
      if (
        !matchMedia("(prefers-reduced-motion: reduce)").matches &&
        !card.current?.closest(".still")
      )
        card.current?.animate(
          [
            { transform: "perspective(900px) rotateX(0)" },
            { transform: "perspective(900px) rotateX(55deg) scale(.88)" },
            { transform: "perspective(900px) rotateX(0)" },
          ],
          { duration: 600, easing: "ease-in-out" },
        );
    } catch {
      announce("Could not save the postcard. Your words are still here.");
    }
  }
  return (
    <article ref={card} className="card">
      <label htmlFor="words">Dear Prinsep Ghat,</label>
      <textarea
        value={message}
        onChange={(e) => {
          setMessage(e.target.value);
          announce("");
        }}
        id="words"
        aria-label="Your letter"
        maxLength={130}
        spellCheck={false}
        autoComplete="off"
      />
      <button onClick={save}>Fold &amp; save ↓</button>
      <small role="status">{status}</small>
    </article>
  );
}
