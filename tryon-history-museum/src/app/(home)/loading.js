import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import FeaturedStories from "@/components/FeaturedStories";
import GiftShopFeature from "@/components/GiftShopFeature";
import BulletinFeature from "@/components/BulletinFeature";
import NewsletterSection from "@/components/NewsletterSection";
import Footer from "@/components/Footer";
import { SkeletonPulse, SkeletonText, EventCardSkeleton, TierCardSkeleton } from "@/components/Skeleton";

export default function HomeLoading() {
  return (
    <main id="main-content">
      <Nav />
      {/* Keep the above-the-fold geometry and LCP image identical while Sanity loads. */}
      <Hero siteSettings={null} />
      <FeaturedStories />

      {/* Visit skeleton */}
      <section className="bg-brand-parchment py-20 md:py-28">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8">
          <SkeletonPulse className="h-3 w-20 mb-4" />
          <SkeletonPulse className="h-10 w-64 mb-10" />
          <div className="grid grid-cols-1 gap-12 md:grid-cols-[1.2fr_1fr] md:gap-20">
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex justify-between py-3">
                  <SkeletonPulse className="h-4 w-24" />
                  <SkeletonPulse className="h-4 w-32" />
                </div>
              ))}
            </div>
            <SkeletonPulse className="h-60 w-full" />
          </div>
        </div>
      </section>

      <GiftShopFeature />

      {/* Events skeleton */}
      <section className="bg-brand-cream py-20 md:py-28">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8">
          <SkeletonPulse className="h-3 w-28 mb-4" />
          <SkeletonPulse className="h-10 w-56 mb-16" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <EventCardSkeleton />
          </div>
        </div>
      </section>

      <BulletinFeature photoAvailable />

      {/* Support skeleton */}
      <section className="bg-brand-heritage py-20 md:py-28">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8">
          <div className="text-center max-w-[560px] mx-auto mb-16">
            <SkeletonPulse className="h-3 w-32 mx-auto mb-4" style={{ background: "rgba(196,163,90,0.15)" }} />
            <SkeletonPulse className="h-10 w-72 mx-auto mb-5" style={{ background: "rgba(255,255,255,0.08)" }} />
          </div>
          <div className="mx-auto max-w-[380px]">
            <TierCardSkeleton />
          </div>
        </div>
      </section>
      <NewsletterSection />
      <Footer siteSettings={null} />
    </main>
  );
}
