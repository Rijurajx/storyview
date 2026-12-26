import "./style.css";
import type { ReactNode } from "react";
export const metadata = {
  title: "Storyview · By the river",
  description: "Return to a bench by the river, fourteen years apart.",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
