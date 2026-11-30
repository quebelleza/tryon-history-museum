import Image from "next/image";
import { Section, ButtonLink } from "@/components/brand";

const SHOP_URL = "https://shop.tryonhistorymuseum.org/";

/**
 * Compact homepage feature pointing visitors to the Museum's Shopify
 * storefront. Sits directly after the "Visit the Museum" section.
 * Prices, inventory, and checkout live in Shopify — this stays static.
 */
export default function GiftShopFeature() {
  return (
    <Section id="gift-shop" bg="cream" aria-labelledby="gift-shop-heading">
      <div className="grid grid-cols-1 items-center gap-10 md:gap-14 lg:grid-cols-2 lg:gap-20">
        {/* Product pair */}
        <div className="grid grid-cols-2 gap-4 md:gap-6">
          <div className="relative aspect-square w-full overflow-hidden border border-brand-ink/10 bg-white">
            <Image
              src="/images/shop/scenery-postcard-front.jpg"
              alt="'Scenery near Tryon, N.C.' Scadin reproduction postcard — a mountain view framed by pressed flowers, ferns, and hand-lettered script"
              fill
              className="object-cover"
              sizes="(min-width: 1024px) 280px, 50vw"
            />
          </div>
          <div className="relative aspect-square w-full overflow-hidden border border-brand-ink/10 bg-white">
            <Image
              src="/images/shop/tee-ask-me-horse.jpg"
              alt="White Museum tee printed with the 'Ask Me About the Horse' design — the Tryon History Museum seal in heritage red and gold"
              fill
              className="object-cover"
              sizes="(min-width: 1024px) 280px, 50vw"
            />
          </div>
        </div>

        {/* Text column */}
        <div>
          <h2
            id="gift-shop-heading"
            className="m-0 font-brand-display text-[clamp(32px,4vw,48px)] font-normal leading-[1.1] text-brand-ink"
          >
            Museum Gift Shop
          </h2>
          <p className="m-0 mt-6 max-w-[560px] font-display text-[clamp(17px,1.6vw,20px)] leading-[1.7] text-brand-ink/80">
            Send a view of the Pacolet to an old friend, or wear a Tryon tee
            that gives somebody a reason to ask about the horse. Every
            purchase helps us tell Tryon&rsquo;s story.
          </p>
          <div className="mt-8">
            <ButtonLink href={SHOP_URL} variant="primary">
              Shop the Museum Gift Shop
            </ButtonLink>
          </div>
        </div>
      </div>
    </Section>
  );
}
