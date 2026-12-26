import DonateSection from "@/components/DonateSection";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";

export const metadata = {
  title: "Donate | Tryon History Museum",
  description:
    "Support the Tryon History Museum & Visitor Center. Gifts above $50 include a complimentary annual membership.",
};

export default function DonatePage() {
  return (
    <main id="main-content">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://www.tryonhistorymuseum.org" },
          { name: "Donate", url: "https://www.tryonhistorymuseum.org/donate" },
        ]}
      />
      <Nav />
      <DonateSection />
      <Footer />
    </main>
  );
}
