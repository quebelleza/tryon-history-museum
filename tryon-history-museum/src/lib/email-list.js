// Shared union of the two email populations: every member is on the list by
// default, plus newsletter-only subscribers. includeHashes adds the raw
// tokens needed to build unsubscribe URLs — only the export route uses it;
// the list API must never send tokens to the browser.
async function readAll(db, table, cols) {
  const rows = [];
  for (let start = 0; ; start += 500) {
    const { data, error } = await db
      .from(table)
      .select(cols)
      .order("email")
      .range(start, start + 499);
    if (error || !data) throw Error("Could not verify the email list.");
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

export async function buildEmailList(supabase, { includeHashes = false } = {}) {
  const memberCols =
    "id, first_name, last_name, email, status, membership_tier, email_opted_out_at, created_at" +
    (includeHashes ? ", unsubscribe_hash" : "");
  const subCols =
    "email, status, confirmed_at, unsubscribed_at, created_at, interests" +
    (includeHashes ? ", unsubscribe_hash" : "");

  const [rawMembers, subscribers, preferences] = await Promise.all([
    readAll(supabase, "members", memberCols),
    readAll(supabase, "newsletter_subscribers", subCols),
    readAll(supabase, "member_mail_interests", "email,interests"),
  ]);
  const choices = new Map(preferences.map((p) => [p.email, p.interests]));
  const byEmail = new Map();
  for (const member of rawMembers) {
    const email = member.email?.trim().toLowerCase();
    if (email && (!byEmail.has(email) || member.email_opted_out_at))
      byEmail.set(email, { ...member, email });
  }
  const members = [...byEmail.values()];

  const subByEmail = new Map((subscribers || []).map((s) => [s.email, s]));
  const rows = [];

  for (const m of members || []) {
    const nl = subByEmail.get(m.email);
    // Any opt-out signal in either stream suppresses the address entirely.
    const optedOut =
      Boolean(m.email_opted_out_at || nl?.unsubscribed_at) ||
      nl?.status === "unsubscribed";
    rows.push({
      email: m.email,
      name: `${m.first_name || ""} ${m.last_name || ""}`.trim(),
      source: "member",
      interests: optedOut
        ? []
        : (nl?.status === "subscribed" && nl.interests) ||
          choices.get(m.email) ||
          [],
      member_id: m.id,
      member_status: m.status,
      tier: m.membership_tier,
      status: optedOut ? "unsubscribed" : "subscribed",
      subscribed_at: nl?.confirmed_at || m.created_at,
      opted_out_at: m.email_opted_out_at || nl?.unsubscribed_at || null,
      ...(includeHashes ? { member_unsubscribe_hash: m.unsubscribe_hash } : {}),
    });
  }

  const memberEmails = new Set((members || []).map((m) => m.email));
  for (const s of subscribers || []) {
    if (memberEmails.has(s.email)) continue;
    rows.push({
      email: s.email,
      name: "",
      source: "newsletter",
      interests: s.status === "subscribed" ? s.interests || [] : [],
      ...(includeHashes ? { newsletter_hash: s.unsubscribe_hash } : {}),
      member_id: null,
      member_status: null,
      tier: null,
      status: s.status,
      subscribed_at: s.confirmed_at || s.created_at,
      opted_out_at: s.unsubscribed_at || null,
    });
  }

  return rows;
}

export function applyEmailListFilters(
  rows,
  { search, source, status, topics = "" },
) {
  const q = (search || "").trim().toLowerCase();
  return rows.filter((r) => {
    if (
      topics &&
      (r.status !== "subscribed" ||
        !topics.split(",").some((k) => r.interests.includes(k)))
    )
      return false;
    if (source && r.source !== source) return false;
    if (status && r.status !== status) return false;
    if (
      q &&
      !r.email.toLowerCase().includes(q) &&
      !r.name.toLowerCase().includes(q)
    )
      return false;
    return true;
  });
}
