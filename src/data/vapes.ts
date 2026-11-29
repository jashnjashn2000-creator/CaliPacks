import type { Product, ProductFlavour, ProductOption } from "@/types";

/**
 * Hayati listings.
 *
 * Box size: set a number in VAPE_BOX_QUANTITIES when you know how many
 * pieces are in a box. Leave it null and the button says "Box".
 * Set 10, for example, then rebuild the site and redeploy the checkout
 * worker. The button, the basket line and the bullets change to "Box of 10".
 * This object is the only place that number is set.
 *
 * Postage is the standard rate for shop items that are not Cali Packs,
 * stash-can packs or ice cream cups: £3.99 on the product. The basket
 * pays the highest postage once. See shipping-rates.js.
 */
export const VAPE_POSTAGE_GBP = 3.99;

export const VAPE_BOX_QUANTITIES: {
  proMax6000: number | null;
  proMax6000Pods: number | null;
  proUltra25000: number | null;
} = {
  proMax6000: null,
  proMax6000Pods: null,
  proUltra25000: null,
};

const AGE_LINE = "18+ only. Nicotine products are for customers aged 18 and over.";

interface FlavourSpec {
  slug: string;
  name: string;
  boxOnly?: boolean;
}

/** Names are the flavour printed on the box. */
const PRO_MAX_FLAVOURS: FlavourSpec[] = [
  { slug: "banana-ice", name: "Banana Ice" },
  { slug: "juicy-peach", name: "Juicy Peach" },
  { slug: "strawberry-raspberry-cherry", name: "Strawberry Raspberry Cherry" },
  { slug: "lemon-and-lime", name: "Lemon & Lime" },
  { slug: "summer-dream", name: "Summer Dream" },
  { slug: "pink-lemonade", name: "Pink Lemonade" },
  { slug: "blue-razz-gb", name: "Blue Razz GB" },
  { slug: "berry-lemonade", name: "Berry Lemonade" },
  { slug: "blackberry-raspberry", name: "Blackberry Raspberry" },
  { slug: "blue-razz-pineapple", name: "Blue Razz Pineapple" },
  { slug: "blue-sour-raspberry", name: "Blue Sour Raspberry" },
  { slug: "mad-blue", name: "Mad Blue" },
  { slug: "strawberry-watermelon", name: "Strawberry Watermelon" },
  { slug: "blueberry-raspberry", name: "Blueberry Raspberry" },
  { slug: "strawberry-raspberry-ice", name: "Strawberry Raspberry Ice" },
  { slug: "mr-blue", name: "Mr Blue" },
];

const PRO_ULTRA_FLAVOURS: FlavourSpec[] = [
  { slug: "blueberry-raspberry-mr-blue", name: "Blueberry Raspberry / Mr Blue" },
  { slug: "lemon-and-lime", name: "Lemon & Lime" },
  { slug: "fruit-twist", name: "Fruit Twist" },
  { slug: "blueberry-hbubba-watermelon-hbubba", name: "Blueberry H'Bubba / Watermelon H'Bubba" },
  { slug: "grape-gb-strawberry-gb", name: "Grape GB / Strawberry GB" },
  { slug: "fresh-mint", name: "Fresh Mint", boxOnly: true },
  { slug: "cola-ice", name: "Cola Ice" },
  { slug: "grape-gb-blue-razz-gb", name: "Grape GB / Blue Razz GB" },
  { slug: "blue-razz-cherry-blue-razz-gb", name: "Blue Razz Cherry / Blue Razz GB" },
  { slug: "blue-razz-gb", name: "Blue Razz GB" },
  { slug: "strawberry-ice-strawberry-raspberry-ice", name: "Strawberry Ice / Strawberry Raspberry Ice" },
  { slug: "blue-sour-raspberry", name: "Blue Sour Raspberry" },
  { slug: "lemon-and-lime-summer-dream", name: "Lemon & Lime / Summer Dream" },
  { slug: "mango-peach-pineapple", name: "Mango Peach Pineapple" },
  { slug: "strawberry-watermelon", name: "Strawberry Watermelon" },
  { slug: "mr-blue", name: "Mr Blue" },
  { slug: "cherry-berry", name: "Cherry Berry" },
];

function gbp(amount: number) {
  return `£${amount.toFixed(2)}`;
}

function boxLabel(units: number | null) {
  return units != null && units > 0 ? `Box of ${units}` : "Box";
}

function priceLine(eachPrice: number, boxPrice: number, units: number | null) {
  const box = units != null && units > 0 ? `a box of ${units}` : "a box";
  return `${gbp(eachPrice)} each, or ${gbp(boxPrice)} for ${box}`;
}

function listing(args: {
  folder: string;
  idPrefix: string;
  skuLine: string;
  name: string;
  slug: string;
  eachPrice: number;
  boxPrice: number;
  unitsPerBox: number | null;
  flavours: FlavourSpec[];
  bullets: string[];
  shortDescription: string;
}): Product {
  const flavours: ProductFlavour[] = args.flavours.map((flavour) => ({
    slug: flavour.slug,
    name: flavour.name,
    image: `/shop/vapes/${args.folder}/${flavour.slug}.webp`,
    boxOnly: flavour.boxOnly || undefined,
  }));
  const packed = boxLabel(args.unitsPerBox);
  const options: ProductOption[] = [];
  for (const flavour of flavours) {
    const packs: Array<"each" | "box"> = flavour.boxOnly ? ["box"] : ["each", "box"];
    for (const pack of packs) {
      const label = pack === "each" ? "Each" : packed;
      options.push({
        id: `${args.idPrefix}-${flavour.slug}-${pack}`,
        label,
        name: `${args.name} — ${flavour.name} — ${label}`,
        price: pack === "each" ? args.eachPrice : args.boxPrice,
        postage: VAPE_POSTAGE_GBP,
        sku: `SC-${args.skuLine}-${flavour.slug.toUpperCase()}-${pack === "each" ? "EACH" : "BOX"}`,
        images: [flavour.image],
        flavourSlug: flavour.slug,
        flavourName: flavour.name,
        pack,
      });
    }
  }
  const first = options[0];
  return {
    id: first.id,
    name: args.name,
    slug: args.slug,
    description: args.bullets.join("\n"),
    shortDescription: args.shortDescription,
    price: args.eachPrice,
    postage: VAPE_POSTAGE_GBP,
    categoryId: "vapes",
    categorySlug: "vapes",
    image: flavours[0].image,
    images: flavours.map((flavour) => flavour.image),
    tags: ["vapes", "nicotine", "flavour-options", "hayati", "shop-stock"],
    inStock: true,
    isNew: true,
    minOrder: 1,
    sku: first.sku,
    options,
    flavours,
  };
}

const maxEach = 7.99;
const maxBox = 31.99;
const podEach = 5.99;
const podBox = 25.99;
const ultraEach = 19.99;
const ultraBox = 51.99;

export const vapeProducts: Product[] = [
  listing({
    folder: "pro-max-6000",
    idPrefix: "vape-max6000",
    skuLine: "MAX",
    name: "Hayati Pro Max+ 6000 Puffs Disposable Vape 20mg",
    slug: "hayati-pro-max-6000",
    eachPrice: maxEach,
    boxPrice: maxBox,
    unitsPerBox: VAPE_BOX_QUANTITIES.proMax6000,
    flavours: PRO_MAX_FLAVOURS,
    shortDescription: `Hayati Pro Max+ disposable vape. 6000+ puffs, 20mg. ${gbp(maxEach)} each or ${gbp(maxBox)} a box. 18+ only.`,
    bullets: [
      "Hayati Pro Max+ disposable vape",
      "6000+ puffs",
      "20mg",
      "2×10ml",
      "16 flavours",
      priceLine(maxEach, maxBox, VAPE_BOX_QUANTITIES.proMax6000),
      `Postage ${gbp(VAPE_POSTAGE_GBP)}`,
      AGE_LINE,
    ],
  }),
  listing({
    folder: "pro-max-6000-pods",
    idPrefix: "vape-maxpods",
    skuLine: "POD",
    name: "Hayati Pro Max+ 6000 Refill Pods 20mg",
    slug: "hayati-pro-max-6000-refill-pods",
    eachPrice: podEach,
    boxPrice: podBox,
    unitsPerBox: VAPE_BOX_QUANTITIES.proMax6000Pods,
    flavours: PRO_MAX_FLAVOURS,
    shortDescription: `Hayati Pro Max+ refill pods. 6000+ puffs, 20mg. ${gbp(podEach)} each or ${gbp(podBox)} a box. 18+ only.`,
    bullets: [
      "Hayati Pro Max+ refill pods",
      "6000+ puffs",
      "20mg",
      "2×10ml",
      "16 flavours",
      priceLine(podEach, podBox, VAPE_BOX_QUANTITIES.proMax6000Pods),
      `Postage ${gbp(VAPE_POSTAGE_GBP)}`,
      AGE_LINE,
    ],
  }),
  listing({
    folder: "pro-ultra-25000",
    idPrefix: "vape-ultra25000",
    skuLine: "ULT",
    name: "Hayati Pro Ultra+ 25000 Puffs 20mg",
    slug: "hayati-pro-ultra-25000",
    eachPrice: ultraEach,
    boxPrice: ultraBox,
    unitsPerBox: VAPE_BOX_QUANTITIES.proUltra25000,
    flavours: PRO_ULTRA_FLAVOURS,
    shortDescription: `Hayati Pro Ultra+. 25000+ puffs, 20mg. ${gbp(ultraEach)} each or ${gbp(ultraBox)} a box. Fresh Mint is box only. 18+ only.`,
    bullets: [
      "Hayati Pro Ultra+",
      "25000+ puffs",
      "20mg",
      "17 flavours",
      priceLine(ultraEach, ultraBox, VAPE_BOX_QUANTITIES.proUltra25000),
      "Fresh Mint is sold as a box only",
      `Postage ${gbp(VAPE_POSTAGE_GBP)}`,
      AGE_LINE,
    ],
  }),
];
