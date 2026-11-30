import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import HistoryBitsGrid from "@/components/HistoryBitsGrid";
import { Eyebrow } from "@/components/brand";
import { getSiteSettings } from "@/sanity/lib/siteSettings";

export const revalidate = 60;

export const metadata = {
  title: "History Bits | Tryon History Museum",
  description:
    "Short stories, profiles, and curiosities from Tryon's past — drawn from the Tryon History Museum's archives.",
};

export default async function HistoryBitsPage() {
  const siteSettings = await getSiteSettings();

  return (
    <main id="main-content">
      <Nav />

      {/* ─── Hero ─── */}
      <section className="bg-brand-cream pt-36 pb-14 md:pt-44 md:pb-16">
        <div className="mx-auto w-full max-w-[1200px] px-5 md:px-8">
          <Eyebrow>Tryon History Museum</Eyebrow>
          <h1 className="m-0 font-brand-display text-[clamp(38px,5.5vw,60px)] font-normal leading-[1.1] text-brand-ink">
            History Bits
          </h1>
          <p className="m-0 mt-5 max-w-[620px] font-brand-body text-base leading-[1.75] text-brand-ink/75">
            Short reads on the people, places, and moments that shaped Tryon
            &mdash; drawn from our archives.
          </p>
        </div>
      </section>

      <HistoryBitsGrid />

      <Footer siteSettings={siteSettings} />
    </main>
  );
}
