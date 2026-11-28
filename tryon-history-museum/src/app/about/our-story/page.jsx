import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import BulletinFeature from "@/components/BulletinFeature";
import { Section } from "@/components/brand";
import { getSiteSettings } from "@/sanity/lib/siteSettings";

export const revalidate = 60;

export const metadata = {
  title: "Our Story | Tryon History Museum",
  description:
    "How a group of dedicated Tryon residents came together in 2013 to build a museum worthy of this town's remarkable history.",
};

const timeline = [
  {
    date: "August 2013",
    text: "Tryon residents form the Museum\u2019s first board.",
  },
  {
    date: "June 2015",
    text: "The Museum finds a home in the former Tryon Painters & Sculptors Gallery.",
  },
  {
    date: "September 26, 2015",
    text: "Neighbors gather on Maple Street for opening night.",
  },
];

const pillars = [
  {
    heading: "Tryon\u2019s history",
    body: "The places, events, and everyday life that shaped our town.",
  },
  {
    heading: "The people who made it",
    body: "Neighbors, builders, artists, and leaders whose work still resonates.",
  },
  {
    heading: "Living memory",
    body: "Stories passed down, preserved here, and still growing.",
  },
];

const closingLinks = [
  { label: "Plan Your Visit", href: "/visit" },
  { label: "Support the Museum", href: "/donate" },
  { label: "Meet the Board", href: "/board" },
];

export default async function OurStoryPage() {
  const siteSettings = await getSiteSettings();

  return (
    <main id="main-content">
      <Nav />

      {/* ── OPENING SPREAD ───────────────────────────────────────────── */}
      <section className="bg-brand-cream pt-36 pb-20 md:pt-44 md:pb-24">
        <div className="mx-auto w-full max-w-[1200px] px-5 md:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
            <div>
              <div className="flex items-center gap-4">
                <p className="m-0 font-brand-body text-[11px] font-semibold uppercase tracking-[0.28em] text-brand-heritage">
                  Our Story
                </p>
                <span
                  aria-hidden="true"
                  className="h-px w-16 bg-tryon-gold/70"
                />
              </div>
              <h1 className="m-0 mt-8 font-brand-display text-[clamp(38px,5vw,62px)] font-normal leading-[1.12] text-brand-ink">
                A town this storied deserved a place to keep{" "}
                <em>its stories.</em>
              </h1>
            </div>

            <figure className="m-0">
              <div className="relative aspect-[800/557] w-full">
                <Image
                  src="/images/museum-rendering.jpg"
                  alt="Watercolor rendering of the Tryon Historical Museum storefront at 26 Maple Street"
                  fill
                  sizes="(min-width: 1024px) 560px, 100vw"
                  className="object-contain"
                  priority
                />
              </div>
              <figcaption className="mt-5 flex items-center justify-center gap-4">
                <span
                  aria-hidden="true"
                  className="h-px w-12 bg-tryon-gold/70"
                />
                <span className="font-display text-lg italic text-brand-ink/75">
                  26 Maple Street, Tryon
                </span>
                <span
                  aria-hidden="true"
                  className="h-px w-12 bg-tryon-gold/70"
                />
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ── FOUNDING TIMELINE ────────────────────────────────────────── */}
      <Section bg="cream" aria-labelledby="founding-heading">
        <div
          aria-hidden="true"
          className="mb-14 h-px bg-brand-ink/15 md:mb-18"
        />
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
          <div>
            <h2
              id="founding-heading"
              className="m-0 max-w-[14ch] font-brand-display text-[clamp(30px,3.6vw,44px)] font-normal leading-[1.15] text-brand-ink"
            >
              Built by the people who loved this place
            </h2>
          </div>
          <dl className="m-0 divide-y divide-brand-ink/10 border-y border-brand-ink/10">
            {timeline.map((entry) => (
              <div
                key={entry.date}
                className="grid grid-cols-1 gap-1.5 py-6 md:grid-cols-[190px_1fr] md:gap-8 md:py-7"
              >
                <dt className="font-brand-body text-[12px] font-semibold uppercase tracking-[0.14em] text-brand-heritage">
                  {entry.date}
                </dt>
                <dd className="m-0 font-display text-[19px] leading-[1.6] text-brand-ink/80">
                  {entry.text}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>

      {/* ── MAGAZINE FEATURE ─────────────────────────────────────────── */}
      <BulletinFeature
        variant="our-story"
        photoAvailable={fs.existsSync(
          path.join(
            process.cwd(),
            "public",
            "images",
            "future-for-the-past.jpg"
          )
        )}
      />

      {/* ── WHAT WE HOLD ─────────────────────────────────────────────── */}
      <Section bg="parchment" aria-labelledby="hold-heading">
        <div className="flex items-center gap-6">
          <h2
            id="hold-heading"
            className="m-0 shrink-0 font-display text-[clamp(34px,4vw,52px)] font-medium italic leading-[1.15] text-brand-ink"
          >
            What we hold
          </h2>
          <span
            aria-hidden="true"
            className="h-px min-w-10 flex-1 bg-brand-ink/15"
          />
        </div>
        <div className="mt-12 grid grid-cols-1 gap-10 md:mt-16 md:grid-cols-3 md:gap-0 md:divide-x md:divide-brand-ink/15">
          {pillars.map((col, i) => (
            <div
              key={col.heading}
              className={`border-t border-brand-ink/15 pt-8 first:border-t-0 first:pt-0 md:border-t-0 md:px-10 md:pt-0 ${
                i === 0 ? "md:pl-0" : ""
              } ${i === pillars.length - 1 ? "md:pr-0" : ""}`}
            >
              <h3 className="m-0 font-display text-[24px] font-semibold italic leading-snug text-brand-heritage">
                {col.heading}
              </h3>
              <p className="m-0 mt-3 font-brand-body text-[15px] leading-[1.75] text-brand-ink/70">
                {col.body}
              </p>
            </div>
          ))}
        </div>
      </Section>

      {/* ── CLOSING LINKS ────────────────────────────────────────────── */}
      <Section bg="cream" className="py-14 md:py-16">
        <nav
          aria-label="Continue exploring"
          className="flex flex-col items-center justify-center gap-5 border-t border-brand-ink/15 pt-10 sm:flex-row sm:gap-12"
        >
          {closingLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="font-brand-body text-[13px] font-semibold uppercase tracking-[0.12em] text-brand-ink/70 no-underline transition-colors hover:text-brand-heritage focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-heritage"
            >
              {link.label} &rarr;
            </Link>
          ))}
        </nav>
      </Section>

      <Footer siteSettings={siteSettings} />
    </main>
  );
}
