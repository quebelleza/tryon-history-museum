"use client";
import InterestPicker from "./InterestPicker";
import { validTopics } from "@/lib/interests.mjs";
import { useEffect, useRef, useState } from "react";

export default function NewsletterAction({ action }) {
  const [token, setToken] = useState("");
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const busy = useRef(false);
  const [topics, setTopics] = useState([]);
  const [member, setMember] = useState(false);
  const managing = action === "preferences";
  const confirming = action === "confirm";
  useEffect(() => {
    const [value, preset] = window.location.hash.slice(1).split(".");
    if (!value) {
      setReady(true);
      return;
    }
    if (confirming && validTopics(preset?.split(",")))
      setTopics(preset.split(","));
    const isMember = preset === "member";
    setMember(isMember);
    if (/^[a-f0-9]{64}$/.test(value)) setToken(value);
    if (managing && /^[a-f0-9]{64}$/.test(value)) {
      fetch("/api/newsletter/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: value, member: isMember }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (!data.success) throw Error(data.error);
          setTopics(data.interests);
          setReady(true);
        })
        .catch((err) => setError(err.message));
    } else setReady(true);
    window.history.replaceState(null, "", window.location.pathname);
  }, [confirming, managing]);
  async function submit() {
    if (!token || busy.current) return;
    busy.current = true;
    setStatus("sending");
    setError("");
    try {
      const response = await fetch(`/api/newsletter/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          member,
          interests: confirming || managing ? topics : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok || data.success !== true)
        throw new Error(data.error || "Please try again.");
      setStatus("success");
    } catch (error) {
      setStatus("error");
      setError(
        error.message || "We could not save your choice. Please try again.",
      );
    } finally {
      busy.current = false;
    }
  }
  return (
    <main
      id="main-content"
      className="min-h-screen bg-tryon-cream px-5 py-16 text-tryon-black"
    >
      <div className="max-w-xl mx-auto bg-white border border-stone-200 p-6 sm:p-10">
        <a href="/" className="font-body text-sm underline">
          Tryon History Museum &amp; Visitor Center
        </a>
        <h1 className="font-display text-3xl mt-8 mb-5 text-[#7b2d26]">
          {status === "success"
            ? managing
              ? "Preferences saved"
              : confirming
                ? "You’re subscribed!"
                : "You’re unsubscribed"
            : managing
              ? "Your email preferences"
              : confirming
                ? "Stay Connected with the Tryon History Museum"
                : "Unsubscribe from Museum emails"}
        </h1>
        {status === "success" ? (
          <p role="status">
            {confirming || managing
              ? "Thank you! We’ll send you updates on your selected topics. You can change them from the preferences link in your emails."
              : "Your subscription or invitation has been canceled. Museum membership and essential account emails are unchanged."}
          </p>
        ) : (
          <>
            {ready && token && (confirming || managing) && (
              <>
                <p>
                  Choose one or more topics.{" "}
                  {confirming
                    ? "Your subscription begins when you confirm below."
                    : "You can change your choices at any time."}
                </p>
                <InterestPicker
                  value={topics}
                  onChange={setTopics}
                  disabled={status === "sending"}
                />
              </>
            )}
            {ready && !token ? (
              <p role="alert">Please open the full link from your email.</p>
            ) : (
              <button
                type="button"
                onClick={submit}
                disabled={
                  !ready ||
                  status === "sending" ||
                  ((confirming || managing) && !topics.length)
                }
                className="bg-[#7B2D26] text-white font-body text-base px-6 py-3 disabled:opacity-60"
              >
                {status === "sending"
                  ? "Saving…"
                  : managing
                    ? "Save My Preferences"
                    : confirming
                      ? "Confirm My Subscription"
                      : "Unsubscribe"}
              </button>
            )}
            {token && managing && (
              <a
                className="block underline mt-4"
                href={
                  member
                    ? "/member/unsubscribe#" + token
                    : "/newsletter/unsubscribe#" + token
                }
              >
                Unsubscribe from all Museum marketing emails
              </a>
            )}
            {token && action === "unsubscribe" && (
              <a
                className="block underline mt-4"
                href={"/newsletter/preferences#" + token}
              >
                Manage preferences for an active subscription
              </a>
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
          <a
            className="underline break-all"
            href="mailto:info@tryonhistorymuseum.org"
          >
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
