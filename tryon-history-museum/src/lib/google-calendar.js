import { createSign } from "node:crypto";

// Read the THM Google Calendar via a service account the calendar is shared
// with. Config: GOOGLE_SERVICE_ACCOUNT_JSON (full key JSON) and optionally
// GOOGLE_CALENDAR_ID (defaults to the info@ calendar). Returns null when not
// configured so callers fall back to the manual behaviour.
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/calendar.readonly";
const CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID || "info@tryonhistorymuseum.org";
const CACHE_MS = 15 * 60 * 1000;

const cache = { token: null, tokenExp: 0, events: null };

function credentials() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed.client_email && parsed.private_key ? parsed : null;
  } catch {
    return null;
  }
}

async function accessToken(creds) {
  if (cache.token && cache.tokenExp > Date.now() + 60_000) return cache.token;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: creds.client_email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  })}`;
  const sign = createSign("RSA-SHA256");
  sign.update(unsigned);
  const assertion = `${unsigned}.${sign.sign(creds.private_key, "base64url")}`;

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${assertion}`,
  });
  if (!res.ok) throw new Error("Google auth failed");
  const data = await res.json();
  cache.token = data.access_token;
  cache.tokenExp = Date.now() + (data.expires_in || 3600) * 1000;
  return cache.token;
}

// Returns [{summary, description, date:'YYYY-MM-DD', start, end, allDay}] for
// events starting within [timeMinISO, timeMaxISO], or null when unconfigured.
export async function fetchCalendarEvents(timeMinISO, timeMaxISO) {
  const creds = credentials();
  if (!creds) return null;
  if (
    cache.events &&
    cache.events.at > Date.now() - CACHE_MS &&
    cache.events.min <= timeMinISO &&
    cache.events.max >= timeMaxISO
  )
    return cache.events.items;

  const token = await accessToken(creds);
  const params = new URLSearchParams({
    timeMin: timeMinISO,
    timeMax: timeMaxISO,
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "200",
    fields: "items(summary,description,start,end)",
  });
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CALENDAR_ID)}/events?${params}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error(`Google Calendar ${res.status}`);
  const data = await res.json();
  const items = (data.items || [])
    .map((e) => ({
      summary: e.summary || "",
      description: e.description || "",
      date: (e.start?.date || e.start?.dateTime || "").slice(0, 10),
      start: e.start?.dateTime || e.start?.date || null,
      allDay: Boolean(e.start?.date),
    }))
    .filter((e) => e.date);
  cache.events = { at: Date.now(), min: timeMinISO, max: timeMaxISO, items };
  return items;
}

// Docent-shift classification from event titles. Convention: an event whose
// summary mentions "docent" marks that date's shift; titles containing
// "needed"/"open"/"uncovered"/"tbd"/"vacancy" mean uncovered; anything else
// is treated as an assignment and the remainder of the title is the name.
const DOCENT_RE = /docent/i;
const VACANT_RE = /needed|uncovered|open shift|tbd|vacancy/i;

export function docentCoverage(eventsOnDate) {
  const ev = (eventsOnDate || []).find(
    (e) => DOCENT_RE.test(e.summary) || DOCENT_RE.test(e.description)
  );
  if (!ev) return { status: "unknown" };
  if (VACANT_RE.test(ev.summary)) return { status: "needed" };
  const name = ev.summary.replace(/^docent[:\s\u2013\u2014-]*/i, "").trim();
  return { status: "covered", name: name || "Assigned" };
}
