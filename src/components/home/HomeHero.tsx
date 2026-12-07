import Link from "next/link";
import Image from "next/image";
import { CALI_PACK_COUNT } from "@/data/products";

const POINTS = [
  "Cali Packs from 18p when you order 128 or more. £0.22 each, or £0.20 from 50.",
  "Hayati vapes. 18+ only.",
  "Zipper bags, grinders, bongs, and other accessories.",
  "Shop in Manchester. UK delivery by Evri.",
];

const TILES = [
  { href: "/shop/cali-packs", label: "Cali Packs", image: "/products/pack-001.webp" },
  { href: "/shop/vapes", label: "Vapes", image: "/shop/vapes/pro-max-6000/set-corner-shop.webp" },
  { href: "/shop/zipper-bags", label: "Zipper bags", image: "/shop/zip25-clear.webp" },
];

export function HomeHero() {
  return (
    <section className="py-8 sm:py-12" aria-label="Smoke Cali">
      <div className="container-site">
        <div className="grid items-center gap-8 lg:grid-cols-[1.3fr_0.7fr] lg:gap-12">
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.22em] text-brand-700">
              Smoke Cali · Manchester
            </p>
            <h1 className="max-w-3xl text-4xl leading-[1.05] text-ink sm:text-5xl lg:text-6xl">
              Cali Packs from 18p
            </h1>
            <p className="mt-4 max-w-xl text-lg font-semibold leading-snug text-ink sm:text-xl">
              Vapes · Accessories · Manchester shop with UK delivery
            </p>
            <ul className="mt-6 max-w-xl list-disc space-y-2 pl-5 text-sm font-medium leading-relaxed text-graphite sm:text-base">
              {POINTS.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/shop/cali-packs"
                className="btn-primary inline-flex min-h-12 items-center rounded-full px-6 text-sm sm:text-base"
              >
                Shop Cali Packs
              </Link>
              <Link
                href="/shop"
                className="inline-flex min-h-12 items-center rounded-full border border-ink/15 bg-white px-6 text-sm font-bold text-ink transition hover:border-ink/30 sm:text-base"
              >
                Browse the shop
              </Link>
            </div>
            <p className="mt-5 text-sm font-semibold text-graphite/70">
              {CALI_PACK_COUNT} Cali Pack designs in stock
            </p>
          </div>

          <ul className="grid grid-cols-3 gap-3 lg:grid-cols-1">
            {TILES.map((tile) => (
              <li key={tile.href}>
                <Link
                  href={tile.href}
                  className="surface-card flex items-center gap-3 rounded-2xl p-2 sm:p-3"
                >
                  <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white sm:h-20 sm:w-20">
                    <Image
                      src={tile.image}
                      alt=""
                      fill
                      sizes="80px"
                      className="object-contain p-1"
                    />
                  </span>
                  <span className="text-sm font-bold text-ink sm:text-base">{tile.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
