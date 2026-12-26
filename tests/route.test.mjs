import test from "node:test";
import assert from "node:assert/strict";
import { below, canLeave, start, top, travel } from "../apps/mobile/route.ts";

const push = (nav, name, params = {}) =>
  travel(nav, { type: "push", to: { name, params } });
const names = (nav) => nav.stacks[nav.tab].map((r) => r.name);

test("each tab remembers its pages, and back always leads home", () => {
  let nav = push(push(start(), "board", { id: 1 }), "memory", { id: 2 });
  nav = travel(nav, { type: "tab", tab: "places" });
  nav = push(nav, "place", { id: 3 });
  nav = travel(nav, { type: "tab", tab: "boards" });
  assert.deepEqual(names(nav), ["boards", "board", "memory"]);
  nav = travel(nav, { type: "tab", tab: "places" });
  nav = travel(travel(nav, { type: "back" }), { type: "back" });
  assert.equal(nav.tab, "boards");
  assert.equal(canLeave(nav), false);
  nav = travel(travel(nav, { type: "back" }), { type: "back" });
  assert.equal(canLeave(nav), true);
  assert.equal(travel(nav, { type: "back" }), nav);
});
test("double taps and circular threads never pile up pages", () => {
  let nav = push(push(start(), "memory", { id: 1 }), "memory", { id: 1 });
  assert.equal(names(nav).length, 2);
  nav = push(push(nav, "memory", { id: 2 }), "memory", { id: 1 });
  assert.deepEqual(top(nav).params, { id: 1 });
  assert.equal(names(nav).length, 2);
  nav = travel(push(nav, "board", { id: 4 }), { type: "tab", tab: "boards" });
  assert.deepEqual(names(nav), ["boards"]);
});
test("paging replaces a page and keeps the way back", () => {
  let nav = push(push(start(), "board", { id: 1 }), "memory", { id: 1 });
  nav = travel(nav, {
    type: "replace",
    to: { name: "memory", params: { id: 2 } },
    side: 1,
  });
  assert.equal(top(nav).side, 1);
  assert.equal(below(nav).name, "board");
  assert.equal(nav.leaving.length, 1);
  nav = travel(nav, { type: "gone", key: nav.leaving[0].key });
  assert.equal(nav.leaving.length, 0);
});
test("pages for deleted things close in every tab", () => {
  let nav = push(push(start(), "board", { id: 1 }), "memory", { id: 9 });
  nav = travel(nav, { type: "tab", tab: "moments" });
  nav = push(nav, "memory", { id: 9 });
  nav = push(nav, "details", { table: "memories", id: 9 });
  nav = travel(nav, {
    type: "prune",
    keep: (r) => !["memory", "details"].includes(r.name),
  });
  assert.deepEqual(names(nav), ["moments"]);
  assert.deepEqual(
    nav.stacks.boards.map((r) => r.name),
    ["boards", "board"],
  );
});
test("finishing a task returns to the page it began on", () => {
  let nav = push(push(start(), "memory", { id: 1 }), "held", { key: "a" });
  nav = travel(nav, {
    type: "replace",
    to: { name: "memory", params: { id: 1 } },
  });
  assert.deepEqual(names(nav), ["boards", "memory"]);
});
