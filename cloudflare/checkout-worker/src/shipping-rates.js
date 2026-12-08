/**
 * SMOKE CALI — UK POSTAGE (single source of truth for the rule)
 * -------------------------------------------------------------
 * Used by BOTH the website (cart/checkout display, via src/lib/shipping.ts)
 * and the Cloudflare checkout worker (which charges the customer through Viva.com).
 *
 * Each product has its own postage in GBP (stored as postagePence on the worker
 * catalog, generated from src/data). Products with no postage set use
 * DEFAULT_POSTAGE_PENCE (£3.99). Postage of 0 means free UK delivery.
 *
 * Cali Packs and stash can packs of 10 are the exceptions. Their postage is
 * not the figure stored on the product; it depends on how many of that kind
 * are in the basket:
 *   Cali Packs: £2.99 up to and including 200 packs, £3.99 for 201–400,
 *   £5.50 for 401–600, £6.59 over 600.
 *   Stash can packs of 10: £2.99 for 1 to 4 packs, £3.99 for 5 or more packs.
 *   Ice cream cup cans: sold as packs of 10. Postage counts the cups
 *   (10 per pack): £2.99 up to and including 40 cups, £3.50 above 40.
 * Those band rates are then compared with every other item's postage.
 *
 * Next working day (usually) is a separate choice, bags only.
 * It replaces standard postage. It is not added on top.
 * It counts bags the same way as standard bag postage, with its own tiers:
 * £4.99 up to and including 200 bags, £5.99 for 201–600 bags, £7.50 over 600.
 * Standard bag postage has its own four tiers (see below).
 * A basket that also contains anything else cannot use next day.
 *
 * Basket postage is the HIGHEST single postage, charged ONCE.
 * It is not summed across lines. Quantity does not multiply a non-pack postage.
 * If every item is free delivery, postage is £0.
 *
 * Hayati vapes: a single is postage £3.10. A box is postage £3.99.
 * Those figures are stored on each catalogue line. Highest-once then
 * means singles stay £3.10, and any box in the order makes postage £3.99
 * unless another item's postage is higher.
 *
 * After a postage or price change: rebuild the website AND redeploy the worker
 * (cd cloudflare/checkout-worker && npx wrangler deploy). Do not deploy from CI
 * unless that is explicitly requested.
 */

/** Fallback postage for any product that does not set its own. £3.99. */
export const DEFAULT_POSTAGE_PENCE = 399;

/** Hayati vape single. £3.10. A box in the order uses the higher box rate. */
export const VAPE_EACH_POSTAGE_PENCE = 310;

/** Hayati vape box. £3.99. Charged once, as the highest postage, if a box is in the order. */
export const VAPE_BOX_POSTAGE_PENCE = 399;

/** Cali Pack postage bands, in pence. Up to and including this many packs is the lower rate. */
export const CALI_PACK_POSTAGE_MAX_QTY = 200;
export const CALI_PACK_POSTAGE_MID_QTY = 400;
export const CALI_PACK_POSTAGE_HIGH_QTY = 600;
export const CALI_PACK_POSTAGE_UP_TO_PENCE = 299;
export const CALI_PACK_POSTAGE_UP_TO_400_PENCE = 399;
export const CALI_PACK_POSTAGE_UP_TO_600_PENCE = 550;
export const CALI_PACK_POSTAGE_OVER_600_PENCE = 659;

/** Customer-facing Cali Pack postage line. */
export const CALI_PACK_POSTAGE_LABEL =
  "Postage £2.99 up to 200 packs, £3.99 for 201–400 packs, £5.50 for 401–600 packs, £6.59 over 600 packs";

/** Stash can pack-of-10 postage bands, in pence. Up to and including this many packs is the lower rate. */
export const STASH_CAN_POSTAGE_MAX_PACKS = 4;
export const STASH_CAN_POSTAGE_UP_TO_PENCE = 299;
export const STASH_CAN_POSTAGE_OVER_PENCE = 399;

/** Customer-facing stash can pack postage line. */
export const STASH_CAN_POSTAGE_LABEL =
  "Postage £2.99, or £3.99 for 5 or more packs";

/**
 * Ice cream cup cans are sold as packs of 10.
 * Postage still counts the cups: one pack line is 10 cups.
 */
export const ICE_CUP_PACK_SIZE = 10;

/** Ice cream cup cans, counted as individual cups across the order. */
export const ICE_CUP_POSTAGE_MAX_QTY = 40;
export const ICE_CUP_POSTAGE_UP_TO_PENCE = 299;
export const ICE_CUP_POSTAGE_OVER_PENCE = 350;

export const ICE_CUP_POSTAGE_LABEL =
  "Postage £2.99 up to 40 cups, £3.50 above 40";

/**
 * Next working day (usually), bags only.
 * Counts bags the same way as standard bag postage, with three tiers.
 * £4.99 up to and including 200 bags, £5.99 for 201–600, £7.50 over 600.
 * Standard bag postage is a separate rule and is not changed here.
 */
export const NEXT_DAY_QTY_LOW = 200;
export const NEXT_DAY_QTY_MID = 600;
export const NEXT_DAY_POSTAGE_UP_TO_200_PENCE = 499;
export const NEXT_DAY_POSTAGE_UP_TO_600_PENCE = 599;
export const NEXT_DAY_POSTAGE_OVER_600_PENCE = 750;

export const NEXT_DAY_POSTAGE_LABEL =
  "£4.99 up to 200 bags, £5.99 for 201–600 bags, £7.50 over 600";

/** One short line where a single sentence is needed. Not a guarantee. */
export const NEXT_DAY_NOTE =
  "Next working day (usually). £4.99 up to 200 bags, £5.99 for 201–600 bags, £7.50 over 600. Order by 10am, Monday to Friday.";

/** Two short lines under Add to basket on bag product pages. */
export const STANDARD_DELIVERY_FROM_LINE = "Standard delivery from £2.99";
export const NEXT_DAY_DELIVERY_FROM_LINE = "Next day from £4.99 (order by 10am, Mon–Fri)";

/** Bullets for the delivery-price expander and the delivery page. */
export const STANDARD_BAG_POSTAGE_TIERS = [
  { label: "Up to 200 bags", price: "£2.99" },
  { label: "201–400 bags", price: "£3.99" },
  { label: "401–600 bags", price: "£5.50" },
  { label: "Over 600 bags", price: "£6.59" },
];

export const NEXT_DAY_POSTAGE_TIERS = [
  { label: "Up to 200 bags", price: "£4.99" },
  { label: "201–600 bags", price: "£5.99" },
  { label: "Over 600 bags", price: "£7.50" },
];

export const DELIVERY_SERVICE = "Evri tracked delivery";

/** Shown beside the postage total. Postage is not calculated from weight. */
export const POSTAGE_RULE =
  "Cali Packs are postage £2.99 up to 200 packs in the order, £3.99 for 201–400 packs, £5.50 for 401–600 packs, and £6.59 over 600 packs. Stash can packs of 10 are postage £2.99, or £3.99 if you order 5 or more packs. Ice cream cup cans are postage £2.99 up to 40 cups, and £3.50 above 40. Hayati vapes are postage £3.10 each. Postage is £3.99 when the order includes a vape box. Every other product shows its own UK postage, or free UK delivery. When you order several items you pay the highest postage once. If every item includes free delivery, postage is £0.";

/**
 * Postage in pence for one non-pack line. Missing or non-numeric values use the default.
 * 0 is free delivery and must be kept as 0.
 */
export function linePostagePence(postagePence) {
  if (postagePence == null || postagePence === "") return DEFAULT_POSTAGE_PENCE;
  const n = Number(postagePence);
  if (!Number.isFinite(n)) return DEFAULT_POSTAGE_PENCE;
  return Math.max(0, Math.round(n));
}

/**
 * One Cali Pack postage for the whole basket, from the total number of packs.
 * £2.99 up to 200, £3.99 for 201–400, £5.50 for 401–600, £6.59 over 600.
 */
export function caliPackPostagePence(totalPacks) {
  const qty = Math.floor(Number(totalPacks) || 0);
  if (qty < 1) return 0;
  if (qty <= CALI_PACK_POSTAGE_MAX_QTY) return CALI_PACK_POSTAGE_UP_TO_PENCE;
  if (qty <= CALI_PACK_POSTAGE_MID_QTY) return CALI_PACK_POSTAGE_UP_TO_400_PENCE;
  if (qty <= CALI_PACK_POSTAGE_HIGH_QTY) return CALI_PACK_POSTAGE_UP_TO_600_PENCE;
  return CALI_PACK_POSTAGE_OVER_600_PENCE;
}

/** One stash can pack postage for the whole basket, from the total number of packs of 10. */
export function stashCanPostagePence(totalPacks) {
  const qty = Math.floor(Number(totalPacks) || 0);
  if (qty < 1) return 0;
  return qty <= STASH_CAN_POSTAGE_MAX_PACKS
    ? STASH_CAN_POSTAGE_UP_TO_PENCE
    : STASH_CAN_POSTAGE_OVER_PENCE;
}

/** One ice cream cup postage for the whole basket, from the total number of cups. */
export function iceCupPostagePence(totalCups) {
  const qty = Math.floor(Number(totalCups) || 0);
  if (qty < 1) return 0;
  return qty <= ICE_CUP_POSTAGE_MAX_QTY
    ? ICE_CUP_POSTAGE_UP_TO_PENCE
    : ICE_CUP_POSTAGE_OVER_PENCE;
}

/**
 * Next working day postage for a bags-only order.
 * Counts bags the same way as standard bag postage.
 * £4.99 up to 200, £5.99 for 201–600, £7.50 over 600.
 */
export function nextDayPostagePence(totalBags) {
  const qty = Math.floor(Number(totalBags) || 0);
  if (qty < 1) return 0;
  if (qty <= NEXT_DAY_QTY_LOW) return NEXT_DAY_POSTAGE_UP_TO_200_PENCE;
  if (qty <= NEXT_DAY_QTY_MID) return NEXT_DAY_POSTAGE_UP_TO_600_PENCE;
  return NEXT_DAY_POSTAGE_OVER_600_PENCE;
}

/**
 * Basket postage in pence.
 * Lines with `caliPack: true` are counted together and charged the Cali Pack band,
 * not their stored postagePence. Lines with `stashCan: true` are counted together
 * and charged the stash can pack band. Lines with `iceCup: true` are packs of
 * ICE_CUP_PACK_SIZE cups; postage uses the cup total. The result is the highest postage, once.
 * @param {Array<{ postagePence?: number, quantity?: number, caliPack?: boolean, stashCan?: boolean, iceCup?: boolean }>|null|undefined} items
 * @returns {number}
 */
export function quotePostagePence(items) {
  let highest = 0;
  let seen = false;
  let packQty = 0;
  let canPackQty = 0;
  let cupQty = 0;
  for (const item of items || []) {
    const qty = Math.floor(Number(item && item.quantity) || 0);
    if (qty < 1) continue;
    seen = true;
    if (item && item.caliPack) {
      packQty += qty;
      continue;
    }
    if (item && item.stashCan) {
      canPackQty += qty;
      continue;
    }
    if (item && item.iceCup) {
      cupQty += qty * ICE_CUP_PACK_SIZE;
      continue;
    }
    const pence = linePostagePence(item.postagePence);
    if (pence > highest) highest = pence;
  }
  const packPostage = caliPackPostagePence(packQty);
  if (packPostage > highest) highest = packPostage;
  const canPostage = stashCanPostagePence(canPackQty);
  if (canPostage > highest) highest = canPostage;
  const cupPostage = iceCupPostagePence(cupQty);
  if (cupPostage > highest) highest = cupPostage;
  return seen ? highest : 0;
}
