import Nav from "@/components/Nav";
import ExhibitsPageSection from "@/components/ExhibitsPageSection";
import Footer from "@/components/Footer";
import { getSiteSettings } from "@/sanity/lib/siteSettings";
import { BreadcrumbJsonLd } from "@/components/JsonLd";

export const revalidate = 60;

export const metadata = {
  title: "Exhibits | Tryon History Museum",
  description:
    "Explore the permanent and rotating exhibits at the Tryon History Museum & Visitor Center in Tryon, North Carolina.",
};

export default async function ExhibitsPage() {
  const siteSettings = await getSiteSettings();

  return (
    <main id="main-content">
      <BreadcrumbJsonLd items={[
        { name: "Home", url: "https://www.tryonhistorymuseum.org" },
        { name: "Exhibits", url: "https://www.tryonhistorymuseum.org/exhibits" },
      ]} />
      <Nav />
      <ExhibitsPageSection siteSettings={siteSettings} />
      <Footer />
    </main>
  );
}
