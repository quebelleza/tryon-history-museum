"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Plus } from "lucide-react";

const RED = "#7B2D26";
const GOLD = "#9B722C";
const INK = "#1A1311";

function dueLabel(due, today) {
  if (!due) return "This month";
  const label = new Date(`${due}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (due < today) return `Overdue · ${label}`;
  if (due === today) return `Today · ${label}`;
  return `By ${label}`;
}

export default function AdminChecklist({ checklist, today, reload, onMonthChange }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [due, setDue] = useState("");
  const monthName = new Date(`${checklist.month}-01T12:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const currentMonth = today.slice(0, 7);
  const [year, number] = currentMonth.split("-").map(Number);
  const nextMonth = new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 7);
  const nextName = new Date(`${nextMonth}-01T12:00:00`).toLocaleDateString("en-US", { month: "long" });

  async function change(action, values = {}) {
    setBusy(values.key || action);
    setError("");
    try {
      const res = await fetch("/api/admin/checklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, month: checklist.month, version: checklist.version, ...values }),
      });
      const body = await res.json();
      if (!res.ok) {
        if (res.status === 409) await reload();
        throw Error(body.error || "Could not save. Please retry.");
      }
      await reload();
      if (action === "add") { setTitle(""); setDetail(""); setDue(""); setOpen(false); }
    } catch (err) {
      setError(err.message || "Could not save. Please retry.");
    } finally {
      setBusy(null);
    }
  }

  function row(task, done = false) {
    const isBusy = Boolean(busy);
    return (
      <div key={task.key} className="flex gap-3 py-3 border-b border-[#eee6df] last:border-b-0">
        {task.manual ? (
          <button type="button" disabled={isBusy} aria-label={`${done ? "Reopen" : "Complete"} ${task.title}`}
            onClick={() => change("toggle", { key: task.key })}
            className="shrink-0 mt-0.5 w-6 h-6 rounded border flex items-center justify-center cursor-pointer disabled:opacity-40"
            style={{ borderColor: done ? "#2D6A4F" : "#b9a99b", background: done ? "#2D6A4F" : "white", color: "white" }}>
            {done && <Check size={16} />}
          </button>
        ) : (
          <span aria-hidden="true" className="shrink-0 mt-2 w-2 h-2 rounded-full" style={{ background: task.category === "Docents" ? RED : GOLD, marginLeft: 8, marginRight: 8 }} />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <strong className={`font-body text-[15px] leading-snug ${done ? "line-through opacity-60" : ""}`} style={{ color: INK }}>{task.title}</strong>
            <span className="font-body text-[12px] whitespace-nowrap" style={{ color: task.due && task.due <= today && !done ? RED : "#766b63" }}>
              {done ? "Done" : dueLabel(task.due, today)}
            </span>
          </div>
          <div className="font-body text-[13px] mt-1 leading-snug" style={{ color: "#74665e" }}>{task.category} · {task.detail}</div>
          <div className="flex flex-wrap gap-4 mt-1.5">
            {task.href && task.link && (
              <Link href={task.href} className="font-body text-[13px] font-semibold no-underline hover:underline" style={{ color: GOLD }}>{task.link} →</Link>
            )}
            {task.custom && (
              <button type="button" disabled={isBusy} onClick={() => change("remove", { key: task.key.slice(7) })}
                className="font-body text-[13px] bg-transparent border-0 cursor-pointer disabled:opacity-40 p-0" style={{ color: "#766b63" }}>Remove</button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const visible = expanded ? checklist.pending : checklist.pending.slice(0, 6);
  return (
    <section className="p-6" style={{ background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.08)" }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <div>
          <h2 className="font-body text-[15px] uppercase font-semibold m-0" style={{ letterSpacing: "0.12em", color: "#A8584F" }}>Admin checklist</h2>
          <p className="font-body text-[13px] mt-1 mb-0" style={{ color: "#74665e" }}>
            {monthName} · {checklist.pending.length} to review{checklist.completed.length ? ` · ${checklist.completed.length} done` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => onMonthChange(checklist.month === currentMonth ? nextMonth : null)}
            className="font-body text-[13px] font-semibold bg-transparent border-none cursor-pointer" style={{ color: GOLD }}>
            {checklist.month === currentMonth ? `View ${nextName} →` : "← This month"}
          </button>
          <button type="button" onClick={() => setOpen((value) => !value)}
            className="font-body text-[13px] font-semibold bg-transparent border-none cursor-pointer flex items-center gap-1" style={{ color: GOLD }}>
            <Plus size={15} /> Add task
          </button>
        </div>
      </div>
      {open && (
        <form onSubmit={(event) => { event.preventDefault(); change("add", { title, detail, due }); }} className="mt-4 p-4 border border-[#e8ddd3] bg-[#FAF7F4] space-y-2">
          <label className="block font-body text-[13px] font-semibold">Task
            <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Confirm Kinetic installation" className="block mt-1 w-full p-2 border border-[#d7cbc1] bg-white" />
          </label>
          <label className="block font-body text-[13px] font-semibold">Details (optional)
            <input maxLength={240} value={detail} onChange={(event) => setDetail(event.target.value)} className="block mt-1 w-full p-2 border border-[#d7cbc1] bg-white" />
          </label>
          <label className="block font-body text-[13px] font-semibold">Due this month (optional)
            <input type="date" min={`${checklist.month}-01`} max={new Date(Date.UTC(Number(checklist.month.slice(0, 4)), Number(checklist.month.slice(5)), 0)).toISOString().slice(0, 10)} value={due} onChange={(event) => setDue(event.target.value)} className="block mt-1 p-2 border border-[#d7cbc1] bg-white" />
          </label>
          <p className="font-body text-[12px] text-stone-600">This adds a checklist task; appointments belong on the Museum calendar.</p>
          <button disabled={Boolean(busy)} className="font-body text-[13px] px-4 py-2 text-white disabled:opacity-50" style={{ background: RED }}>Save task</button>
        </form>
      )}
      {error && <p role="alert" className="font-body text-[13px] my-3" style={{ color: RED }}>{error}</p>}
      {checklist.pending.length ? <div className="mt-3">{visible.map((task) => row(task))}</div> : (
        <p className="font-body text-[15px] mt-4 mb-0" style={{ color: "#74665e" }}>Everything on this month’s checklist is reviewed.</p>
      )}
      {checklist.pending.length > 6 && (
        <button type="button" onClick={() => setExpanded((value) => !value)} className="font-body text-[13px] font-semibold mt-3 bg-transparent border-none cursor-pointer" style={{ color: GOLD }}>
          {expanded ? "Show fewer" : `Show ${checklist.pending.length - 6} more tasks`}
        </button>
      )}
      {checklist.completed.length > 0 && (
        <details className="font-body text-[13px] mt-5 pt-3 border-t border-[#eee6df]">
          <summary className="cursor-pointer font-semibold" style={{ color: GOLD }}>Completed this month ({checklist.completed.length})</summary>
          {checklist.completed.map((task) => row(task, true))}
        </details>
      )}
      <p className="font-body text-[12px] mt-5 mb-0 leading-snug" style={{ color: "#80736b" }}>
        Calendar reminders follow the Museum calendar. Bill and deposit checks are confirmed in the Treasurer’s workspace; they do not verify bank activity.
      </p>
    </section>
  );
}
