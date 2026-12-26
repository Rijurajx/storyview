import type { DB, Place } from "./store.ts";

// Quiet rules for an invitation after a visit. Times are epoch milliseconds.
const minute = 60000;
export const dwell = 10 * minute;
export const pause = 20 * minute;
export const cooldown = 3 * 24 * 60 * minute;
const expiry = 3 * 24 * 60 * minute;
export type Visit = {
  id: number;
  place: number;
  arrived: number;
  departed: number | null;
  due: number | null;
  notice: string | null;
};
const visitAt = (db: DB, place: number) =>
  db.getAllSync<Visit>("SELECT * FROM visits WHERE place=?", place)[0] as
    Visit | undefined;
const drop = (db: DB, id: number) =>
  db.runSync("DELETE FROM visits WHERE id=?", id);

// Between nine at night and nine in the morning, wait for morning.
export function gentleHour(time: number) {
  const d = new Date(time);
  if (d.getHours() >= 9 && d.getHours() < 21) return time;
  if (d.getHours() >= 21) d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d.getTime();
}
// Returns a scheduled notice to cancel, if this is a return before it was shown.
export function arrive(db: DB, place: number, time: number) {
  const [row] = db.getAllSync<Place>("SELECT * FROM places WHERE id=?", place);
  if (!row?.monitor) return null;
  const open = visitAt(db, place);
  if (open) {
    const stale =
      open.departed === null
        ? time - open.arrived > 24 * 60 * minute
        : time >= (open.due ?? 0);
    if (!stale) {
      if (open.departed !== null)
        db.runSync(
          "UPDATE visits SET departed=NULL,due=NULL,notice=NULL WHERE id=?",
          open.id,
        );
      return open.notice;
    }
    drop(db, open.id);
  }
  db.runSync("INSERT INTO visits(place,arrived) VALUES(?,?)", place, time);
  return null;
}
// Returns when to invite, or null for a quick pass, a repeat or a rest period.
export function leave(db: DB, place: number, time: number) {
  const open = visitAt(db, place);
  if (!open || open.departed !== null) return null;
  const [row] = db.getAllSync<Place>("SELECT * FROM places WHERE id=?", place);
  const local = (t: number) => {
    const d = new Date(t);
    return new Date(t - d.getTimezoneOffset() * minute)
      .toISOString()
      .slice(0, 16)
      .replace("T", " ");
  };
  const written = db.getAllSync(
    "SELECT 1 FROM memories WHERE place_id=?1 AND stamp BETWEEN ?2 AND ?3 UNION ALL SELECT 1 FROM parts WHERE place_id=?1 AND stamp BETWEEN ?2 AND ?3",
    place,
    local(open.arrived),
    local(time),
  ).length;
  if (
    !row?.monitor ||
    time - open.arrived < dwell ||
    time - open.arrived > 24 * 60 * minute ||
    (row.prompted !== null && time - row.prompted < cooldown) ||
    written
  ) {
    drop(db, open.id);
    return null;
  }
  const due = gentleHour(time + pause);
  db.runSync(
    "UPDATE visits SET departed=?,due=? WHERE id=?",
    time,
    due,
    open.id,
  );
  return due;
}
export function noticed(db: DB, place: number, notice: string) {
  db.runSync("UPDATE visits SET notice=? WHERE place=?", notice, place);
}
// At most one invitation. Older ones pass by without a word.
export function invitation(db: DB, time: number) {
  db.runSync(
    "DELETE FROM visits WHERE (due IS NOT NULL AND due<?) OR (due IS NULL AND arrived<?)",
    time - expiry,
    time - expiry,
  );
  return db.getAllSync<Visit & { name: string }>(
    "SELECT v.*,p.name FROM visits v JOIN places p ON p.id=v.place WHERE v.due<=? ORDER BY v.due DESC LIMIT 1",
    time,
  )[0] as (Visit & { name: string }) | undefined;
}
export function answer(db: DB, visit: Pick<Visit, "id" | "place">, t: number) {
  db.runSync("UPDATE places SET prompted=? WHERE id=?", t, visit.place);
  drop(db, visit.id);
}
export const watched = (db: DB) =>
  db.getAllSync<Place>(
    "SELECT * FROM places WHERE monitor=1 AND lat IS NOT NULL ORDER BY id DESC LIMIT 20",
  );
