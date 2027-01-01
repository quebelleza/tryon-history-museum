import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { reportStore } from "@/lib/boardStorage";
import { loadWorkspace } from "@/lib/loadWorkspace.mjs";
import { fetchCalendarEvents } from "@/lib/google-calendar";
import { museumMonth } from "@/lib/museumMonth.mjs";
import { applyAdminChecklistChange, buildAdminChecklist } from "@/lib/adminChecklist.mjs";

export const dynamic = "force-dynamic";
const reply = (message, status) => NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request) {
  const { user, hasAdminAccess } = await verifyAdmin();
  if (!hasAdminAccess) return reply("Unauthorized", 403);

  let input;
  try { input = await request.json(); } catch { return reply("Invalid request", 400); }
  if (!input || typeof input !== "object") return reply("Invalid request", 400);
  const current = museumMonth();
  if (![current.month, current.next].includes(input.month)) return reply("The month changed. Reload the dashboard.", 409);
  const { today, month, start, end } = museumMonth(input.month);
  if (!Number.isSafeInteger(input.version) || input.version < 0) return reply("Reload the checklist.", 400);

  try {
    const store = await reportStore(true);
    const state = await loadWorkspace(store);
    if (state.version !== input.version) return reply("The checklist changed. Reload and try again.", 409);

    let allowedKeys = [];
    if (input.action === "toggle") {
      let events = null;
      try { events = await fetchCalendarEvents(start, end, (await headers()).get("x-vercel-oidc-token"), true, "month"); }
      catch { /* A saved custom task can still be checked during a calendar outage. */ }
      const list = buildAdminChecklist({ today, month, events, openings: [], state, canFinance: false });
      allowedKeys = [...list.pending, ...list.completed].filter((task) => task.manual).map((task) => task.key);
    }
    try { applyAdminChecklistChange(state, input, allowedKeys, user.id, new Date().toISOString(), randomUUID()); }
    catch { return reply("Check the task details and try again.", 400); }
    state.version++;
    state.updatedBy = user.id;
    state.updatedAt = new Date().toISOString();
    const filename = `workspace/${String(state.version).padStart(10, "0")}.json`;
    const result = await store.upload(filename, JSON.stringify(state), { contentType: "application/json", upsert: false });
    if (result.error) return reply("Someone else updated the checklist. Reload and try again.", 409);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return reply("Could not save the checklist. Reload and try again.", 503);
  }
}
