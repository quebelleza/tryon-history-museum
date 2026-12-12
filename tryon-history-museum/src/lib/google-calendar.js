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
export async function fetchCalendarEvents(timeMinISO, timeMaxISO, subjectToken) {
  const cfg = wifConfig(subjectToken);
  if (!cfg) return null;
  if (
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
    fields: "items(summary,description,status,start,end)",
  });
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CALENDAR_ID)}/events?${params}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok)
    throw new Error(`Google Calendar ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const items = (data.items || [])
    .filter((e) => e.status !== "cancelled")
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

export function docentCoverage(eventsOnDate) {
  const ev = (eventsOnDate || []).find(
    (e) => DOCENT_RE.test(e.summary) || DOCENT_RE.test(e.description)
  );
  if (!ev) return { status: "unknown" };
  if (VACANT_RE.test(ev.summary)) return { status: "needed" };
  // Real-world title shapes: "Docent — Jane", "THM Docent Shift (Jane)".
  const paren = PAREN_NAME_RE.exec(ev.summary);
  const name = paren
    ? paren[1].trim()
    : ev.summary.replace(/^.*?docent(?:\s*shift)?[:\s–—-]*/i, "").trim();
  return { status: "covered", name: name || "Assigned" };
}

// Docent rota entries are staffing, not programming — exclude them when
// choosing the next event to feature in the Up next panel.
export function isDocentEvent(e) {
  return DOCENT_RE.test(e.summary || "") || DOCENT_RE.test(e.description || "");
}
