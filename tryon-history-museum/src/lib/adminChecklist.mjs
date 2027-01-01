import { dayHref } from "./museumMonth.mjs";
import { checklist, dueDate } from "./treasurer.mjs";

const monthPattern = /^20\d\d-(0[1-9]|1[0-2])$/;
const appointmentPattern = /\b(appointment|install(?:ation)?|repair|service visit|delivery)\b/i;
const boardPattern = /\b(board meeting|board of directors meeting|museum board)\b/i;
const dayBefore = (date, days) => new Date(Date.parse(`${date}T12:00:00Z`) - days * 86400000).toISOString().slice(0, 10);
const monthEnd = (month) => {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10);
};
const dollars = (cents) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

// Calendar events are suggestions, never evidence that the work is complete.
// Financial completions come from the existing Treasurer workspace.
export function buildAdminChecklist({ today, month = today.slice(0, 7), events, openings, state, canFinance }) {
  const end = monthEnd(month);
  const tasks = [];
  const add = (task) => tasks.push({ ...task, done: Boolean(state?.adminDone?.[`${month}/${task.key}`]) });

  if (events) {
    const current = events.filter((event) => event.date.startsWith(month));
    const board = current.filter((event) => boardPattern.test(event.summary) && !/cancelled|canceled/i.test(event.summary));
    if (!board.length) {
      add({ key: "board-calendar", title: "Confirm this month’s board meeting date", detail: "No board meeting is on the Museum calendar.", category: "Board", due: null, href: `/admin/calendar?month=${month}`, link: "Check calendar", manual: false });
    }
    for (const event of board.filter((item) => item.date >= today)) {
      const date = event.date;
      add({ key: `board-agenda:${date}`, title: "Prepare board meeting agenda", detail: `Before the ${date} board meeting · calendar reminder`, category: "Board", due: dayBefore(date, 7), href: dayHref(date), link: "View meeting", manual: true });
      add({ key: `board-minutes:${date}`, title: "Circulate prior meeting minutes", detail: `Before the ${date} board meeting · confirm the prior meeting’s record`, category: "Board", due: dayBefore(date, 7), href: dayHref(date), link: "View meeting", manual: true });
    }
    for (const event of current.filter((item) => appointmentPattern.test(item.summary))) {
      const key = `appointment:${event.id || `${event.date}:${event.start}:${event.summary}`}`;
      add({ key, title: event.date < today ? `Follow up: ${event.summary}` : `Prepare for ${event.summary}`, detail: event.location || "Museum calendar appointment", category: "Appointment", due: event.date, href: dayHref(event.date), link: "View calendar", manual: true });
    }
  } else {
    add({ key: "calendar-unavailable", title: "Check Museum calendar", detail: "Calendar could not load; meeting and appointment reminders are incomplete.", category: "Calendar", due: null, href: "/admin/calendar", link: "Retry calendar", manual: false });
  }

  if (events && openings?.length) {
    const soon = dayBefore(today, -7);
    const gaps = openings.filter((shift) => shift.date.startsWith(month) && shift.date >= today && shift.date <= soon && ["uncovered", "partial"].includes(shift.coverage.status));
    if (gaps.length) {
      add({ key: "docent-coverage", title: `${gaps.length} docent ${gaps.length === 1 ? "shift needs" : "shifts need"} coverage`, detail: `First opening ${gaps[0].date} · based on the Museum calendar`, category: "Docents", due: gaps[0].date, href: "/admin/dashboard#docent-coverage", link: "Review shifts", manual: false });
    }
  }

  for (const item of state?.adminTasks || []) {
    if (item.month !== month) continue;
    add({ key: `custom:${item.id}`, title: item.title, detail: item.detail || "One-time admin task", category: "Admin", due: item.due || null, href: null, link: null, manual: true, custom: true });
  }

  if (canFinance) {
    if (state) {
      const bills = (state.bills || []).filter((bill) => bill.start.slice(0, 7) <= month && (!bill.stop || month < bill.stop));
      for (const bill of bills) {
        tasks.push({ key: `bill:${bill.id}`, title: `Confirm ${bill.name} payment`, detail: `${dollars(bill.amount)} expected · ${bill.owner}`, category: "Bills", due: dueDate(bill, month), href: `/admin/treasurer?month=${month}#bills`, link: "Open bills", manual: false, done: Boolean(state.done?.[`${month}/${bill.id}`]) });
      }
      if (!bills.some((bill) => /\brent\b/i.test(bill.name))) {
        tasks.push({ key: "bill-schedule", title: "Confirm monthly rent payment", detail: "No rent bill is saved yet. Add the amount, due date, and owner in the Treasurer workspace.", category: "Bills", due: null, href: `/admin/treasurer?month=${month}#bills`, link: "Set up bills", manual: false, done: false });
      }
      for (const [index, category, due] of [[7, "Deposits", end], [0, "Deposits", null], [5, "Month-end", null]]) {
        tasks.push({ key: `treasurer:task${index}`, title: checklist[index], detail: "Confirm in the Treasurer workspace · bank activity is not checked automatically", category, due, href: `/admin/treasurer?month=${month}#tasks`, link: "Open checklist", manual: false, done: Boolean(state.done?.[`${month}/task${index}`]) });
      }
      for (const grant of state.grants || []) {
        if (grant.due?.slice(0, 7) === month) {
          tasks.push({ key: `grant:${grant.id}`, title: `Check grant reporting: ${grant.name}`, detail: `Deadline ${grant.due} · review award terms`, category: "Grants", due: grant.due, href: `/admin/treasurer?month=${month}#grants`, link: "Review grant", manual: false, done: false });
        }
      }
    } else {
      tasks.push({ key: "treasurer-unavailable", title: "Check bills and deposits", detail: "Treasurer workspace could not load; financial reminders are incomplete.", category: "Finance", due: null, href: "/admin/treasurer", link: "Open workspace", manual: false, done: false });
    }
  }

  const byDue = (a, b) => (a.due || "9999-12-31").localeCompare(b.due || "9999-12-31") || a.title.localeCompare(b.title);
  return { month, version: state?.version ?? 0, pending: tasks.filter((task) => !task.done).sort(byDue), completed: tasks.filter((task) => task.done).sort(byDue), trackingAvailable: Boolean(state) };
}

export function applyAdminChecklistChange(state, input, allowedKeys, user, now, id) {
  const { action, month, key } = input;
  if (!monthPattern.test(month)) throw Error("Month");
  state.adminTasks ||= [];
  state.adminDone ||= {};
  if (action === "add") {
    const title = String(input.title || "").trim();
    const detail = String(input.detail || "").trim();
    const due = String(input.due || "");
    const parsedDue = due ? Date.parse(`${due}T12:00:00Z`) : null;
    if (!title || title.length > 120 || detail.length > 240 || (due && (!/^20\d\d-\d\d-\d\d$/.test(due) || due.slice(0, 7) !== month || !Number.isFinite(parsedDue) || new Date(parsedDue).toISOString().slice(0, 10) !== due))) throw Error("Details");
    state.adminTasks.push({ id, month, title, detail, due: due || null, createdBy: user, createdAt: now });
  } else if (action === "toggle") {
    if (!allowedKeys.includes(key)) throw Error("Task");
    const slot = `${month}/${key}`;
    if (state.adminDone[slot]) delete state.adminDone[slot];
    else state.adminDone[slot] = { user, at: now };
  } else if (action === "remove") {
    const index = state.adminTasks.findIndex((item) => item.id === key && item.month === month);
    if (index < 0) throw Error("Task");
    state.adminTasks.splice(index, 1);
    delete state.adminDone[`${month}/custom:${key}`];
  } else throw Error("Action");
}
