// Read the THM Google Calendar via Workload Identity Federation — Vercel's
// per-request OIDC token is exchanged at Google STS and used to impersonate a
// service account the calendar is shared with. No keys are stored or issued.
//
// Config env vars:
//   GCP_PROJECT_NUMBER                  e.g. 123456789012
//   GCP_SERVICE_ACCOUNT_EMAIL           thm-website-reader@<project>.iam.gserviceaccount.com
//   GCP_WORKLOAD_IDENTITY_POOL_ID       e.g. vercel
//   GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID e.g. vercel
//   GOOGLE_CALENDAR_ID                  optional, defaults to the info@ calendar
// VERCEL_OIDC_TOKEN is injected by Vercel automatically on every invocation.
// Returns null when not configured so callers fall back to manual behaviour.
const STS_URL = "https://sts.googleapis.com/v1/token";
const SCOPE = "https://www.googleapis.com/auth/calendar.readonly";
const CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID || "info@tryonhistorymuseum.org";
const CACHE_MS = 15 * 60 * 1000;

const cache = { token: null, tokenExp: 0, events: null };

function wifConfig(subjectToken) {
  if (!subjectToken) subjectToken = process.env.VERCEL_OIDC_TOKEN;
  const { GCP_AUDIENCE, GCP_PROJECT_NUMBER, GCP_SERVICE_ACCOUNT_EMAIL, GCP_WORKLOAD_IDENTITY_POOL_ID, GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID } = process.env;
  if (!subjectToken || !GCP_SERVICE_ACCOUNT_EMAIL || !(GCP_AUDIENCE || (GCP_PROJECT_NUMBER && GCP_WORKLOAD_IDENTITY_POOL_ID && GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID)))
    return null;
  return {
    subjectToken,
    serviceAccount: GCP_SERVICE_ACCOUNT_EMAIL,
    audience: GCP_AUDIENCE
      ? GCP_AUDIENCE.replace(/^https:/, "")
      : `//iam.googleapis.com/projects/${GCP_PROJECT_NUMBER}/locations/global/workloadIdentityPools/${GCP_WORKLOAD_IDENTITY_POOL_ID}/providers/${GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID}`,
  };
}

// OIDC subject token → STS access token → impersonated SA access token.
async function accessToken(cfg) {
  if (cache.token && cache.tokenExp > Date.now() + 60_000) return cache.token;

  const stsRes = await fetch(STS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
      requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
      subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
      subjectToken: cfg.subjectToken,
      audience: cfg.audience,
      scope: "https://www.googleapis.com/auth/cloud-platform",
    }),
  });
  if (!stsRes.ok)
    throw new Error(`WIF token exchange ${stsRes.status}: ${(await stsRes.text()).slice(0, 300)}`);
  const stsToken = (await stsRes.json()).access_token;

  const impRes = await fetch(
    `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(cfg.serviceAccount)}:generateAccessToken`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${stsToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ scope: [SCOPE] }),
    }
  );
  if (!impRes.ok)
    throw new Error(`SA impersonation ${impRes.status}: ${(await impRes.text()).slice(0, 300)}`);
  const data = await impRes.json();
  cache.token = data.accessToken;
  cache.tokenExp = new Date(data.expireTime).getTime();
  return cache.token;
}

// Returns [{summary, description, date:'YYYY-MM-DD', start, allDay}] for
// events starting within [timeMinISO, timeMaxISO], or null when unconfigured.
// singleEvents expands recurring instances; cancelled instances are dropped.
export async function fetchCalendarEvents(timeMinISO, timeMaxISO, subjectToken, force, view="overview") {
  const cfg = wifConfig(subjectToken);
  if (!cfg) return null;
  if (
    view==="overview" && !force &&
    cache.events &&
    cache.events.at > Date.now() - CACHE_MS &&
    cache.events.min <= timeMinISO &&
    cache.events.max >= timeMaxISO
  )
    return cache.events.items;

  const token = await accessToken(cfg);
  const params = new URLSearchParams({
    timeMin: timeMinISO,
    timeMax: timeMaxISO,
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "200",
    fields: "nextPageToken,items(id,summary,description,status,start,end,location,htmlLink)",
  });
  const entries=[];
  do {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CALENDAR_ID)}/events?${params}`,
      { cache:"no-store", headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok)
      throw new Error(`Google Calendar ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    entries.push(...(data.items || []));
    if (!data.nextPageToken) break;
    params.set("pageToken",data.nextPageToken);
  } while (true);
  const seen = new Set();
  const items = entries
    .filter((e) => e.status !== "cancelled")
    .map((e) => ({
      id: e.id || null,
      summary: e.summary || "",
      description: e.description || "",
      date: (e.start?.date || e.start?.dateTime || "").slice(0, 10),
      start: e.start?.dateTime || e.start?.date || null,
      end: e.end?.dateTime || e.end?.date || null,
      allDay: Boolean(e.start?.date),
      location: e.location || null,
      htmlLink: e.htmlLink || null,
    }))
    .filter((e) => {
      if (!e.date) return false;
      const key = `${e.summary}|${e.date}|${e.start || ""}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  if (view==="overview") cache.events = { at: Date.now(), min: timeMinISO, max: timeMaxISO, items };
  return items;
}

// Timestamp (ms) of the last successful calendar fetch, for the header's
// "Calendar synced at …" indicator. Null when nothing has been loaded.
export function getCalendarSyncedAt() {
  return cache.events?.at || null;
}

// Diagnostics for the ?caldebug=1 view: which env vars reached the runtime.
export function calendarEnvStatus(oidcHeader) {
  const keys = ["VERCEL_OIDC_TOKEN", "GCP_AUDIENCE", "GCP_PROJECT_NUMBER", "GCP_SERVICE_ACCOUNT_EMAIL", "GCP_WORKLOAD_IDENTITY_POOL_ID", "GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID", "GOOGLE_CALENDAR_ID"];
  const out = { "x-vercel-oidc-token header": oidcHeader ? "present" : null };
  for (const k of keys) {
    const v = process.env[k];
    out[k] = v ? `${v.slice(0, 12)}…` : null;
  }
  return out;
}

// Docent-shift classification from event titles. Convention: an event whose
// summary mentions "docent" marks that date's shift; titles containing
// "needed"/"open"/"uncovered"/"tbd"/"vacancy" mean uncovered; anything else
// is treated as an assignment and the remainder of the title is the name.
const DOCENT_RE = /docent/i;
const VACANT_RE = /needed|uncovered|open shift|tbd|vacancy/i;
const PAREN_NAME_RE = /\(([^)]+)\)/;

function docentName(summary) {
  const paren = PAREN_NAME_RE.exec(summary);
  return (paren ? paren[1] : summary.replace(/^.*?docent(?:\s*shift)?[:\s–—-]*/i, "")).trim() || "Assigned";
}

const CLOSED_RE = /clos(e|ed)/i;

// Coverage for one operating shift. eventsOnDate: all calendar events on the
// shift date; shiftStart/shiftEnd: ISO datetimes bounding public hours.
// Bookings are docent-titled events that aren't vacancy markers; timed
// bookings contribute their overlap with the window, all-day bookings count
// as full coverage. Returns {status, names, fraction}.
export function shiftCoverage(eventsOnDate, shiftStart, shiftEnd) {
  const events = eventsOnDate || [];
  const bookings = events.filter((e) => DOCENT_RE.test(e.summary) && !VACANT_RE.test(e.summary));
  const closedOnly = events.some((e) => !isDocentEvent(e) && CLOSED_RE.test(e.summary));

  const s0 = Date.parse(shiftStart);
  const s1 = Date.parse(shiftEnd);
  if (bookings.length === 0)
    return { status: closedOnly ? "closed" : "uncovered", names: [], fraction: 0 };

  const intervals = [];
  const names = [];
  for (const b of bookings) {
    names.push(docentName(b.summary));
    if (b.allDay || !b.start || !b.end) {
      intervals.length = 0;
      intervals.push([s0, s1]);
      break;
    }
    const lo = Math.max(Date.parse(b.start), s0);
    const hi = Math.min(Date.parse(b.end), s1);
    if (hi > lo) intervals.push([lo, hi]);
  }

  intervals.sort((a, b) => a[0] - b[0]);
  let covered = 0;
  let cur = null;
  for (const iv of intervals) {
    if (!cur) { cur = iv; continue; }
    if (iv[0] <= cur[1]) cur[1] = Math.max(cur[1], iv[1]);
    else { covered += cur[1] - cur[0]; cur = iv; }
  }
  if (cur) covered += cur[1] - cur[0];

  const fraction = (s1 - s0) > 0 ? covered / (s1 - s0) : 0;
  const status = fraction >= 0.9 ? "covered" : fraction > 0 ? "partial" : "uncovered";
  return { status, names, fraction };
}

// Docent rota entries are staffing, not programming — exclude them when
// choosing the next event to feature in the Up next panel.
export function isDocentEvent(e) {
  return DOCENT_RE.test(e.summary || "") || DOCENT_RE.test(e.description || "");
}

