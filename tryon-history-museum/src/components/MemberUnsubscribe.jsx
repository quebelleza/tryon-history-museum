"use client";
import { useEffect, useRef, useState } from "react";

export default function MemberUnsubscribe() {
  const [token, setToken] = useState("");
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const busy = useRef(false);

  useEffect(() => {
    const value = window.location.hash.slice(1);
    if (/^[a-f0-9]{64}$/.test(value)) setToken(value);
    setReady(true);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  async function submit() {
    if (!token || busy.current) return;
    busy.current = true;
    setStatus("sending");
    setError("");
    try {
      const response = await fetch("/api/member-unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json();
      if (!response.ok || data.success !== true)
        throw new Error(data.error || "Please try again.");
      setStatus("success");
    } catch (err) {
      setStatus("error");
      setError(err.message || "We could not save your choice. Please try again.");
    } finally {
      busy.current = false;
    }
  }

  return (
    <main id="main-content" className="min-h-screen bg-tryon-cream px-5 py-16 text-tryon-black">
      <div className="max-w-xl mx-auto bg-white border border-stone-200 p-6 sm:p-10">
        <a href="/" className="font-body text-sm underline">
          Tryon History Museum &amp; Visitor Center
        </a>
        <h1 className="font-display text-3xl mt-8 mb-5">
          {status === "success" ? "You’re unsubscribed" : "Unsubscribe from museum emails"}
        </h1>
        {status === "success" ? (
          <p role="status" className="font-body text-base leading-relaxed">
            You will no longer receive museum news, event announcements, and
            stories from Tryon’s past. Membership receipts, renewal notices,
            and other essential account emails are unaffected.
          </p>
        ) : (
          <>
            <p className="font-body text-base leading-relaxed mb-6">
              Choose Unsubscribe below to stop all museum marketing emails.
              No login is needed, and this does not change your membership.
            </p>
            {ready && !token ? (
              <p role="alert">
                This link is incomplete. Open the full link from your email.
              </p>
            ) : (
              <button
                type="button"
                onClick={submit}
                disabled={!ready || status === "sending"}
                className="bg-[#7B2D26] text-white font-body text-base px-6 py-3 disabled:opacity-60"
              >
                {status === "sending" ? "Saving…" : "Unsubscribe"}
              </button>
            )}
            {error && (
              <p role="alert" className="font-body mt-5 text-red-800">
                {error}
              </p>
            )}
          </>
        )}
        <p className="font-body text-sm mt-8">
          Need help?{" "}
          <a className="underline break-all" href="mailto:info@tryonhistorymuseum.org">
            Email the museum
          </a>
          .
        </p>
        <a href="/" className="font-body inline-block mt-5 underline">
          Return to the museum website
        </a>
      </div>
    </main>
  );
}
