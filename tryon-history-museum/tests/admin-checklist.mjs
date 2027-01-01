import test from "node:test";
import assert from "node:assert/strict";
import { buildAdminChecklist, applyAdminChecklistChange } from "../src/lib/adminChecklist.mjs";

const events = [
  { summary: "Monthly THM Board Meeting", date: "2027-01-14", start: "2027-01-14T17:30:00-05:00" },
  { summary: "Kinetic Fiber Install", date: "2027-01-08", start: "2027-01-08T13:00:00-05:00" },
  { summary: "THM Docent Shift (Mark)", date: "2027-01-02", start: "2027-01-02T13:00:00-05:00" },
];
const openings = [
  { date: "2027-01-02", coverage: { status: "covered" } },
  { date: "2027-01-09", coverage: { status: "uncovered" } },
];
const state = () => ({ version: 4, done: {}, bills: [{ id: "rent", name: "Rent", owner: "Treasurer", amount: 40000, start: "2026-12-05" }], grants: [], adminTasks: [], adminDone: {} });
const build = (workspace, today = "2027-01-02", canFinance = true, source = events) =>
  buildAdminChecklist({ today, events: source, openings, state: workspace, canFinance });

test("calendar, coverage, and Treasurer tasks become current-month review items", () => {
  const list = build(state());
  const byKey = Object.fromEntries(list.pending.map((task) => [task.key, task]));
  assert.equal(byKey["board-agenda:2027-01-14"].due, "2027-01-07");
  assert.equal(byKey["board-minutes:2027-01-14"].due, "2027-01-07");
  assert.match(byKey["appointment:2027-01-08:2027-01-08T13:00:00-05:00:Kinetic Fiber Install"].title, /Kinetic/);
  assert.equal(byKey["docent-coverage"].due, "2027-01-09");
  assert.equal(byKey["bill:rent"].due, "2027-01-05");
  assert.match(byKey["treasurer:task7"].title, /\$500/);
  assert.equal(byKey["treasurer:task7"].due, "2027-01-31");
});

test("month-specific completion never implies an actual payment or calendar booking", () => {
  const workspace = state();
  const jan = build(workspace);
  const allowed = jan.pending.filter((task) => task.manual).map((task) => task.key);
  applyAdminChecklistChange(workspace, { month: "2027-01", action: "toggle", key: "board-agenda:2027-01-14" }, allowed, "admin", "2027-01-02T00:00:00Z", "unused");
  assert.equal(build(workspace).completed.some((task) => task.key === "board-agenda:2027-01-14"), true);
  assert.equal(build(workspace).pending.some((task) => task.key === "bill:rent"), true);
  assert.throws(() => applyAdminChecklistChange(workspace, { month: "2027-01", action: "toggle", key: "bill:rent" }, allowed, "admin", "now", "unused"), /Task/);
  assert.equal(build(workspace, "2027-02-01", true, []).completed.length, 0);
  workspace.done["2027-01/rent"] = { at: "2027-01-05T00:00:00Z" };
  assert.equal(build(workspace).completed.some((task) => task.key === "bill:rent"), true);
});

test("January preparation can be viewed in December without recording December completions", () => {
  const workspace = state();
  const list = buildAdminChecklist({ today: "2026-12-31", month: "2027-01", events, openings, state: workspace, canFinance: true });
  assert.equal(list.month, "2027-01");
  assert.ok(list.pending.some((task) => task.key === "board-agenda:2027-01-14"));
  assert.ok(list.pending.some((task) => task.title.includes("Kinetic")));
  applyAdminChecklistChange(workspace, { month: list.month, action: "toggle", key: "board-agenda:2027-01-14" }, ["board-agenda:2027-01-14"], "admin", "2026-12-31T20:00:00Z", "unused");
  assert.ok(workspace.adminDone["2027-01/board-agenda:2027-01-14"]);
  assert.equal(workspace.adminDone["2026-12/board-agenda:2027-01-14"], undefined);
});

test("one-time tasks validate dates and can be removed without disturbing financial state", () => {
  const workspace = state();
  assert.throws(() => applyAdminChecklistChange(workspace, { month: "2027-01", action: "add", title: "Bad", due: "2027-01-32" }, [], "admin", "now", "id"), /Details/);
  applyAdminChecklistChange(workspace, { month: "2027-01", action: "add", title: "Confirm locksmith visit", due: "2027-01-12" }, [], "admin", "now", "id");
  assert.equal(build(workspace).pending.find((task) => task.key === "custom:id").due, "2027-01-12");
  applyAdminChecklistChange(workspace, { month: "2027-01", action: "remove", key: "id" }, [], "admin", "now", "unused");
  assert.equal(build(workspace).pending.some((task) => task.key === "custom:id"), false);
  assert.equal(workspace.bills.length, 1);
});

test("calendar failure does not invent uncovered shifts or expose bills to board-only access", () => {
  const list = buildAdminChecklist({ today: "2027-01-01", events: null, openings, state: state(), canFinance: false });
  assert.ok(list.pending.some((task) => task.key === "calendar-unavailable"));
  assert.ok(!list.pending.some((task) => task.key === "docent-coverage" || task.key === "bill:rent"));
});

test("a missing rent schedule stays a setup reminder even when other bills exist", () => {
  const workspace = state();
  workspace.bills[0].name = "Internet";
  const list = build(workspace);
  assert.ok(list.pending.some((task) => task.key === "bill-schedule"));
  assert.ok(list.pending.some((task) => task.key === "bill:rent"));
});
