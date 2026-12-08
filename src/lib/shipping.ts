/**
 * UK postage, charged once per order.
 * The rule lives in ONE place, shared with the checkout worker:
 *   cloudflare/checkout-worker/src/shipping-rates.js
 * The worker recalculates postage server-side before charging through Viva.com.
 * Amounts live on each product (`postage` in GBP). Omit it to use £3.99. 0 = free.
 * Cali Packs use quantity bands instead (£2.99 up to 200 packs, £3.99 for 201–400,
 * £5.50 for 401–600, £6.59 over 600).
 * Stash can packs of 10 use a quantity band (£2.99, or £3.99 for 5 or more packs).
 * Ice cream cup cans are packs of 10. Postage counts the cups (10 per pack).
 */
import type { CartItem } from "@/types";
import { formatPrice } from "@/lib/utils";
import {
  CALI_PACK_POSTAGE_LABEL,
  CALI_PACK_POSTAGE_UP_TO_PENCE,
  DEFAULT_POSTAGE_PENCE,
  DELIVERY_SERVICE,
  ICE_CUP_POSTAGE_LABEL,
  NEXT_DAY_DELIVERY_FROM_LINE,
  NEXT_DAY_NOTE,
  NEXT_DAY_POSTAGE_LABEL,
  NEXT_DAY_POSTAGE_TIERS,
  POSTAGE_RULE,
  STANDARD_BAG_POSTAGE_TIERS,
  STANDARD_DELIVERY_FROM_LINE,
  STASH_CAN_POSTAGE_LABEL,
  nextDayPostagePence,
  quotePostagePence,
} from "../../cloudflare/checkout-worker/src/shipping-rates.js";

export const deliveryService: string = DELIVERY_SERVICE;

export const caliPackPostageLabel: string = CALI_PACK_POSTAGE_LABEL;

export const stashCanPostageLabel: string = STASH_CAN_POSTAGE_LABEL;

export const iceCupPostageLabel: string = ICE_CUP_POSTAGE_LABEL;

export const nextDayPostageLabel: string = NEXT_DAY_POSTAGE_LABEL;

export const nextDayNote: string = NEXT_DAY_NOTE;

export const standardDeliveryFromLine: string = STANDARD_DELIVERY_FROM_LINE;

export const nextDayDeliveryFromLine: string = NEXT_DAY_DELIVERY_FROM_LINE;

export const standardBagPostageTiers: { label: string; price: string }[] = STANDARD_BAG_POSTAGE_TIERS;

export const nextDayPostageTiers: { label: string; price: string }[] = NEXT_DAY_POSTAGE_TIERS;

export type ShippingMethod = "standard" | "nextday";

/** Postage shown for a Cali Pack order of 200 packs or fewer. */
export const CALI_PACK_POSTAGE_UP_TO_GBP = CALI_PACK_POSTAGE_UP_TO_PENCE / 100;

/** Default postage when a product does not set its own. */
export const DEFAULT_POSTAGE_GBP = DEFAULT_POSTAGE_PENCE / 100;

export const DELIVERY_LABEL = "UK postage";

/** Customer-facing rule: highest postage once, free when every item is free. */
export const DELIVERY_NOTE = `${DELIVERY_SERVICE}. ${POSTAGE_RULE}`;

/**
 * Vape pages only. A single is £3.10. A box in the order is £3.99.
 * Postage is still charged once, at the highest rate in the basket.
 * No bag rates, deals or next day.
 */
export function vapeShippingBullets(eachGbp = 3.1, boxGbp = 3.99): string[] {
  return [
    `Postage ${formatPrice(eachGbp)} on a single`,
    `Postage ${formatPrice(boxGbp)} when the order includes a box`,
    "Charged once on the order",
    "Buying more does not add postage",
    "If the basket has other products, you pay the highest postage once",
    `${deliveryService} to UK addresses`,
    "Dispatched within 2–3 business days, then usually 2–3 working days",
  ];
}

export interface DeliveryQuote {
  pricePence: number;
  price: number;
}

/** Postage in GBP for a product. Undefined uses the £3.99 default. 0 stays free. */
export function productPostageGbp(product: { postage?: number }): number {
  if (product.postage == null) return DEFAULT_POSTAGE_GBP;
  return Math.max(0, product.postage);
}

export function postageLabel(postageGbp: number): string {
  if (postageGbp <= 0) return "Free UK delivery";
  return `Postage ${formatPrice(postageGbp)}`;
}

function isCaliPackLine(product: { id?: string; categorySlug?: string }) {
  return product.categorySlug === "cali-packs" || String(product.id || "").startsWith("pack-");
}

function isStashCanPackLine(product: { id?: string; tags?: string[] }) {
  return String(product.id || "").startsWith("shop-can-") || (product.tags || []).includes("stash-can-pack");
}

function isIceCupLine(product: { id?: string; tags?: string[] }) {
  return String(product.id || "").startsWith("shop-cup-") || (product.tags || []).includes("ice-cup");
}

/** Next working day is only for a basket made entirely of bag packs. */
export function bagsOnlyBasket(items: CartItem[]): boolean {
  return items.length > 0 && items.every((item) => isCaliPackLine(item.product));
}

export function quoteForCart(items: CartItem[], method: ShippingMethod = "standard"): DeliveryQuote {
  if (method === "nextday") {
    if (!bagsOnlyBasket(items)) return { pricePence: 0, price: 0 };
    const packs = items.reduce((sum, item) => sum + item.quantity, 0);
    const pricePence = nextDayPostagePence(packs);
    return { pricePence, price: pricePence / 100 };
  }
  const pricePence = quotePostagePence(
    items.map((i) => ({
      quantity: i.quantity,
      caliPack: isCaliPackLine(i.product),
      stashCan: isStashCanPackLine(i.product),
      iceCup: isIceCupLine(i.product),
      postagePence: i.product.postage == null ? undefined : Math.round(i.product.postage * 100),
    }))
  );
  return { pricePence, price: pricePence / 100 };
}
