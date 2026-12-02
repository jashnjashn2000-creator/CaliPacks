import type { Product, ProductFlavour, ProductOption } from "@/types";

/**
 * Hayati listings. Each device line is split into colour-matched collections
 * of four flavours (the Pro Ultra citrus set has five). The main photo is the
 * fanned set. Each flavour photo is still the variation image.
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
 *
 * A price or product-id change is not live at checkout until the worker
 * is redeployed. `npm run build` rewrites the worker catalog.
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

interface CollectionSpec {
  /** Short id segment. Becomes part of the checkout product id. */
  key: string;
  /** File name under the line folder, without extension. */
  image: string;
  /** Title after the en dash, e.g. "Blue Razz Collection". */
  collection: string;
  /** Flavour slugs, left to right, matching the fanned photo. */
  flavours: string[];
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

/** Blues together, then pinks and reds, then yellows, then a bright mix. */
const PRO_MAX_COLLECTIONS: CollectionSpec[] = [
  {
    key: "bluerazz",
    image: "set-blue-razz",
    collection: "Blue Razz Collection",
    flavours: ["mad-blue", "blue-sour-raspberry", "blueberry-raspberry", "blue-razz-gb"],
  },
  {
    key: "berry",
    image: "set-berry",
    collection: "Berry Collection",
    flavours: [
      "strawberry-watermelon",
      "strawberry-raspberry-ice",
      "strawberry-raspberry-cherry",
      "blackberry-raspberry",
    ],
  },
  {
    key: "citrus",
    image: "set-citrus",
    collection: "Citrus Collection",
    flavours: ["lemon-and-lime", "banana-ice", "pink-lemonade", "juicy-peach"],
  },
  {
    key: "summer",
    image: "set-summer-dream",
    collection: "Summer Dream Collection",
    flavours: ["mr-blue", "blue-razz-pineapple", "berry-lemonade", "summer-dream"],
  },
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

const PRO_ULTRA_COLLECTIONS: CollectionSpec[] = [
  {
    key: "mrblue",
    image: "set-mr-blue",
    collection: "Mr Blue Collection",
    flavours: ["mr-blue", "blueberry-raspberry-mr-blue", "blue-sour-raspberry", "blue-razz-gb"],
  },
  {
    key: "pink",
    image: "set-berry-pink",
    collection: "Berry Pink Collection",
    flavours: [
      "grape-gb-blue-razz-gb",
      "grape-gb-strawberry-gb",
      "cherry-berry",
      "blue-razz-cherry-blue-razz-gb",
    ],
  },
  {
    key: "splash",
    image: "set-berry-splash",
    collection: "Berry Splash Collection",
    flavours: [
      "lemon-and-lime-summer-dream",
      "strawberry-watermelon",
      "blueberry-hbubba-watermelon-hbubba",
      "strawberry-ice-strawberry-raspberry-ice",
    ],
  },
  {
    key: "citrus",
    image: "set-citrus",
    collection: "Citrus Collection",
    flavours: ["fresh-mint", "lemon-and-lime", "fruit-twist", "mango-peach-pineapple", "cola-ice"],
  },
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

function pickFlavours(all: FlavourSpec[], slugs: string[], label: string) {
  return slugs.map((slug) => {
    const flavour = all.find((item) => item.slug === slug);
    if (!flavour) throw new Error(`Missing ${label} flavour: ${slug}`);
    return flavour;
  });
}

function assertPartition(all: FlavourSpec[], collections: CollectionSpec[], label: string) {
  const used = collections.flatMap((collection) => collection.flavours);
  const missing = all.filter((flavour) => !used.includes(flavour.slug)).map((flavour) => flavour.slug);
  const dupes = used.filter((slug, index) => used.indexOf(slug) !== index);
  if (missing.length || dupes.length || used.length !== all.length) {
    throw new Error(`${label} collections must use every flavour once. Missing: ${missing.join(", ")}. Dupes: ${dupes.join(", ")}.`);
  }
}

assertPartition(PRO_MAX_FLAVOURS, PRO_MAX_COLLECTIONS, "Pro Max");
assertPartition(PRO_ULTRA_FLAVOURS, PRO_ULTRA_COLLECTIONS, "Pro Ultra");

function listing(args: {
  folder: string;
  rangeId: string;
  idPrefix: string;
  skuLine: string;
  name: string;
  collectionName: string;
  slug: string;
  setImage: string;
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
    image: args.setImage,
    images: [args.setImage, ...flavours.map((flavour) => flavour.image)],
    tags: ["vapes", "nicotine", "flavour-options", "hayati", "shop-stock"],
    inStock: true,
    isNew: true,
    minOrder: 1,
    sku: first.sku,
    options,
    flavours,
    rangeId: args.rangeId,
    collectionName: args.collectionName,
  };
}

const maxEach = 7.99;
const maxBox = 31.99;
const podEach = 5.99;
const podBox = 25.99;
const ultraEach = 11.99;
const ultraBox = 51.99;

function lineListings(args: {
  folder: string;
  rangeId: string;
  idPrefix: string;
  skuLine: string;
  productName: string;
  slugPrefix: string;
  eachPrice: number;
  boxPrice: number;
  unitsPerBox: number | null;
  flavours: FlavourSpec[];
  collections: CollectionSpec[];
  intro: string;
  detailBullets: string[];
}): Product[] {
  return args.collections.map((collection) => {
    const flavours = pickFlavours(args.flavours, collection.flavours, collection.collection);
    const names = flavours.map((flavour) => flavour.name).join(", ");
    const boxOnly = flavours.filter((flavour) => flavour.boxOnly).map((flavour) => flavour.name);
    const name = `${args.productName} – ${collection.collection}`;
    return listing({
      folder: args.folder,
      rangeId: args.rangeId,
      idPrefix: `${args.idPrefix}-${collection.key}`,
      skuLine: args.skuLine,
      name,
      collectionName: collection.collection,
      slug: `${args.slugPrefix}-${collection.image.replace(/^set-/, "")}`,
      setImage: `/shop/vapes/${args.folder}/${collection.image}.webp`,
      eachPrice: args.eachPrice,
      boxPrice: args.boxPrice,
      unitsPerBox: args.unitsPerBox,
      flavours,
      shortDescription: `${name}. ${args.intro} ${priceLine(args.eachPrice, args.boxPrice, args.unitsPerBox)}. Flavours: ${names}. 18+ only.`,
      bullets: [
        ...args.detailBullets,
        `Flavours: ${names}`,
        priceLine(args.eachPrice, args.boxPrice, args.unitsPerBox),
        ...boxOnly.map((flavourName) => `${flavourName} is sold as a box only`),
        `Postage ${gbp(VAPE_POSTAGE_GBP)}`,
        AGE_LINE,
      ],
    });
  });
}

export const vapeProducts: Product[] = [
  ...lineListings({
    folder: "pro-max-6000",
    rangeId: "pro-max-6000",
    idPrefix: "vape-max6000",
    skuLine: "MAX",
    productName: "Hayati Pro Max+ 6000 Disposable Vape 20mg",
    slugPrefix: "hayati-pro-max-6000",
    eachPrice: maxEach,
    boxPrice: maxBox,
    unitsPerBox: VAPE_BOX_QUANTITIES.proMax6000,
    flavours: PRO_MAX_FLAVOURS,
    collections: PRO_MAX_COLLECTIONS,
    intro: "Hayati Pro Max+ disposable vape. 6000+ puffs, 20mg.",
    detailBullets: ["Hayati Pro Max+ disposable vape", "6000+ puffs", "20mg", "2×10ml"],
  }),
  ...lineListings({
    folder: "pro-max-6000-pods",
    rangeId: "pro-max-6000-pods",
    idPrefix: "vape-maxpods",
    skuLine: "POD",
    productName: "Hayati Pro Max+ 6000 Refill Pods 20mg",
    slugPrefix: "hayati-pro-max-6000-refill-pods",
    eachPrice: podEach,
    boxPrice: podBox,
    unitsPerBox: VAPE_BOX_QUANTITIES.proMax6000Pods,
    flavours: PRO_MAX_FLAVOURS,
    collections: PRO_MAX_COLLECTIONS,
    intro: "Hayati Pro Max+ refill pods. 6000+ puffs, 20mg.",
    detailBullets: ["Hayati Pro Max+ refill pods", "6000+ puffs", "20mg", "2×10ml"],
  }),
  ...lineListings({
    folder: "pro-ultra-25000",
    rangeId: "pro-ultra-25000",
    idPrefix: "vape-ultra25000",
    skuLine: "ULT",
    productName: "Hayati Pro Ultra+ 25000 Disposable Vape 20mg",
    slugPrefix: "hayati-pro-ultra-25000",
    eachPrice: ultraEach,
    boxPrice: ultraBox,
    unitsPerBox: VAPE_BOX_QUANTITIES.proUltra25000,
    flavours: PRO_ULTRA_FLAVOURS,
    collections: PRO_ULTRA_COLLECTIONS,
    intro: "Hayati Pro Ultra+. 25000+ puffs, 20mg.",
    detailBullets: ["Hayati Pro Ultra+", "25000+ puffs", "20mg"],
  }),
];

/** Other collections in the same Hayati line, for the links under the flavour strip. */
export function vapeRangeMates(product: Product): Product[] {
  if (!product.rangeId) return [];
  return vapeProducts.filter((item) => item.rangeId === product.rangeId && item.slug !== product.slug);
}
