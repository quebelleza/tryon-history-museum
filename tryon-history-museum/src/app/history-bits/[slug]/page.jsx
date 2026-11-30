import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { Eyebrow } from "@/components/brand";
import { historyBits, getBySlug } from "@/lib/historyBits";
import { getSiteSettings } from "@/sanity/lib/siteSettings";

const textLinkClasses =
  "font-brand-secondary text-[13px] font-semibold uppercase tracking-[0.12em] text-brand-heritage no-underline border-b border-brand-heritage pb-1 transition-colors hover:text-brand-ink hover:border-brand-ink";

export async function generateStaticParams() {
  return historyBits.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }) {
  const article = getBySlug(params.slug);
  if (!article) return {};
  return {
    title: `${article.title} | History Bits | Tryon History Museum`,
    description: article.excerpt,
  };
}

export default async function HistoryBitPage({ params }) {
  const article = getBySlug(params.slug);
  if (!article) notFound();

  const siteSettings = await getSiteSettings();

  const related = historyBits
    .filter((a) => a.category === article.category && a.slug !== article.slug)
    .slice(0, 2);

  const paragraphs = article.body.split("\n\n").filter(Boolean);
  const additionalImages = article.images ? article.images.slice(1) : [];

  return (
    <main id="main-content">
      <Nav />

      {/* ─── Hero ─── */}
      <section className="bg-brand-cream pt-32 pb-14 md:pt-40 md:pb-16">
        <div className="mx-auto w-full max-w-[1200px] px-5 md:px-8">
          <div className="max-w-[820px]">
            <Eyebrow>{article.categoryLabel}</Eyebrow>
            <h1 className="m-0 font-brand-display text-[clamp(34px,5vw,58px)] font-normal leading-[1.1] text-brand-ink">
              {article.title}
            </h1>
            <p className="m-0 mt-5 font-brand-display text-[clamp(18px,2.1vw,23px)] italic leading-[1.4] text-brand-heritage">
              {article.excerpt}
            </p>
          </div>
        </div>
      </section>

      {/* ─── Article body ─── */}
      <section className="bg-brand-cream">
        <div className="mx-auto w-full max-w-[720px] px-5 pb-16 md:px-8 md:pb-24">
          {/* Back link */}
          <Link
            href="/history-bits"
            className={`mb-10 inline-block ${textLinkClasses}`}
          >
            &larr; All History Bits
          </Link>

          {/* Lead image */}
          <div className="relative mb-10 aspect-[3/2] w-full overflow-hidden border border-brand-ink/10 bg-brand-parchment">
            <Image
              src={article.image}
              alt={article.title}
              fill
              className="object-cover"
              sizes="(max-width: 720px) 100vw, 720px"
              priority
            />
          </div>

          {/* Body text */}
          {paragraphs.map((para, i) => (
            <p
              key={i}
              className="mb-6 font-brand-body text-[16px] leading-[1.85] text-brand-ink/80 md:text-[17px]"
            >
              {para}
            </p>
          ))}

          {/* Additional images */}
          {additionalImages.length > 0 && (
            <div className="mt-12 grid grid-cols-2 gap-4">
              {additionalImages.map((src, i) => (
                <div
                  key={i}
                  className="relative aspect-[4/3] w-full overflow-hidden border border-brand-ink/10 bg-brand-parchment"
                >
                  <Image
                    src={src}
                    alt={`${article.title} — photo ${i + 2}`}
                    fill
                    className="object-cover"
                    sizes="(max-width: 720px) 50vw, 360px"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ─── More from category ─── */}
      {related.length > 0 && (
        <section className="bg-brand-parchment py-16 md:py-20">
          <div className="mx-auto w-full max-w-[1200px] px-5 md:px-8">
            <Eyebrow>More from {article.categoryLabel}</Eyebrow>
            <div className="mt-8 grid grid-cols-1 gap-10 sm:grid-cols-2 md:gap-12">
              {related.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`/history-bits/${rel.slug}`}
                  className="group block no-underline"
                >
                  <article>
                    <div className="relative aspect-[3/2] w-full overflow-hidden border border-brand-ink/10 bg-brand-cream">
                      <Image
                        src={rel.image}
                        alt={rel.title}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                        sizes="(max-width: 640px) 100vw, 50vw"
                      />
                    </div>
                    <p className="mb-2 mt-5 font-brand-secondary text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-heritage">
                      {rel.categoryLabel}
                    </p>
                    <h2 className="m-0 font-brand-display text-2xl font-normal leading-[1.2] text-brand-ink transition-colors group-hover:text-brand-heritage">
                      {rel.title}
                    </h2>
                    <p className="mb-4 mt-3 line-clamp-3 font-brand-body text-[15px] leading-[1.7] text-brand-ink/65">
                      {rel.excerpt}
                    </p>
                    <span className="font-brand-secondary text-[12px] font-semibold uppercase tracking-[0.14em] text-brand-heritage">
                      Read the story &rarr;
                    </span>
                  </article>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <Footer siteSettings={siteSettings} />
    </main>
  );
}
