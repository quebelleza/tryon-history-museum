import fs from "node:fs";
import path from "node:path";
import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import FeaturedStories from "@/components/FeaturedStories";
import VisitMuseum from "@/components/VisitMuseum";
import EventsSection from "@/components/EventsSection";
import GiftShopFeature from "@/components/GiftShopFeature";
import BulletinFeature from "@/components/BulletinFeature";
import SupportSection from "@/components/SupportSection";
import NewsletterSection from "@/components/NewsletterSection";
import Footer from "@/components/Footer";
import { getUpcomingEvents } from "@/sanity/lib/events";
import { getAllMembershipTiers } from "@/sanity/lib/membershipTiers";
import { getSiteSettings } from "@/sanity/lib/siteSettings";
import { OrganizationJsonLd } from "@/components/JsonLd";

export const revalidate = 60; // refresh from Sanity every 60 seconds

export default async function Home() {
  const [sanityEvents, sanityTiers, siteSettings] = await Promise.all([
    getUpcomingEvents(4),
    getAllMembershipTiers(),
    getSiteSettings(),
  ]);

  return (
    <main id="main-content">
      <OrganizationJsonLd />
      <Nav />
      <Hero siteSettings={siteSettings} />
      <FeaturedStories />
      <VisitMuseum siteSettings={siteSettings} />
      <GiftShopFeature />
      <EventsSection events={sanityEvents} />
      <BulletinFeature
        photoAvailable={fs.existsSync(
          path.join(
            process.cwd(),
            "public",
            "images",
            "future-for-the-past.jpg"
          )
        )}
      />
      <SupportSection sanityTiers={sanityTiers} />
      <NewsletterSection />
      <Footer siteSettings={siteSettings} />
    </main>
  );
}
