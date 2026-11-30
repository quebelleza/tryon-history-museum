import Image from "next/image";
import Link from "next/link";
import { Eyebrow, Section, ButtonLink } from "@/components/brand";

const SHOP_URL = "https://shop.tryonhistorymuseum.org/";
const SCADIN_STORY_URL =
  "https://tryondailybulletin.com/2026/10/01/a-glimpse-of-the-past-rediscovering-forgotten-iconic-images-by-r-henry-scadin/";

const textLinkClasses =
  "font-brand-secondary text-[13px] font-semibold uppercase tracking-[0.12em] text-brand-heritage no-underline border-b border-brand-heritage pb-1 transition-colors hover:text-brand-ink hover:border-brand-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-heritage";

const postcards = [
  {
    src: "/images/shop/scenery-postcard-front.jpg",
    alt: "'Scenery near Tryon, N.C.' Scadin verse-card — a mountain view framed by pressed flowers, ferns, and hand-lettered script",
  },
  {
    src: "/images/shop/pacolet-postcard-front.jpg",
    alt: "'Along the Banks of the Pacolet' Scadin verse-card — a riverside photograph with a color-tinted pressed flower and a hand-lettered verse",
  },
  {
    src: "/images/shop/logcabin-postcard-front.jpg",
    alt: "'Log Cabin Inn, Tryons, N.C.' Scadin postcard — the inn's porch photographed among bare trees, framed by a fern frond and pale blossoms",
  },
];

export default function GiftShopSection() {
  return (
    <>
      {/* ── OPENING ──────────────────────────────────────────────────── */}
      <section className="bg-brand-cream pt-36 pb-20 md:pt-44 md:pb-28">
        <div className="mx-auto w-full max-w-[1200px] px-5 md:px-8">
          <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-2 lg:gap-20">
            <div>
              <Eyebrow>Take a Piece of History Home</Eyebrow>
              <h1 className="m-0 font-brand-display text-[clamp(38px,5vw,58px)] font-normal leading-[1.1] text-brand-ink">
                Museum Gift Shop
              </h1>
              <p className="m-0 mt-4 font-brand-display text-[clamp(19px,2.2vw,25px)] italic leading-[1.35] text-brand-heritage">
                Help Tell Tryon&rsquo;s Story
              </p>
              <p className="m-0 mt-6 max-w-[520px] font-brand-body text-base leading-[1.75] text-brand-ink/75">
                Shop Scadin postcards and Museum apparel online, or visit our
                gift shop at 26 Maple Street in downtown Tryon.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-5">
                <ButtonLink href={SHOP_URL} variant="primary">
                  Shop Online
                </ButtonLink>
                <a href="#visit-shop" className={textLinkClasses}>
                  Visit the Shop in Person
                </a>
              </div>
            </div>

            {/* Layered postcard treatment */}
            <div className="relative mx-auto w-full max-w-[540px] pb-10">
              <div className="relative aspect-square w-[88%] rotate-[-2deg] overflow-hidden border border-brand-ink/10 bg-white shadow-[0_10px_30px_rgba(34,34,34,0.10)]">
                <Image
                  src="/images/shop/scenery-postcard-pair.jpg"
                  alt="Front and back of the 'Scenery near Tryon, N.C.' Scadin reproduction postcard — pressed flowers around a mountain view beside the hand-stamped 'Post Card' backing"
                  fill
                  className="object-cover"
                  sizes="(min-width: 1024px) 470px, 88vw"
                  priority
                />
              </div>
              <div className="absolute bottom-0 right-0 aspect-square w-[46%] rotate-[4deg] overflow-hidden border border-brand-ink/10 bg-white shadow-[0_8px_24px_rgba(34,34,34,0.14)]">
                <Image
                  src="/images/shop/pacolet-postcard-front.jpg"
                  alt="'Along the Banks of the Pacolet' Scadin verse-card with a hand-lettered poem beneath a riverside photograph"
                  fill
                  className="object-cover"
                  sizes="(min-width: 1024px) 250px, 46vw"
                  priority
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FEATURED STORY ───────────────────────────────────────────── */}
      <Section bg="parchment" aria-labelledby="scadin-heading">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <h2
              id="scadin-heading"
              className="m-0 font-brand-display text-[clamp(28px,3.4vw,42px)] font-normal leading-[1.15] text-brand-ink"
            >
              The Scadin Postcards
            </h2>
            <p className="m-0 mt-6 font-display text-[clamp(17px,1.6vw,19px)] leading-[1.75] text-brand-ink/80">
              In 2022, Susan Speight and John Vining made five trips to UNC
              Asheville&rsquo;s Ramsey Library to examine R. Henry
              Scadin&rsquo;s glass negatives. Among their finds were the
              Wild-flower Verse-cards that Henry and his wife, Kate, created
              more than a century ago. Cara Smithwick digitized selected
              images from the collection. Three of the Scadins&rsquo; designs
              are now available as reproduction postcards, with color added to
              the flowers and foliage in 2026.
            </p>
            <div className="mt-8 flex flex-col items-start gap-5">
              <a href={SCADIN_STORY_URL} className={textLinkClasses}>
                Read the Story Behind the Postcards
              </a>
              <a href={SHOP_URL} className={textLinkClasses}>
                Browse the Online Shop
              </a>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 self-center sm:gap-5">
            {postcards.map((card) => (
              <div
                key={card.src}
                className="relative aspect-square overflow-hidden border border-brand-ink/10 bg-white"
              >
                <Image
                  src={card.src}
                  alt={card.alt}
                  fill
                  className="object-cover"
                  sizes="(min-width: 1024px) 220px, 30vw"
                />
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* ── IN-PERSON VISIT ──────────────────────────────────────────── */}
      <Section id="visit-shop" bg="cream" aria-labelledby="visit-shop-heading">
        <div className="max-w-[680px]">
          <h2
            id="visit-shop-heading"
            className="m-0 font-brand-display text-[clamp(28px,3.4vw,42px)] font-normal leading-[1.15] text-brand-ink"
          >
            Visit the gift shop
          </h2>
          <p className="m-0 mt-6 font-brand-body text-base leading-[1.75] text-brand-ink/75">
            You&rsquo;ll find the gift shop inside the Tryon History Museum
            &amp; Visitor Center at 26 Maple Street in downtown Tryon.
          </p>
          <Link href="/visit" className={`mt-7 inline-block ${textLinkClasses}`}>
            Plan Your Visit &rarr;
          </Link>
        </div>
      </Section>
    </>
  );
}
