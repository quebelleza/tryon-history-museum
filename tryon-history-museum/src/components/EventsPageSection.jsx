"use client";

import Link from "next/link";
import { Eyebrow, DisplayHeadline, ButtonLink } from "@/components/brand";
import { JAMIE_LAVAL_EVENT } from "@/lib/events/jamieLaval";
import { partitionEvents } from "@/lib/events/status";

const STATIC_EVENTS = [
  {
    _id: JAMIE_LAVAL_EVENT.id,
    title: JAMIE_LAVAL_EVENT.title,
    date: JAMIE_LAVAL_EVENT.date,
    eventType: JAMIE_LAVAL_EVENT.eventType,
    description: JAMIE_LAVAL_EVENT.description,
    time: JAMIE_LAVAL_EVENT.listingTime,
    location: JAMIE_LAVAL_EVENT.listingLocation,
    slug: { current: JAMIE_LAVAL_EVENT.slug },
  },
  {
    _id: "nc-rev-war-static",
    title: "NC and the Revolutionary War",
    date: "2026-07-23",
    eventType: "Tales of Tryon",
    description: "Join filmmaker John Oliver for an evening exploration of North Carolina's pivotal role in the Revolutionary War — and the stories that connect Tryon's own landscape to the birth of a nation.",
    time: "Doors 4:00 pm · Lecture 5:00 pm",
    location: "Holy Cross Episcopal Church · Tryon NC",
    slug: { current: "nc-revolutionary-war" },
  },
];

function EventCard({ event, isPast }) {
  const slug = event.slug?.current;
  const date = event.date && new Date(event.date + "T12:00:00");
  const linked = !isPast && slug;

  return (
    <article className={`relative flex min-w-0 gap-4 border border-brand-ink/10 p-5 md:gap-7 md:p-8 ${isPast ? "bg-brand-cream" : "bg-brand-parchment"}`}>
      {date && (
        <time
          dateTime={event.date}
          className="shrink-0 border-r border-brand-ink/15 pr-4 text-center md:pr-7"
        >
          <span className="sr-only">{date.toLocaleDateString("en-US", { dateStyle: "full" })}</span>
          <span aria-hidden="true" className="block font-brand-display text-[30px] font-bold leading-none text-brand-heritage">
            {date.getDate()}
          </span>
          <span aria-hidden="true" className="mt-2 block font-brand-secondary text-xs font-semibold uppercase tracking-widest text-brand-ink/80">
            {date.toLocaleDateString("en-US", { month: "short" })}
            <span className="mt-1 block font-normal">{date.getFullYear()}</span>
          </span>
        </time>
      )}
      <div className="min-w-0 break-words font-brand-body text-[15px] leading-relaxed text-brand-ink/80">
        <p className="mb-2 font-brand-secondary text-[11px] font-semibold uppercase tracking-[0.15em] text-brand-heritage">
          {event.eventType || "Event"}
        </p>
        <h3 className="mb-3 font-brand-display text-2xl font-normal leading-tight text-brand-ink">
          {linked ? (
            <Link href={`/events/${slug}`} className="after:absolute after:inset-0 hover:text-brand-heritage hover:underline underline-offset-4">
              {event.title} <span aria-hidden="true">&rarr;</span>
            </Link>
          ) : event.title}
        </h3>
        {event.time && <p className="font-semibold">{event.time}</p>}
        {event.location && <p>{event.location}</p>}
        {event.description && <p className="mt-3">{event.description}</p>}
      </div>
    </article>
  );
}

function EventList({ events, isPast = false }) {
  return (
    <div className={`mt-9 grid grid-cols-1 gap-6 ${events.length > 1 ? "lg:grid-cols-2" : ""}`}>
      {events.map((event) => (
        <EventCard key={event._id || event.title} event={event} isPast={isPast} />
      ))}
    </div>
  );
}

function ProgramFeature({ event }) {
  const slug = event?.slug?.current;

  return (
    <div className="min-w-0 bg-brand-heritage p-2 text-brand-cream">
      <div className="flex h-full flex-col items-center justify-center gap-4 border border-brand-cream/50 px-5 py-8 text-center sm:px-9 sm:py-10">
        {event ? (
          <>
            <p className="font-brand-secondary text-xs font-semibold uppercase tracking-[0.2em]">
              Up Next
            </p>
            {event.date && (
              <time dateTime={event.date} className="font-brand-display text-xl italic">
                {new Date(event.date + "T12:00:00").toLocaleDateString("en-US", { dateStyle: "full" })}
              </time>
            )}
            <DisplayHeadline tone="cream" size="md" className="w-full break-words">
              {event.title}
            </DisplayHeadline>
            <div className="w-full break-words font-brand-body text-[15px] leading-relaxed">
              {event.eventType && <p className="mb-2 font-semibold">{event.eventType}</p>}
              {event.time && <p>{event.time}</p>}
              {event.location && <p>{event.location}</p>}
              {event.description && <p className="mt-3">{event.description}</p>}
            </div>
            {slug && <ButtonLink href={`/events/${slug}`} variant="light">Event Details</ButtonLink>}
          </>
        ) : (
          <>
            <svg viewBox="0 0 112 72" width="112" height="72" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <rect x="43" y="4" width="26" height="42" rx="13" />
              <path d="M37 28v5a19 19 0 0 0 38 0v-5M56 52v12m-13 3h26M49 64h14" />
              {[16, 21, 26, 31, 36].map(y => (
                <path key={y} d={`M44 ${y}h8m8 0h8`} />
              ))}
              <path d="M10 25h17m-10-12 11 5M17 37l11-5m57-7h17M84 18l11-5M84 32l11 5" />
            </svg>
            <p className="font-brand-secondary text-[11px] font-semibold uppercase tracking-[0.24em]">
              From the Lecture Archive
            </p>
            <DisplayHeadline tone="cream">Tales of Tryon</DisplayHeadline>
            <p className="max-w-sm font-brand-body text-[15px] leading-relaxed">
              Missed a talk? Pull up a chair and hear Tryon’s stories from
              the neighbors and historians who know them best.
            </p>
            <ButtonLink href="/tales-of-tryon" variant="light" className="mt-2">
              Browse Lectures
            </ButtonLink>
          </>
        )}
      </div>
    </div>
  );
}

export default function EventsPageSection({ events }) {
  const sanityEvents = events || [];
  const sanitySlugSet = new Set(sanityEvents.map((e) => e.slug?.current).filter(Boolean));
  const mergedEvents = [
    ...STATIC_EVENTS.filter((e) => !sanitySlugSet.has(e.slug?.current)),
    ...sanityEvents,
  ];

  // Shared status rule (America/New_York): in-progress events stay
  // upcoming until their actual end time. Computed at render time.
  const { upcoming, past } = partitionEvents(mergedEvents);

  const [next, ...later] = upcoming;

  return (
    <>
      <div className="bg-brand-cream text-brand-ink">
        <div className="mx-auto max-w-[1200px] px-5 pb-14 pt-32 md:px-8 md:pb-20 md:pt-40">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <header>
              <Eyebrow>Tryon History Museum</Eyebrow>
              <DisplayHeadline as="h1" size="xl">
                Events <span className="block italic text-brand-heritage">&amp; Programs</span>
              </DisplayHeadline>
              <div aria-hidden="true" className="my-7 flex max-w-[180px] items-center gap-2 text-brand-heritage">
                <span className="h-px w-12 bg-current" />
                <span className="h-2 w-2 rotate-45 bg-current" />
                <span className="h-px w-12 bg-current" />
              </div>
              <p className={`${next ? "hidden lg:block" : ""} max-w-lg font-brand-body text-[17px] leading-[1.75] text-brand-ink/80`}>
                Some of the best stories in Tryon come out after the talk,
                when someone in the audience says, “I remember that.”
              </p>
              <p className="mb-6 mt-4 max-w-lg font-brand-body text-base leading-relaxed text-brand-ink/80">
                {next
                  ? "Sign up for news about upcoming talks, tours, and special events."
                  : "We’re planning our next gathering. Sign up and we’ll let you know when the date is set."}
              </p>
              <ButtonLink href="/?interest=events#newsletter">Get Event Updates</ButtonLink>
            </header>
            <ProgramFeature event={next} />
          </div>

          {later.length > 0 && (
            <section className="mt-14 border-t border-brand-stone pt-10">
              <DisplayHeadline size="md">More Upcoming Events</DisplayHeadline>
              <EventList events={later} />
            </section>
          )}
        </div>
      </div>

      {past.length > 0 && (
        <section className="bg-brand-parchment py-14 md:py-20">
          <div className="mx-auto max-w-[1200px] px-5 md:px-8">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <DisplayHeadline>Past Events</DisplayHeadline>
              {next && (
                <Link href="/tales-of-tryon" className="border-b border-brand-heritage pb-1 font-brand-secondary text-sm font-semibold text-brand-heritage hover:text-brand-ink">
                  Browse the Tales of Tryon archive &rarr;
                </Link>
              )}
            </div>
            <EventList events={past} isPast />
          </div>
        </section>
      )}
    </>
  );
}
