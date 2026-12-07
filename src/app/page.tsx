import type { Metadata } from "next";
import { HomeHero } from "@/components/home/HomeHero";
import { TrustStrip } from "@/components/home/TrustStrip";
import { DeliveryStrip } from "@/components/home/DeliveryStrip";
import { CategoryHub } from "@/components/home/CategoryHub";
import { BestSellers } from "@/components/home/BestSellers";
import { ReviewsSection } from "@/components/home/ReviewsSection";
import { HomepageMap } from "@/components/home/HomepageMap";
import { Reveal } from "@/components/motion/Reveal";
import { JsonLd } from "@/components/seo/JsonLd";
import { getBestSellers } from "@/data/best-sellers";
import { pageUrl } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: pageUrl("/") },
  openGraph: { url: pageUrl("/") },
};

export default function HomePage() {
  const best = getBestSellers();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Smoke Cali best sellers",
          numberOfItems: best.length,
          itemListElement: best.map((product, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: pageUrl(`/product/${product.slug}`),
            name: product.name,
          })),
        }}
      />
      <HomeHero />
      <TrustStrip />
      <DeliveryStrip />
      <Reveal>
        <CategoryHub />
      </Reveal>
      <Reveal>
        <BestSellers />
      </Reveal>
      <Reveal>
        <ReviewsSection />
      </Reveal>
      <Reveal>
        <HomepageMap />
      </Reveal>
    </>
  );
}
