export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  tagline: string;
  image: string;
  productCount: number;
  /** Set on a subcategory. The parent page lists every child category's products. */
  parentSlug?: string;
}

/** One flavour photo on a vape listing. The conveyor and the big photo use this. */
export interface ProductFlavour {
  slug: string;
  /** Name printed on the box. */
  name: string;
  image: string;
  /** Sold as a box only. There is no single. */
  boxOnly?: boolean;
}

/** A purchasable size, flavour or bundle. Each option is its own catalog id so the worker can price it. */
export interface ProductOption {
  id: string;
  /** Short picker label, e.g. "Small", "Each" or "Box". */
  label: string;
  /** Full order-line title, e.g. "Black Vacuum Sealer Rolls — Small". */
  name: string;
  price: number;
  /** UK postage in GBP. 0 = free delivery. */
  postage: number;
  /**
   * What the same choice costs bought separately, including the postage
   * that basket would pay. Used to show "Save £X" on bundles.
   */
  originalPrice?: number;
  sku: string;
  /** Photos for this choice. The first one is the cart and gallery image. */
  images?: string[];
  /** Set when this choice is one flavour of a listing. */
  flavourSlug?: string;
  /** Flavour name printed on the box. */
  flavourName?: string;
  /** Each piece, or a whole box. */
  pack?: "each" | "box";
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription: string;
  price: number;
  originalPrice?: number;
  /** Cheaper unit price once quantity reaches bulkMinQty. Cali Packs: £0.20 from 50. */
  bulkPrice?: number;
  /** Quantity on this line at which bulkPrice replaces price. */
  bulkMinQty?: number;
  /**
   * UK postage in GBP, charged once per basket at the highest item rate.
   * Omit to use the £3.99 default. 0 = free UK delivery.
   */
  postage?: number;
  /** Size, flavour or bundle choices. When set, each option is what gets added to the cart. */
  options?: ProductOption[];
  /** Flavour photos. The product page shows these in a strip under the main photo. */
  flavours?: ProductFlavour[];
  /** Hayati line shared by a set of collection listings, e.g. "pro-max-6000". */
  rangeId?: string;
  /** Short collection title, e.g. "Blue Razz Collection". */
  collectionName?: string;
  /** Show the saving as "Save £X" against originalPrice, instead of a percent. */
  saveAsAmount?: boolean;
  categoryId: string;
  categorySlug: string;
  image: string;
  images: string[];
  tags: string[];
  inStock: boolean;
  isNew?: boolean;
  isFeatured?: boolean;
  minOrder?: number;
  sku: string;
  /** Set on a cart line that is one Each or Box choice. */
  pack?: "each" | "box";
  /**
   * Hide this product from customers without deleting it.
   * Hidden products stay in this file and keep their photos.
   * To sell one again, delete this flag (or set it to false), rebuild the site,
   * and redeploy the checkout worker. See README, "Hiding a product".
   */
  hidden?: boolean;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface NavItem {
  label: string;
  href: string;
  children?: { label: string; href: string; description?: string; indent?: boolean }[];
}
