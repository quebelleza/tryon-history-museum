import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { classify, readCsv } from "../src/lib/invitation-import.mjs";
import {
  buildConfirmationEmail,
  previewInvite,
} from "../src/lib/newsletter-email.mjs";
import {
  buildEmailList,
  applyEmailListFilters,
} from "../src/lib/email-list.js";
import { createNewsletterHandlers } from "../src/lib/newsletter.mjs";

test("580-row Substack file ignores notes, duplicate emails and suppressed statuses", () => {
  const source = Array.from(
    { length: 580 },
    (_, i) =>
      '"Reader, ' +
      i +
      '",reader' +
      i +
      "@example.org,active,extra@example.org",
  );
  const data = readCsv(
    [
      "Name,Email,Status,Notes",
      ...source,
      "Duplicate,READER1@example.org,free,",
      "No,reader2@example.org,unsubscribed,",
    ].join("\n"),
  );
  assert.equal(data.emails.length, 579);
  assert.equal(data.duplicates, 2);
  assert.equal(data.excluded, 1);
  assert.ok(!data.emails.includes("reader2@example.org"));
  assert.throws(() => readCsv("Name,Notes\nExample,never@example.org"));
  const rows = ["pending", "unsubscribed", "subscribed"].map((status, i) => ({
    email: data.emails[i],
    status,
  }));
  rows.push({ email: data.emails[3], source: "member", status: "subscribed" });
  assert.equal(
    classify(rows, data.emails).filter((r) => r.status === "new").length,
    575,
  );
});

test("invitation wording and inert preview differ from website signup", () => {
  const preview = previewInvite("test@example.org");
  assert.match(preview.text, /Tales of Tryon.*Substack.*website/);
  assert.doesNotMatch(preview.html, /href=|request this email/);
  assert.match(preview.html, /24 hours/);
  assert.doesNotMatch(buildConfirmationEmail("a", "b", "c").html, /Substack/);
});

test("event signup offers only events, invalid topics fail before any action", async () => {
  let message;
  const app = createNewsletterHandlers({
    verify: async () => true,
    rpc: async () => true,
    send: async (m) => {
      message = m;
    },
  });
  await app.subscribe({
    json: async () => ({
      email: "a@example.org",
      interests: ["events"],
      consent: true,
      turnstileToken: "ok",
    }),
  });
  assert.match(message.text, /confirm#[a-f0-9]{64}\.events\n/);
  for (const interests of [[], ["unlisted"], ["news", "news"]]) {
    assert.equal(
      (
        await app.action(
          { json: async () => ({ token: "f".repeat(64), interests }) },
          "confirm",
        )
      ).status,
      400,
    );
  }
});

test("full list paginates, deduplicates and limits topic exports to confirmed subscribers", async () => {
  const data = {
    members: [{ email: "ONE@example.org" }, { email: null }],
    member_mail_interests: [],
    newsletter_subscribers: Array.from({ length: 1100 }, (_, i) => ({
      email: i ? i + "@example.org" : "one@example.org",
      status: i === 1 ? "pending" : i === 2 ? "unsubscribed" : "subscribed",
      interests: ["history", "events"],
    })),
  };
  const list = await buildEmailList({
    from: (k) => ({
      select: () => ({
        order: () => ({ range: (i, j) => ({ data: data[k].slice(i, j + 1) }) }),
      }),
    }),
  });
  assert.equal(list.length, 1100);
  assert.equal(list[0].source, "member");
  assert.equal(
    applyEmailListFilters(list, { topics: "events,history" }).length,
    1098,
  );
  assert.equal(applyEmailListFilters(list, { topics: "shop" }).length, 0);
});

test("invitation, preferences, membership and opt-out lifecycle in PostgreSQL", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create table public.members(id uuid default gen_random_uuid(),email text);",
    );
    for (const file of [
      "015_newsletter",
      "018_member_email_opt_out",
      "020_newsletter_interests",
    ])
      await db.exec(
        await readFile("supabase/migrations/" + file + ".sql", "utf8"),
      );
    const call = async (name, ...args) =>
      (
        await db.query(
          "select public." +
            name +
            "(" +
            args.map((_, i) => "$" + (i + 1)).join(",") +
            ") as result",
          args,
        )
      ).rows[0].result;
    await db.exec(
      "insert into members(email,unsubscribe_hash) values ('A@example.org','member')",
    );
    assert.equal(
      await call("newsletter_invite", "a@example.org", "bad", "bad"),
      false,
    );
    assert.deepEqual(await call("mail_preferences", null, "member", ["shop"]), [
      "shop",
    ]);
    assert.equal(await call("member_email_unsubscribe", "member"), true);
    assert.equal(
      await call("mail_preferences", null, "member", ["news"]),
      null,
    );
    const email = "reader@example.org";
    assert.equal(
      await call("newsletter_invite", email, "confirm", "cancel"),
      true,
    );
    assert.equal(
      await call("newsletter_invite", email, "again", "again"),
      false,
    );
    assert.equal(
      await call("mail_preferences", "cancel", null, ["news"]),
      null,
    );
    assert.equal(await call("newsletter_choose", "confirm", ["bad"]), false);
    assert.equal(await call("newsletter_choose", "confirm", ["events"]), true);
    assert.equal(await call("newsletter_choose", "confirm", ["shop"]), false);
    assert.deepEqual(await call("mail_preferences", "cancel", null, null), [
      "events",
    ]);
    assert.deepEqual(
      await call("mail_preferences", "cancel", null, ["history", "shop"]),
      ["history", "shop"],
    );
    await db.exec("update newsletter_subscribers set export_hash='export'");
    assert.equal(await call("newsletter_unsubscribe", "export"), true);
    assert.equal(
      await call("mail_preferences", "cancel", null, ["giving"]),
      null,
    );
    assert.equal(
      await call("newsletter_invite", email, "retry", "retry"),
      false,
    );
    assert.equal(
      await call("newsletter_invite", "old@example.org", "old", "decline"),
      true,
    );
    await db.exec(
      "update newsletter_subscribers set confirmation_expires_at=now()-interval '1 second'",
    );
    assert.equal(await call("newsletter_choose", "old", ["news"]), false);
    assert.equal(await call("newsletter_unsubscribe", "decline"), true);
    await db.exec("set role anon");
    await assert.rejects(
      call(
        "newsletter_invite",
        "forbidden@example.org",
        "forbidden",
        "forbidden",
      ),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
