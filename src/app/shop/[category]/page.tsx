import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopCatalogue } from "@/components/shop/ShopCatalogue";
import { getCategoryBySlug, categories, categoryProductCount } from "@/data/categories";
import { VAPE_BOX_POSTAGE_GBP, VAPE_EACH_POSTAGE_GBP, vapeProducts } from "@/data/vapes";
import { JsonLd } from "@/components/seo/JsonLd";
import { productsForCategory } from "@/lib/catalogue";
import { pageUrl } from "@/lib/site";
import { VAPE_BOX_POSTAGE_PENCE, VAPE_EACH_POSTAGE_PENCE } from "../../../../cloudflare/checkout-worker/src/shipping-rates.js";
import { VAPE_LISTING_SLUGS } from "@/lib/vape-routes";

const vapeSlugs = vapeProducts.map((product) => product.slug).sort().join("|");
const listedSlugs = [...VAPE_LISTING_SLUGS].sort().join("|");
if (vapeSlugs !== listedSlugs) {
  throw new Error("Vape listing slugs are out of date in src/lib/vape-routes.ts");
}
if (Math.round(VAPE_EACH_POSTAGE_GBP * 100) !== VAPE_EACH_POSTAGE_PENCE) {
  throw new Error("Vape single postage is out of step with the checkout worker.");
}
if (Math.round(VAPE_BOX_POSTAGE_GBP * 100) !== VAPE_BOX_POSTAGE_PENCE) {
  throw new Error("Vape box postage is out of step with the checkout worker.");
}

interface CategoryPageProps {
  params: Promise<{ category: string }>;
}

export async function generateStaticParams() {
  return categories
    .filter((cat) => categoryProductCount(cat.slug) > 0)
    .map((cat) => ({ category: cat.slug }));
}

/**
 * Short Google descriptions (about 150 characters) for categories whose visible
 * description is longer. The page itself still shows category.description.
 */
const CATEGORY_META_DESCRIPTIONS: Record<string, string> = {
  "cali-packs":
    "HD-photographed 3.5g Cali Packs. £0.22 each, minimum order 25 pcs, or £0.20 each for 50 or more of the same design. UK delivery from Smoke Cali, Manchester.",
  vapes:
    "Hayati Pro Max+ 6000 and Pro Ultra+ 25000 vapes and nic salts in mixed flavour sets, sold each or by the box. 18+ only. UK delivery from Smoke Cali, Manchester.",
  "stash-cans":
    "Plastic cans and ice cream cup cans, sold as packs of 10. Each can holds 3.5g. UK delivery from Smoke Cali, Manchester.",
  "medium-bongs":
    "Medium glass bongs from £14.99: beakers, recyclers, soda-can pieces and sculpted glass, sold individually. UK delivery from Smoke Cali, Manchester.",
  "zipper-bags":
    "Grip seal zipper bag boxes in clear and other colours, plus Puff black smell-proof zipper bags in six sizes. Free UK delivery from Smoke Cali, Manchester.",
};

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { category: slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category) return { title: "Category Not Found" };

  return {
    title: category.name,
    description: CATEGORY_META_DESCRIPTIONS[category.slug] ?? category.description,
    alternates: { canonical: pageUrl(`/shop/${category.slug}`) },
    openGraph: {
      url: pageUrl(`/shop/${category.slug}`),
      title: `${category.name} | Smoke Cali`,
      description: category.description,
      images: [{ url: category.image, alt: category.name }],
    },
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { category: slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category || categoryProductCount(slug) < 1) notFound();
  const items = productsForCategory(category.slug);
  const parent = category.parentSlug ? getCategoryBySlug(category.parentSlug) : undefined;
  const crumbs = [
    { name: "Home", item: pageUrl("/") },
    { name: "Shop", item: pageUrl("/shop") },
    ...(parent ? [{ name: parent.name, item: pageUrl(`/shop/${parent.slug}`) }] : []),
    { name: category.name, item: pageUrl(`/shop/${category.slug}`) },
  ];

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "@id": `${pageUrl(`/shop/${category.slug}`)}#collection`,
            url: pageUrl(`/shop/${category.slug}`),
            name: `${category.name} | Smoke Cali`,
            description: category.description,
            isPartOf: { "@id": "https://smokecali.co.uk/#website" },
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: items.length,
              itemListElement: items.slice(0, 50).map((p, i) => ({
                "@type": "ListItem",
                position: i + 1,
                url: pageUrl(`/product/${p.slug}`),
                name: p.name,
              })),
            },
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: crumbs.map((crumb, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: crumb.name,
              item: crumb.item,
            })),
          },
        ]}
      />
      <ShopCatalogue categorySlug={slug} />
    </>
  );
}
