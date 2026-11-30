"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { historyBits, CATEGORIES } from "@/lib/historyBits";

export default function HistoryBitsGrid() {
  const [activeCategory, setActiveCategory] = useState("all");

  const filtered =
    activeCategory === "all"
      ? historyBits
      : historyBits.filter((a) => a.category === activeCategory);

  return (
    <section className="bg-brand-cream pb-20 md:pb-28">
      {/* Filter tabs */}
      <div className="mx-auto w-full max-w-[1200px] px-5 pb-10 md:px-8">
        <div className="flex flex-wrap gap-x-7 gap-y-3 border-t border-brand-ink/10 pt-7">
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.value;
            return (
              <button
                key={cat.value}
                onClick={() => setActiveCategory(cat.value)}
                aria-pressed={isActive}
                className={`cursor-pointer border-none bg-transparent p-0 pb-1 font-brand-body text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-heritage ${
                  isActive
                    ? "border-b-2 border-brand-heritage text-brand-heritage"
                    : "border-b-2 border-transparent text-brand-ink/45 hover:text-brand-ink"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Card grid */}
      <div className="mx-auto w-full max-w-[1200px] px-5 md:px-8">
        {filtered.length === 0 ? (
          <div className="border border-brand-ink/10 bg-brand-parchment/40 px-8 py-20 text-center">
            <p className="m-0 font-brand-body text-[15px] text-brand-ink/50">
              More stories coming soon. Check back as we continue migrating
              our archive.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 md:gap-12 lg:grid-cols-3">
            {filtered.map((article) => (
              <Link
                key={article.slug}
                href={`/history-bits/${article.slug}`}
                className="group block no-underline"
              >
                <article>
                  <div className="relative aspect-[3/2] w-full overflow-hidden border border-brand-ink/10 bg-brand-parchment">
                    <Image
                      src={article.image}
                      alt={article.title}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                  </div>
                  <p className="mb-2 mt-5 font-brand-secondary text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-heritage">
                    {article.categoryLabel}
                  </p>
                  <h2 className="m-0 font-brand-display text-2xl font-normal leading-[1.2] text-brand-ink transition-colors group-hover:text-brand-heritage">
                    {article.title}
                  </h2>
                  <p className="mb-4 mt-3 line-clamp-3 font-brand-body text-[15px] leading-[1.7] text-brand-ink/65">
                    {article.excerpt}
                  </p>
                  <span className="font-brand-secondary text-[12px] font-semibold uppercase tracking-[0.14em] text-brand-heritage">
                    Read the story &rarr;
                  </span>
                </article>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
