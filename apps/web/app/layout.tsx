import "./style.css";
import type { ReactNode } from "react";
export const metadata = {
  title: "Storyview · What if the places you loved could remember you too?",
  description:
    "A private scrapbook for the places you loved, and who you were in them. It stays on your phone.",
};
export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF4E9" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1B1C" },
  ],
};
// Chooses day or night before the first paint, so neither ever flashes.
const early = `try{var t=JSON.parse(localStorage.getItem("storyview.light-and-sound")||"{}").theme}catch(e){}
document.documentElement.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"`;
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: early }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
