"use client";
import { useState, useRef } from "react";
import { readCsv, uniqueEmails } from "@/lib/invitation-import.mjs";
import { previewInvite } from "@/lib/newsletter-email.mjs";

const preview = previewInvite("");
const button =
  "border px-4 py-2 cursor-pointer disabled:opacity-50 disabled:cursor-default";
async function post(body) {
  const response = await fetch("/api/admin/email-list", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(
      new Error(data.error || "Unable to complete the request."),
      { sent: data.sent, skipped: data.skipped },
    );
  return data;
}
export default function InvitationPanel({ onDone, busy, setBusy }) {
  const [text, setText] = useState("");
  const [review, setReview] = useState(null);
  const [notice, setNotice] = useState("");
  const [summary, setSummary] = useState("");
  const [approved, setApproved] = useState(false);
  const [sending, setSending] = useState(false);
  const stop = useRef(false);
  const eligible =
    review?.filter((r) => r.status === "new").map((r) => r.email) || [];
  function reset(value) {
    setText(value);
    setReview(null);
    setApproved(false);
    setNotice("");
    setSummary("");
  }
  async function loadFile(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    reset("");
    setBusy(true);
    try {
      const { emails, duplicates, excluded } = readCsv(await file.text());
      setText(emails.join("\n"));
      setSummary(
        emails.length +
          " unique addresses · " +
          duplicates +
          " duplicates · " +
          excluded +
          " excluded by file status",
      );
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function check() {
    setBusy(true);
    setNotice("");
    setReview(null);
    setApproved(false);
    try {
      const emails = uniqueEmails(text.split(/[\s,;]+/));
      const { results } = await post({ action: "check", emails });
      setReview(results);
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function test() {
    setBusy(true);
    setNotice("");
    try {
      const data = await post({ action: "test" });
      setNotice("Test sent to " + data.recipient + ". Links are inactive.");
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    if (
      busy ||
      !approved ||
      !eligible.length ||
      !window.confirm("Send " + eligible.length + " invitations now?")
    )
      return;
    setBusy(true);
    setSending(true);
    stop.current = false;
    let sent = 0,
      skipped = 0;
    const progress = () =>
      sent +
      " accepted by email provider · " +
      skipped +
      " skipped · " +
      (eligible.length - sent - skipped) +
      " remaining or unverified";
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    try {
      for (let i = 0; i < eligible.length && !stop.current; i += 10) {
        setNotice(progress() + ". Keep this tab open.");
        const data = await post({
          action: "add",
          approved: true,
          emails: eligible.slice(i, i + 10),
        });
        sent += data.sent;
        skipped += data.skipped;
      }
      setNotice(
        progress() +
          (sent + skipped === eligible.length
            ? ". Finished."
            : ". Paused. Review again to resume."),
      );
    } catch (e) {
      sent += e.sent || 0;
      skipped += e.skipped || 0;
      setNotice(
        progress() + ". " + e.message + " Review again before resuming.",
      );
    } finally {
      window.removeEventListener("beforeunload", warn);
      setApproved(false);
      setReview(null);
      setSending(false);
      setBusy(false);
      onDone();
    }
  }
  return (
    <section className="bg-[#faf7f1] p-5 mb-8 font-body text-sm leading-relaxed">
      <h2 className="font-display text-2xl mb-3">Invite subscribers</h2>
      <p>
        Use an active subscriber export with an Email column, or paste addresses
        below. Include only people who have expressed interest. Check your
        sending allowance before starting.
      </p>
      <input
        type="file"
        aria-label="Choose CSV"
        accept=".csv,.txt"
        onChange={loadFile}
        disabled={busy}
        className="my-4 max-w-full"
      />
      <p>{summary}</p>
      <textarea
        className="border w-full p-3 bg-white mb-2"
        aria-label="Invitation addresses"
        rows={4}
        disabled={busy}
        value={text}
        onChange={(e) => reset(e.target.value)}
        placeholder="One address per line"
      />
      <button
        disabled={busy || !text.trim()}
        className={button}
        onClick={check}
      >
        Review addresses
      </button>
      {review && (
        <div className="my-4">
          {[
            "new",
            "member",
            "subscribed",
            "pending",
            "unsubscribed",
            "invalid",
          ].map((status) => {
            const names = review
              .filter((r) => r.status === status)
              .map((r) => r.email);
            return (
              names.length > 0 && (
                <details key={status}>
                  <summary className="cursor-pointer font-semibold">
                    {names.length}{" "}
                    {status === "new"
                      ? "eligible for invitation"
                      : status + " · skipped"}
                  </summary>
                  <div className="max-h-40 overflow-auto break-all">
                    {names.join(", ")}
                  </div>
                </details>
              )
            );
          })}
        </div>
      )}
      <div className="my-5 border bg-white p-3">
        <p className="mb-2">
          <b>Preview</b> · {preview.subject}
        </p>
        <iframe
          title="Invitation email preview"
          className="w-full h-[540px] border-0"
          sandbox=""
          srcDoc={preview.html.replace(
            "https://www.tryonhistorymuseum.org/images/",
            "/images/",
          )}
        />
        <button className={button} disabled={busy} onClick={test}>
          Send a test to my account
        </button>
      </div>
      {eligible.length > 0 && (
        <>
          <label className="block mb-3">
            <input
              type="checkbox"
              disabled={busy}
              checked={approved}
              onChange={(e) => setApproved(e.target.checked)}
            />{" "}
            I’ve reviewed the invitation and these {eligible.length} eligible
            addresses. Only send to this group.
          </label>
          {sending ? (
            <button
              className={button}
              onClick={() => {
                stop.current = true;
                setNotice("Stopping after the current batch…");
              }}
            >
              Pause after this batch
            </button>
          ) : (
            <button
              className={button + " bg-[#7b2d26] text-white"}
              disabled={!approved || busy}
              onClick={send}
            >
              Send {eligible.length} invitations
            </button>
          )}
        </>
      )}
      <p role="status" className="my-3 font-semibold text-[#7b2d26]">
        {notice}
      </p>
    </section>
  );
}
