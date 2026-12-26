import type { Track } from "../context";
import { deck, current } from "../deck";
import type { Travel } from "../nav";
import { toast } from "../kit";
import { settingsChange } from "./Settings";

export const levels = { muted: true, master: 65 };
export const hush = (muted: boolean) =>
  settingsChange.run({ muted, master: levels.master || 65 });
// Choosing a song is asking for sound.
export function listen(nav: Travel, queue: Track[], key?: string, open = true) {
  if (!queue.length) return;
  nav.quiet();
  if (levels.muted || !levels.master) {
    hush(false);
    toast("Sound is on", {
      label: "Silence",
      act: () => hush(true),
    });
  }
  deck.play(queue, key);
  if (open || !current()?.path) nav.go("playing", {});
}
