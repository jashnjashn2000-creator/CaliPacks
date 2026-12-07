import type { Product, ProductFlavour, ProductOption } from "@/types";

/**
 * Hayati listings. Each device line is split into mixed-colour sets of four
 * flavours (one Pro Ultra set has five). The main photo is those boxes in a
 * straight row. Each flavour photo is still the variation image.
 *
 * Nic salts are a separate line: Hayati Pro Max 10ml, 10mg only, sold only
 * as a box of 10 bottles of one flavour. There is no single bottle and no
 * other strength. £18.99 a box. Postage is the same £3.99 box rate.
 *
 * Box size: set a number in VAPE_BOX_QUANTITIES when you know how many
 * pieces are in a box. Leave it null and the button says "Box".
 * Set 10, for example, then rebuild the site and redeploy the checkout
 * worker. The button, the basket line and the bullets change to "Box of 10".
 * This object is the only place that number is set. The nic salt line is 10.
 *
 * Postage is £3.10 on a single. It is £3.99 when the order includes a box.
 * The basket pays the highest postage once. See shipping-rates.js.
 *
 * A price or product-id change is not live at checkout until the worker
 * is redeployed. `npm run build` rewrites the worker catalog.
 */
export const VAPE_EACH_POSTAGE_GBP = 3.1;
export const VAPE_BOX_POSTAGE_GBP = 3.99;

export const VAPE_BOX_QUANTITIES: {
  proMax6000: number | null;
  proMax6000Pods: number | null;
  proUltra25000: number | null;
  /** 10ml nic salt. Always a box of 10. There is no single bottle. */
  proMax10mlNicSalt: number;
} = {
  proMax6000: null,
  proMax6000Pods: null,
  proUltra25000: null,
  proMax10mlNicSalt: 10,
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
  /** Flavour slugs, left to right, matching the row photo. */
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

/** Contrasting colours in each set: a red, a yellow or green, a blue, and a fourth that is different again. */
const PRO_MAX_COLLECTIONS: CollectionSpec[] = [
  {
    key: "corner",
    image: "set-corner-shop",
    collection: "Corner Shop",
    flavours: ["blackberry-raspberry", "banana-ice", "mad-blue", "strawberry-watermelon"],
  },
  {
    key: "market",
    image: "set-market",
    collection: "Market",
    flavours: ["strawberry-raspberry-cherry", "lemon-and-lime", "blue-sour-raspberry", "juicy-peach"],
  },
  {
    key: "sorbet",
    image: "set-sorbet",
    collection: "Sorbet",
    flavours: ["strawberry-raspberry-ice", "pink-lemonade", "mr-blue", "summer-dream"],
  },
  {
    key: "electric",
    image: "set-electric",
    collection: "Electric",
    flavours: ["berry-lemonade", "blue-razz-pineapple", "blueberry-raspberry", "blue-razz-gb"],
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
    key: "pick",
    image: "set-pick-and-mix",
    collection: "Pick & Mix",
    flavours: ["cherry-berry", "lemon-and-lime", "mr-blue", "grape-gb-strawberry-gb"],
  },
  {
    key: "street",
    image: "set-high-street",
    collection: "High Street",
    flavours: ["strawberry-ice-strawberry-raspberry-ice", "fresh-mint", "blue-sour-raspberry", "mango-peach-pineapple"],
  },
  {
    key: "fair",
    image: "set-fairground",
    collection: "Fairground",
    flavours: ["blueberry-hbubba-watermelon-hbubba", "cola-ice", "blueberry-raspberry-mr-blue", "strawberry-watermelon"],
  },
  {
    key: "twist",
    image: "set-twist",
    collection: "Twist",
    flavours: [
      "fruit-twist",
      "grape-gb-blue-razz-gb",
      "blue-razz-cherry-blue-razz-gb",
      "lemon-and-lime-summer-dream",
      "blue-razz-gb",
    ],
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

/**
 * 10ml nic salt bottles. Names are the flavour printed on the bottle.
 * Blue Razz GB is printed "Blue Razz Gummy Bear". Every flavour is box only.
 */
const NIC_SALT_FLAVOURS: FlavourSpec[] = [
  { slug: "banana-ice", name: "Banana Ice", boxOnly: true },
  { slug: "berry-lemonade", name: "Berry Lemonade", boxOnly: true },
  { slug: "blue-razz-cherry", name: "Blue Razz Cherry", boxOnly: true },
  { slug: "blue-razz-gb", name: "Blue Razz Gummy Bear", boxOnly: true },
  { slug: "blue-sour-raspberry", name: "Blue Sour Raspberry", boxOnly: true },
  { slug: "blueberry-raspberry", name: "Blueberry Raspberry", boxOnly: true },
  { slug: "cola-ice", name: "Cola Ice", boxOnly: true },
  { slug: "fresh-mint", name: "Fresh Mint", boxOnly: true },
  { slug: "juicy-peach", name: "Juicy Peach", boxOnly: true },
  { slug: "lemon-and-lime", name: "Lemon & Lime", boxOnly: true },
  { slug: "mad-blue", name: "Mad Blue", boxOnly: true },
  { slug: "mango-peach-pineapple", name: "Mango Peach Pineapple", boxOnly: true },
  { slug: "mr-blue", name: "Mr Blue", boxOnly: true },
  { slug: "pink-lemonade", name: "Pink Lemonade", boxOnly: true },
  { slug: "strawberry-raspberry-ice", name: "Strawberry Raspberry Ice", boxOnly: true },
  { slug: "summer-dream", name: "Summer Dream", boxOnly: true },
];

/** Four contrasting colours in each set. Similar colours are not in the same set. */
const NIC_SALT_COLLECTIONS: CollectionSpec[] = [
  {
    key: "orchard",
    image: "set-orchard",
    collection: "Orchard",
    flavours: ["blue-razz-cherry", "banana-ice", "mr-blue", "summer-dream"],
  },
  {
    key: "picnic",
    image: "set-picnic",
    collection: "Picnic",
    flavours: ["pink-lemonade", "lemon-and-lime", "mad-blue", "cola-ice"],
  },
  {
    key: "tropic",
    image: "set-tropic",
    collection: "Tropic",
    flavours: ["juicy-peach", "blueberry-raspberry", "mango-peach-pineapple", "strawberry-raspberry-ice"],
  },
  {
    key: "carnival",
    image: "set-carnival",
    collection: "Carnival",
    flavours: ["fresh-mint", "blue-razz-gb", "berry-lemonade", "blue-sour-raspberry"],
  },
];

assertPartition(PRO_MAX_FLAVOURS, PRO_MAX_COLLECTIONS, "Pro Max");
assertPartition(PRO_ULTRA_FLAVOURS, PRO_ULTRA_COLLECTIONS, "Pro Ultra");
assertPartition(NIC_SALT_FLAVOURS, NIC_SALT_COLLECTIONS, "Pro Max 10ml nic salt");

function listing(args: {
  folder: string;
  rangeId: string;
  idPrefix: string;
  skuLine: string;
  /** Card and page title. Includes the flavours in the set. */
  name: string;
  /** Checkout line title, without the full flavour list. */
  lineName: string;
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
        name: `${args.lineName} — ${flavour.name} — ${label}`,
        price: pack === "each" ? args.eachPrice : args.boxPrice,
        postage: pack === "each" ? VAPE_EACH_POSTAGE_GBP : VAPE_BOX_POSTAGE_GBP,
        sku: `SC-${args.skuLine}-${flavour.slug.toUpperCase()}-${pack === "each" ? "EACH" : "BOX"}`,
        images: [flavour.image],
        flavourSlug: flavour.slug,
        flavourName: flavour.name,
        pack,
      });
    }
  }
  const first = options[0];
  const onlyBox = args.flavours.every((flavour) => flavour.boxOnly);
  return {
    id: first.id,
    name: args.name,
    slug: args.slug,
    description: args.bullets.join("\n"),
    shortDescription: args.shortDescription,
    price: onlyBox ? args.boxPrice : args.eachPrice,
    postage: onlyBox ? VAPE_BOX_POSTAGE_GBP : VAPE_EACH_POSTAGE_GBP,
    pack: onlyBox ? "box" : undefined,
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
  /** Whole line is a box only. No single is created, and the price line does not say "each". */
  boxSale?: boolean;
}): Product[] {
  return args.collections.map((collection) => {
    const flavours = pickFlavours(args.flavours, collection.flavours, collection.collection);
    const names = flavours.map((flavour) => flavour.name).join(", ");
    const boxSale = args.boxSale === true || flavours.every((flavour) => flavour.boxOnly);
    const boxOnly = boxSale ? [] : flavours.filter((flavour) => flavour.boxOnly).map((flavour) => flavour.name);
    const priced = boxSale
      ? `${gbp(args.boxPrice)} for ${args.unitsPerBox != null && args.unitsPerBox > 0 ? `a box of ${args.unitsPerBox}` : "a box"}`
      : priceLine(args.eachPrice, args.boxPrice, args.unitsPerBox);
    const name = `${args.productName} – ${names}`;
    return listing({
      folder: args.folder,
      rangeId: args.rangeId,
      idPrefix: `${args.idPrefix}-${collection.key}`,
      skuLine: args.skuLine,
      name,
      lineName: args.productName,
      collectionName: names,
      slug: `${args.slugPrefix}-${collection.image.replace(/^set-/, "")}`,
      setImage: `/shop/vapes/${args.folder}/${collection.image}.webp`,
      eachPrice: args.eachPrice,
      boxPrice: args.boxPrice,
      unitsPerBox: args.unitsPerBox,
      flavours,
      shortDescription: `${name}. ${args.intro} ${priced}. Flavours: ${names}. 18+ only.`,
      bullets: [
        ...args.detailBullets,
        `Flavours: ${names}`,
        priced,
        ...boxOnly.map((flavourName) => `${flavourName} is sold as a box only`),
        `Postage ${gbp(VAPE_EACH_POSTAGE_GBP)} on a single`,
        `Postage ${gbp(VAPE_BOX_POSTAGE_GBP)} when the order includes a box`,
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
    productName: "Hayati Pro Max+ 6000 20mg",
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
    productName: "Hayati Pro Ultra+ 25000 20mg",
    slugPrefix: "hayati-pro-ultra-25000",
    eachPrice: ultraEach,
    boxPrice: ultraBox,
    unitsPerBox: VAPE_BOX_QUANTITIES.proUltra25000,
    flavours: PRO_ULTRA_FLAVOURS,
    collections: PRO_ULTRA_COLLECTIONS,
    intro: "Hayati Pro Ultra+. 25000+ puffs, 20mg.",
    detailBullets: ["Hayati Pro Ultra+", "25000+ puffs", "20mg"],
  }),
  ...lineListings({
    folder: "pro-max-10ml-nic-salt",
    rangeId: "pro-max-10ml-nic-salt",
    idPrefix: "vape-salt10",
    skuLine: "SALT",
    productName: "Hayati Pro Max 10ml Nic Salts 10mg",
    slugPrefix: "hayati-pro-max-10ml-nic-salts-10mg",
    eachPrice: 18.99,
    boxPrice: 18.99,
    unitsPerBox: VAPE_BOX_QUANTITIES.proMax10mlNicSalt,
    flavours: NIC_SALT_FLAVOURS,
    collections: NIC_SALT_COLLECTIONS,
    boxSale: true,
    intro: "Hayati Pro Max 10ml nic salt. 10mg. Box of 10 only.",
    detailBullets: [
      "Hayati Pro Max 10ml nic salt",
      "10mg",
      "Box of 10 only",
      "10 bottles of one flavour",
    ],
  }),
];

/** Other collections in the same Hayati line, for the links under the flavour strip. */
export function vapeRangeMates(product: Product): Product[] {
  if (!product.rangeId) return [];
  return vapeProducts.filter((item) => item.rangeId === product.rangeId && item.slug !== product.slug);
}
