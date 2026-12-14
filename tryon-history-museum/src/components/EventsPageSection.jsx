"use client";

import Link from "next/link";
import Image from "next/image";
import { Section, Eyebrow, DisplayHeadline, ButtonLink } from "@/components/brand";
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

  return (
    <>
      <header className="relative isolate overflow-hidden bg-brand-ink">
        <Image
          src="/images/trade-street-1946.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-ink/95 via-brand-ink/80 to-brand-ink/30" />
        <div className="relative mx-auto max-w-[1200px] px-5 pb-12 pt-40 md:px-8 md:pb-16 md:pt-52">
          <Eyebrow tone="stone">What&apos;s Happening</Eyebrow>
          <DisplayHeadline as="h1" size="xl" tone="cream">
            Events &amp; Programs
          </DisplayHeadline>
          <p className="mt-5 max-w-xl font-brand-body text-[17px] leading-relaxed text-brand-cream">
            Join us for Tales of Tryon, take a walking tour, or stop by the
            Museum for a special exhibit or community gathering.
          </p>
        </div>
      </header>

      <Section bg="cream">
        {upcoming.length ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-5">
              <DisplayHeadline>Upcoming Events</DisplayHeadline>
              <ButtonLink href="/#newsletter" variant="secondary">Get Event Updates</ButtonLink>
            </div>
            <EventList events={upcoming} />
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-7">
            <div className="max-w-2xl">
              <Eyebrow>Upcoming Events</Eyebrow>
              <DisplayHeadline>More stories are on the way.</DisplayHeadline>
              <p className="mt-4 font-brand-body text-[17px] leading-relaxed text-brand-ink/80">
                Sign up to hear when we announce the next Tales of Tryon
                program and other Museum events.
              </p>
            </div>
            <ButtonLink href="/#newsletter">Get Event Updates</ButtonLink>
          </div>
        )}
      </Section>

      {past.length > 0 && (
        <Section bg="parchment">
          <DisplayHeadline>Past Events</DisplayHeadline>
          <EventList events={past} isPast />
        </Section>
      )}
    </>
  );
}
