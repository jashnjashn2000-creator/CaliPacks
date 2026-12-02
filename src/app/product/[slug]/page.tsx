import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getProductBySlug, products } from "@/data/products";
import { getCategoryBySlug } from "@/data/categories";
import { ProductColumns } from "@/components/products/ProductDetail";
import { MatchingOffer } from "@/components/products/MatchingOffer";
import { ShopLegacyRedirect } from "@/components/shop/ShopLegacyRedirect";
import { ProductCard } from "@/components/products/ProductCard";
import { JsonLd } from "@/components/seo/JsonLd";
import { formatPrice } from "@/lib/utils";
import { SITE_NAME, SITE_URL, pageUrl } from "@/lib/site";
import { offerShippingAndReturns } from "@/lib/local-business";
import { displayPrice, isCaliPack, productUnit } from "@/lib/product";
import { CALI_PACK_POSTAGE_UP_TO_GBP, caliPackPostageLabel, postageLabel, productPostageGbp } from "@/lib/shipping";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

/** The old Glass Nerds beaker is no longer sold. Medium Nerds bongs replace it. */
const RETIRED_PRODUCTS: Record<string, { href: string; message: string }> = {
  "hayati-pro-max-6000": {
    href: "/shop/vapes/",
    message: "This Hayati listing is now split into flavour collections. Taking you to Vapes…",
  },
  "hayati-pro-max-6000-refill-pods": {
    href: "/shop/vapes/",
    message: "These refill pods are now split into flavour collections. Taking you to Vapes…",
  },
  "hayati-pro-ultra-25000": {
    href: "/shop/vapes/",
    message: "This Hayati listing is now split into flavour collections. Taking you to Vapes…",
  },
  "gummy-cluster-beaker": {
    href: "/shop/medium-bongs/",
    message: "This Nerds beaker has been replaced by the Medium Nerds bongs. Taking you there…",
  },
  "graphic-flame-lighters": {
    href: "/shop/",
    message: "Those lighters are not listed online. Taking you to the shop…",
  },
  "candy-stash-cans": {
    href: "/shop/stash-cans/",
    message: "That can is no longer sold. Taking you to the cans…",
  },
};

export async function generateStaticParams() {
  return [
    ...products.map((p) => ({ slug: p.slug })),
    ...Object.keys(RETIRED_PRODUCTS).map((slug) => ({ slug })),
  ];
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const retired = RETIRED_PRODUCTS[slug];
  if (retired) {
    return {
      title: "Moved",
      robots: { index: false, follow: true },
      alternates: { canonical: pageUrl(retired.href) },
    };
  }
  const product = getProductBySlug(slug);
  if (!product) return { title: "Product Not Found" };

  const pack = isCaliPack(product);
  const titleName = pack ? `${product.name} Cali Pack` : product.name;
  const shown = displayPrice(product);
  const priceLabel = pack
    ? "£0.22 each, minimum 25 pcs. Buy 50 or more for £0.20 each"
    : shown.from
      ? `from ${formatPrice(shown.amount)}`
      : `${formatPrice(product.price)} ${productUnit(product)}`;
  const postageBit = pack
    ? `${caliPackPostageLabel}. Ordering several items, you pay the highest postage once.`
    : product.slug === "vacuum-sealer-rolls"
      ? "Widths are 15 cm, 20 cm and 28 cm. Each width shows its postage. All three widths include free UK delivery. Ordering several items, you pay the highest postage once."
      : product.options?.length
        ? `${postageLabel(productPostageGbp({ postage: product.options[0].postage }))}. Ordering several items, you pay the highest postage once.`
        : `${postageLabel(productPostageGbp(product))}. Ordering several items, you pay the highest postage once.`;

  return {
    title: titleName,
    description: `Buy ${product.name} from Smoke Cali, Manchester. ${priceLabel}. ${postageBit} Dispatched in 2–3 business days.`,
    openGraph: {
      type: "website",
      url: pageUrl(`/product/${product.slug}`),
      title: `${product.name} — ${shown.from ? "from " : ""}${formatPrice(shown.amount)} ${productUnit(product)} | Smoke Cali`,
      description: product.shortDescription,
      images: [{ url: product.image, alt: `${titleName} — Smoke Cali` }],
    },
    twitter: {
      card: "summary_large_image",
      title: titleName,
      description: product.shortDescription,
      images: [product.image],
    },
    alternates: {
      canonical: pageUrl(`/product/${product.slug}`),
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const retired = RETIRED_PRODUCTS[slug];
  if (retired) return <ShopLegacyRedirect href={retired.href} message={retired.message} />;

  const product = getProductBySlug(slug);
  if (!product) notFound();

  const category = getCategoryBySlug(product.categorySlug);
  const parent = category?.parentSlug ? getCategoryBySlug(category.parentSlug) : undefined;
  const related = products
    .filter((p) => p.categorySlug === product.categorySlug && p.id !== product.id)
    .sort((a, b) => {
      const aSame = product.rangeId && a.rangeId === product.rangeId ? 0 : 1;
      const bSame = product.rangeId && b.rangeId === product.rangeId ? 0 : 1;
      return aSame - bSame;
    })
    .slice(0, 4);

  return (
    <div className="py-8 md:py-12">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Product",
            name: isCaliPack(product) ? `${product.name} Cali Pack` : product.name,
            "@id": `${pageUrl(`/product/${product.slug}`)}#product`,
            url: pageUrl(`/product/${product.slug}`),
            image: (product.images?.length ? product.images : [product.image]).map((img) => `${SITE_URL}${img}`),
            ...(category ? { category: category.name } : {}),
            description: product.description.replace(/\n/g, ". "),
            sku: product.sku,
            brand: { "@type": "Brand", name: SITE_NAME },
            offers: product.options?.length
              ? {
                  "@type": "AggregateOffer",
                  url: pageUrl(`/product/${product.slug}`),
                  priceCurrency: "GBP",
                  lowPrice: Math.min(...product.options.map((o) => o.price)).toFixed(2),
                  highPrice: Math.max(...product.options.map((o) => o.price)).toFixed(2),
                  offerCount: product.options.length,
                  offers: product.options.map((option) => ({
                    "@type": "Offer",
                    name: option.name,
                    sku: option.sku,
                    url: pageUrl(`/product/${product.slug}`),
                    priceCurrency: "GBP",
                    price: option.price.toFixed(2),
                    availability: product.inStock
                      ? "https://schema.org/InStock"
                      : "https://schema.org/OutOfStock",
                    priceValidUntil: "2027-12-31",
                    itemCondition: "https://schema.org/NewCondition",
                    seller: { "@id": `${SITE_URL}/#organization` },
                    ...offerShippingAndReturns(option.postage),
                  })),
                }
              : {
                  "@type": "Offer",
                  url: pageUrl(`/product/${product.slug}`),
                  priceCurrency: "GBP",
                  price: product.price.toFixed(2),
                  availability: product.inStock
                    ? "https://schema.org/InStock"
                    : "https://schema.org/OutOfStock",
                  priceValidUntil: "2027-12-31",
                  itemCondition: "https://schema.org/NewCondition",
                  ...(product.minOrder && product.minOrder > 1
                    ? {
                        eligibleQuantity: {
                          "@type": "QuantitativeValue",
                          minValue: product.minOrder,
                          unitCode: "C62",
                        },
                      }
                    : {}),
                  ...(product.bulkPrice != null && product.bulkMinQty
                    ? {
                        priceSpecification: [
                          {
                            "@type": "UnitPriceSpecification",
                            price: product.price.toFixed(2),
                            priceCurrency: "GBP",
                            eligibleQuantity: {
                              "@type": "QuantitativeValue",
                              minValue: product.minOrder || 1,
                              maxValue: product.bulkMinQty - 1,
                              unitCode: "C62",
                            },
                          },
                          {
                            "@type": "UnitPriceSpecification",
                            price: product.bulkPrice.toFixed(2),
                            priceCurrency: "GBP",
                            eligibleQuantity: {
                              "@type": "QuantitativeValue",
                              minValue: product.bulkMinQty,
                              unitCode: "C62",
                            },
                          },
                        ],
                      }
                    : {}),
                  seller: { "@id": `${SITE_URL}/#organization` },
                  ...offerShippingAndReturns(
                    isCaliPack(product) ? CALI_PACK_POSTAGE_UP_TO_GBP : productPostageGbp(product)
                  ),
                },
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "Home",
                item: pageUrl("/"),
              },
              {
                "@type": "ListItem",
                position: 2,
                name: "Shop",
                item: pageUrl("/shop"),
              },
              ...(parent
                ? [
                    {
                      "@type": "ListItem",
                      position: 3,
                      name: parent.name,
                      item: pageUrl(`/shop/${parent.slug}`),
                    },
                  ]
                : []),
              ...(category
                ? [
                    {
                      "@type": "ListItem",
                      position: parent ? 4 : 3,
                      name: category.name,
                      item: pageUrl(`/shop/${category.slug}`),
                    },
                  ]
                : []),
              {
                "@type": "ListItem",
                position: (parent ? 1 : 0) + (category ? 4 : 3),
                name: product.name,
                item: pageUrl(`/product/${product.slug}`),
              },
            ],
          },
        ]}
      />
      <div className="container-site">
        <nav aria-label="Breadcrumb" className="text-sm text-surface-800/40 mb-8">
          <Link href="/" className="hover:text-brand-700">Home</Link>
          <span className="mx-2">/</span>
          {parent ? (
            <>
              <Link href={`/shop/${parent.slug}`} className="hover:text-brand-700">
                {parent.name}
              </Link>
              <span className="mx-2">/</span>
            </>
          ) : null}
          <Link href={category ? `/shop/${category.slug}` : "/shop"} className="hover:text-brand-700">
            {category?.name ?? "Shop"}
          </Link>
          <span className="mx-2">/</span>
          <span className="text-surface-800 line-clamp-1">{product.name}</span>
        </nav>

        <ProductColumns product={product}>
            <MatchingOffer productId={product.id} />
            <ul className="mb-8 mt-8 list-disc space-y-1 pl-5 text-sm font-medium text-graphite/80">
              {product.description
                .split("\n")
                .map((line) => line.trim())
                .filter(Boolean)
                .map((line) => (
                  <li key={line}>{line}</li>
                ))}
            </ul>

            <div className="border-t border-surface-200 pt-6 mb-6">
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-surface-800/40">Availability</dt>
                  <dd className="font-medium text-brand-700">
                    {product.inStock ? "In Stock" : "Out of Stock"}
                  </dd>
                </div>
                {category && (
                  <div>
                    <dt className="text-surface-800/40">Category</dt>
                    <dd>
                      <Link href={`/shop/${category.slug}`} className="font-medium text-brand-700 hover:underline">
                        {category.name}
                      </Link>
                    </dd>
                  </div>
                )}
                {product.minOrder && product.minOrder > 1 && (
                  <div>
                    <dt className="text-surface-800/40">Min. Order</dt>
                    <dd className="font-medium">{product.minOrder} pcs</dd>
                  </div>
                )}
              </dl>
            </div>
        </ProductColumns>

        {related.length > 0 && (
          <section className="mt-16 pt-12 border-t border-surface-200">
            <h2 className="font-serif text-2xl md:text-3xl font-normal text-ink mb-6">Related Products</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
