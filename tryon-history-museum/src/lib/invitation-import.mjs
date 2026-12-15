import Papa from "papaparse";

export const normalize = (email) =>
  String(email ?? "")
    .trim()
    .toLowerCase();
export const uniqueEmails = (emails) => [
  ...new Set(emails.map(normalize).filter(Boolean)),
];
export function readCsv(text) {
  const { data, errors } = Papa.parse(text, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "\t"],
  });
  if (!data.length || errors.some((e) => e.code !== "UndetectableDelimiter"))
    throw Error("Check the CSV format and try again.");
  const headers = data[0].map((h) => normalize(h).replace(/[ _-]/g, ""));
  const column = headers.findIndex((h) =>
    ["email", "emailaddress", "subscriberemail"].includes(h),
  );
  if (column < 0 && data.some((row) => row.length !== 1))
    throw Error("Use an Email column or one address per line.");
  const rows = column < 0 ? data : data.slice(1);
  const statuses = headers
    .map((h, i) =>
      [
        "status",
        "subscriptionstatus",
        "subscriberstatus",
        "emailstatus",
        "liststatus",
      ].includes(h)
        ? i
        : -1,
    )
    .filter((i) => i >= 0);
  const flags = headers
    .map((h, i) =>
      /^(unsubscribed|unsubscribedat|unsubscribeddate|unsubscribedon|suppressed|bounced|disabled|optedout)$/.test(
        h,
      )
        ? i
        : -1,
    )
    .filter((i) => i >= 0);
  const blocked = new Set();
  const emails = [];
  for (const row of rows) {
    if (column >= 0 && row.length !== headers.length)
      throw Error(
        "A CSV row has the wrong number of columns. Check the file before sending.",
      );
    const email = normalize(row[Math.max(0, column)]);
    if (!email) continue;
    if (
      statuses.some(
        (status) =>
          ![
            "active",
            "subscribed",
            "free",
            "paid",
            "comp",
            "complimentary",
            "founding",
          ].includes(normalize(row[status])),
      ) ||
      flags.some((i) => !["", "false", "no", "0"].includes(normalize(row[i])))
    )
      blocked.add(email);
    emails.push(email);
  }
  return {
    emails: uniqueEmails(emails).filter((e) => !blocked.has(e)),
    excluded: blocked.size,
    duplicates: emails.length - new Set(emails).size,
  };
}

export function classify(rows, emails) {
  const existing = new Map(rows.map((r) => [normalize(r.email), r]));
  return emails.map((email) => {
    const r = existing.get(email);
    const status =
      email.length > 254 ||
      !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)
        ? "invalid"
        : !r
          ? "new"
          : r.status === "unsubscribed"
            ? "unsubscribed"
            : r.source === "member"
              ? "member"
              : r.status;
    return { email, status };
  });
}
