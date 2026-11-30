import Image from "next/image";
import { Section } from "@/components/brand";

const ARTICLE_URL =
  "https://tryondailybulletin.com/2026/06/03/a-future-for-the-past-tryon-history-museum/";

/**
 * Editorial magazine-spread feature promoting the Tryon Daily Bulletin
 * article "A Future for the Past". Sits directly above the support band
 * and shares its 1200px container via <Section> so the photograph's left
 * edge aligns with the support content below.
 *
 * variant="home" (default): homepage treatment — gold rule after the
 * publication line, teaser before the "Story by" byline, navy link.
 *
 * variant="our-story": Our Story page treatment — credit line directly
 * beneath the headline followed by a short gold rule, tighter teaser
 * copy, and a brick-red article link.
 *
 * Falls back to a neutral parchment placeholder if
 * public/images/future-for-the-past.jpg is absent.
 */
export default function BulletinFeature({
  photoAvailable = false,
  variant = "home",
}) {
  const ourStory = variant === "our-story";
  return (
    <Section id="bulletin-feature" bg="cream" aria-labelledby="bulletin-feature-heading">
      <div className="grid grid-cols-1 items-center gap-10 md:gap-14 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
        {/* Photograph */}
        <div className="w-full">
          {photoAvailable ? (
            <div className="relative aspect-[4/3] w-full overflow-hidden md:aspect-square">
              <Image
                src="/images/future-for-the-past.jpg"
                alt="Two weathered, hand-painted wooden chicken figures in red, blue, and yellow standing on a wooden shelf"
                fill
                className="object-cover"
                sizes="(min-width: 1024px) 520px, 100vw"
              />
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="flex aspect-[4/3] w-full items-center justify-center border border-brand-ink/10 bg-gradient-to-br from-brand-parchment to-brand-cream md:aspect-square"
            >
              <span className="font-brand-secondary text-[11px] font-semibold uppercase tracking-[0.25em] text-brand-ink/35">
                Photograph forthcoming
              </span>
            </div>
          )}
        </div>

        {/* Text column */}
        <div>
          {ourStory ? (
            <p className="m-0 font-brand-body text-[12px] font-semibold uppercase tracking-[0.18em] text-[#1B2A3E]">
              Life in Our Foothills &middot; June 2026
            </p>
          ) : (
            <div className="flex items-center gap-4">
              <p className="m-0 shrink-0 font-brand-body text-[12px] font-semibold uppercase tracking-[0.18em] text-[#1B2A3E]">
                Life in Our Foothills &middot; June 2026
              </p>
              <span aria-hidden="true" className="h-px min-w-10 flex-1 bg-[#C4A35A]/70" />
            </div>
          )}

          <h2
            id="bulletin-feature-heading"
            className="m-0 mt-6 max-w-[11ch] font-brand-display text-[clamp(38px,5vw,58px)] font-normal leading-[1.1] text-[#1B2A3E]"
          >
            A Future for the Past
          </h2>

          {ourStory && (
            <>
              <p className="m-0 mt-4 font-display text-lg italic text-[#1B2A3E]/75">
                Story and photography by Kirk Gollwitzer
              </p>
              <span
                aria-hidden="true"
                className="mt-5 block h-px w-14 bg-[#C4A35A]/70"
              />
            </>
          )}

          <p className="m-0 mt-6 max-w-[560px] font-display text-[clamp(17px,1.6vw,20px)] leading-[1.7] text-[#1B2A3E]/80">
            {ourStory ? (
              <>
                Wanda May, Dick Callaway, and Heather Brady share what the
                Museum keeps and the stories Tryon is still uncovering.
              </>
            ) : (
              <>
                It took Wanda May a year of living in Tryon to discover there
                were streets above Trade Street. In this June feature, Kirk
                Gollwitzer sits down with Wanda, Dick Callaway, and Heather
                Brady for a conversation about what we&rsquo;re still
                discovering about Tryon, and who will remember it.
              </>
            )}
          </p>

          {!ourStory && (
            <p className="m-0 mt-5 font-display text-lg italic text-[#1B2A3E]/70">
              Story by Kirk Gollwitzer
            </p>
          )}

          <p className="m-0 mt-7">
            <a
              href={ARTICLE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={
                ourStory
                  ? "font-brand-body text-[15px] font-semibold text-brand-heritage underline decoration-brand-heritage/50 underline-offset-4 transition-colors hover:text-brand-ink hover:decoration-brand-ink/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-heritage"
                  : "font-brand-body text-[15px] font-semibold text-[#1B2A3E] underline decoration-[#1B2A3E]/50 underline-offset-4 transition-colors hover:text-brand-heritage hover:decoration-brand-heritage/60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B2A3E]"
              }
            >
              Read the feature in the Tryon Daily Bulletin
              <span aria-hidden="true" className="ml-1.5 inline-block align-top text-[0.85em]">
                &#8599;
              </span>
            </a>
          </p>
        </div>
      </div>
    </Section>
  );
}
