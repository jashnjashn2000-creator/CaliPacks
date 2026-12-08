/**
 * Smoke Cali — Viva.com Smart Checkout Cloudflare Worker
 * -------------------------------------------------------
 * Secret keys stay on this worker, never in public website JavaScript.
 *
 * Flow (Viva "Smart Checkout"):
 *   1. Browser POSTs the basket (product IDs + quantities + delivery details) to /api/checkout/create.
 *   2. Worker prices everything ITSELF from product-catalog.js + shipping-rates.js (never trusts browser prices or postage),
 *      gets an OAuth2 token from Viva, creates a payment order, and returns the Viva checkout URL.
 *   3. Browser is redirected to Viva to pay, then Viva sends the customer to the success / failure URL
 *      set on the Viva payment source.
 *   4. The success page calls /api/checkout/verify, and Viva's "Transaction Payment Created" webhook
 *      calls /api/viva/webhook. Both re-check the payment with Viva's Retrieve Transaction API before
 *      anything is treated as paid. Only the webhook sends the order notifications (Zapier / Resend).
 *
 * Secrets (wrangler secret put <NAME>):
 *   VIVA_CLIENT_ID        Smart Checkout client ID      (Viva > Settings > API Access)
 *   VIVA_CLIENT_SECRET    Smart Checkout client secret  (Viva > Settings > API Access)
 *   VIVA_SOURCE_CODE      4-digit code of the Smart Checkout payment source
 *   VIVA_MERCHANT_ID      Merchant ID (webhook verification key)  (Viva > Settings > API Access)
 *   VIVA_API_KEY          API Key (webhook verification key)      (Viva > Settings > API Access)
 * Plain variables (wrangler.jsonc "vars" or dashboard):
 *   VIVA_ENV              "demo" (default, fake payments) or "live" (real money)
 *   SITE_URL              https://smokecali.co.uk
 * Optional:
 *   VIVA_WEBHOOK_KEY      Paste the verification key directly instead of fetching it with MERCHANT_ID + API_KEY
 *   ZAPIER_WEBHOOK_URL, RESEND_API_KEY, OWNER_NOTIFY_EMAIL, RESEND_FROM_EMAIL
 *   CUSTOMER_EMAIL_FROM   Verified sender for the customer confirmation, e.g.
 *                         Smoke Cali <orders@smokecali.co.uk>
 *   RESEND_FROM_EMAIL     Shop-alert sender. Also used for the customer copy when
 *                         CUSTOMER_EMAIL_FROM is unset.
 *                         Leave both unset, or set either to onboarding@resend.dev,
 *                         to skip the customer email. That address can only deliver
 *                         to the Resend account owner. A skip or a send failure is
 *                         logged and does not fail the paid order.
 */

import {
  quotePostagePence,
  nextDayPostagePence,
  DEFAULT_POSTAGE_PENCE,
  DELIVERY_SERVICE,
  POSTAGE_RULE,
} from "./shipping-rates.js";
import { priceLinesPence } from "./order-deals.js";
import { PRODUCT_CATALOG } from "./product-catalog.js";

const DEFAULT_OWNER_EMAIL = "hello@calipacks.co.uk";
const ORDER_TAG = "SCV1:"; // prefix on merchantTrns so we only act on orders this worker created
const MERCHANT_TRNS_MAX = 1800; // Viva allows long merchantTrns; stay well inside it
const MAX_ORDER_PENCE = 1_000_000; // £10,000 safety cap per online order
const MAX_LINE_QTY = 10_000;
const MAX_LINES = 150;

const ALLOWED_ORIGINS = new Set([
  "https://smokecali.co.uk",
  "https://www.smokecali.co.uk",
  "http://127.0.0.1:3000",
  "http://localhost:3000",
  "http://127.0.0.1:8787",
  "http://localhost:8787",
  "http://192.168.1.17:3000",
  "http://192.168.1.12:3000",
]);

function corsHeaders(origin) {
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
  if (origin && (ALLOWED_ORIGINS.has(origin) || origin.endsWith(".github.io"))) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Vary"] = "Origin";
  }
  return headers;
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...corsHeaders(origin),
    },
  });
}

function clean(v, max = 200) {
  return String(v || "").trim().slice(0, max);
}

function money(pence) {
  return `£${((Number(pence) || 0) / 100).toFixed(2)}`;
}

// ---------------------------------------------------------------------------
// Viva configuration (demo / live switch)
// ---------------------------------------------------------------------------

function vivaMode(env) {
  const v = String(env.VIVA_ENV || "demo").trim().toLowerCase();
  return v === "live" || v === "production" || v === "prod" ? "live" : "demo";
}

function vivaHosts(env) {
  if (vivaMode(env) === "live") {
    return {
      accounts: "https://accounts.vivapayments.com", // OAuth2 token
      api: "https://api.vivapayments.com", // checkout/v2 (OAuth2)
      web: "https://www.vivapayments.com", // checkout page + Basic-auth API
    };
  }
  return {
    accounts: "https://demo-accounts.vivapayments.com",
    api: "https://demo-api.vivapayments.com",
    web: "https://demo.vivapayments.com",
  };
}

function isPlaceholder(v) {
  const s = String(v || "").trim();
  return !s || /your_|placeholder|example|xxx|changeme/i.test(s);
}

function vivaCheckoutConfigured(env) {
  return (
    !isPlaceholder(env.VIVA_CLIENT_ID) &&
    !isPlaceholder(env.VIVA_CLIENT_SECRET) &&
    /^[A-Za-z0-9]{3,12}$/.test(String(env.VIVA_SOURCE_CODE || "").trim())
  );
}

function vivaWebhookConfigured(env) {
  return (
    !isPlaceholder(env.VIVA_WEBHOOK_KEY) ||
    (!isPlaceholder(env.VIVA_MERCHANT_ID) && !isPlaceholder(env.VIVA_API_KEY))
  );
}

/**
 * Viva order codes are 16-digit numbers that can exceed what JavaScript numbers hold
 * exactly. Quote them as strings BEFORE parsing JSON (Viva's own advice).
 */
function parseVivaJson(text) {
  const quoted = String(text || "").replace(
    /("(?:orderCode|OrderCode|ParentOrderCode)"\s*:\s*)(\d{12,})/g,
    '$1"$2"'
  );
  return JSON.parse(quoted);
}

// ---------------------------------------------------------------------------
// Viva API calls
// ---------------------------------------------------------------------------

let tokenCache = { key: "", token: "", expires: 0 };

async function getVivaToken(env) {
  const id = String(env.VIVA_CLIENT_ID || "").trim();
  const secret = String(env.VIVA_CLIENT_SECRET || "").trim();
  const hosts = vivaHosts(env);
  const cacheKey = `${hosts.accounts}|${id}`;
  if (tokenCache.key === cacheKey && tokenCache.token && Date.now() < tokenCache.expires) {
    return tokenCache.token;
  }
  const resp = await fetch(`${hosts.accounts}/connect/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${id}:${secret}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const text = await resp.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    // leave empty
  }
  if (!resp.ok || !data.access_token) {
    console.error("Viva token request failed", resp.status, text.slice(0, 200));
    throw new Error("Could not sign in to Viva. Check VIVA_CLIENT_ID, VIVA_CLIENT_SECRET and VIVA_ENV.");
  }
  const ttl = Math.max(60, (Number(data.expires_in) || 3600) - 120);
  tokenCache = { key: cacheKey, token: data.access_token, expires: Date.now() + ttl * 1000 };
  return data.access_token;
}

async function vivaCreateOrder(env, orderBody) {
  const token = await getVivaToken(env);
  const resp = await fetch(`${vivaHosts(env).api}/checkout/v2/orders`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(orderBody),
  });
  const text = await resp.text();
  let data = {};
  try {
    data = parseVivaJson(text);
  } catch {
    // leave empty
  }
  const orderCode = data.orderCode || data.OrderCode;
  if (!resp.ok || !orderCode) {
    console.error(
      "Viva create order failed",
      resp.status,
      resp.headers.get("X-Viva-CorrelationId") || "",
      text.slice(0, 300)
    );
    throw new Error("Viva could not create the payment order.");
  }
  return String(orderCode);
}

/** Retrieve Transaction API — the source of truth for whether a payment really happened. */
async function vivaRetrieveTransaction(env, transactionId) {
  const token = await getVivaToken(env);
  const resp = await fetch(
    `${vivaHosts(env).api}/checkout/v2/transactions/${encodeURIComponent(transactionId)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const text = await resp.text();
  if (resp.status === 404) return null;
  if (!resp.ok) {
    console.error("Viva retrieve transaction failed", resp.status, text.slice(0, 200));
    throw new Error("Could not check the payment with Viva.");
  }
  return parseVivaJson(text);
}

let webhookKeyCache = { key: "", value: "", expires: 0 };

/** Verification key Viva expects our webhook URL to print when you press "Verify". */
async function getWebhookKey(env) {
  const manual = String(env.VIVA_WEBHOOK_KEY || "").trim();
  if (!isPlaceholder(manual)) return manual;
  const merchantId = String(env.VIVA_MERCHANT_ID || "").trim();
  const apiKey = String(env.VIVA_API_KEY || "").trim();
  if (isPlaceholder(merchantId) || isPlaceholder(apiKey)) return "";
  const web = vivaHosts(env).web;
  const cacheKey = `${web}|${merchantId}`;
  if (webhookKeyCache.key === cacheKey && webhookKeyCache.value && Date.now() < webhookKeyCache.expires) {
    return webhookKeyCache.value;
  }
  const resp = await fetch(`${web}/api/messages/config/token`, {
    headers: { Authorization: `Basic ${btoa(`${merchantId}:${apiKey}`)}` },
  });
  const data = await resp.json().catch(() => ({}));
  const key = data.Key || data.key || "";
  if (!resp.ok || !key) {
    console.error("Viva webhook key request failed", resp.status);
    return "";
  }
  webhookKeyCache = { key: cacheKey, value: key, expires: Date.now() + 3600_000 };
  return key;
}

// ---------------------------------------------------------------------------
// Pricing — always calculated here from trusted data
// ---------------------------------------------------------------------------

function normalizeAddress(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    name: clean(src.name, 120),
    phone: clean(src.phone, 40),
    line1: clean(src.line1 || src.address, 200),
    city: clean(src.city, 80),
    postcode: clean(src.postcode, 16).toUpperCase(),
  };
}

function validateAddress(addr) {
  if (!addr.name) return "Full name is required.";
  if (!addr.phone || addr.phone.length < 7) return "A valid phone number is required.";
  if (!addr.line1) return "Delivery address is required.";
  if (!addr.city) return "Town / city is required.";
  if (!addr.postcode || addr.postcode.length < 5) return "A valid UK postcode is required.";
  return "";
}

/**
 * Builds the order total. Only `productId` and `quantity` are taken from the browser.
 * Names, prices and postage come from PRODUCT_CATALOG.
 * Basket postage is the highest single postage, charged once (not summed, not × quantity).
 * Cali Pack postage is one band from the total number of packs.
 * Stash can pack-of-10 postage is one band from the total number of packs.
 * 128 or more Cali Packs are £0.18 each (never dearer than the line price).
 * 3 or more grip-seal zipper boxes are 5% off each box. Sizes can be mixed.
 * All maths is in whole pence to avoid rounding errors.
 */

function isCaliPackProduct(productId, product) {
  return (product && product.caliPack === true) || String(productId).startsWith("pack-");
}

function isStashCanProduct(productId, product) {
  return (product && product.stashCan === true) || String(productId).startsWith("shop-can-");
}

function isIceCupProduct(productId, product) {
  return (product && product.iceCup === true) || String(productId).startsWith("shop-cup-");
}

function isZipperBoxProduct(productId, product) {
  return (product && product.zipperBox === true) || String(productId).startsWith("shop-zip-");
}

function normaliseShippingMethod(method) {
  return method === "nextday" ? "nextday" : "standard";
}

function buildTotals(items, shippingMethod) {
  if (!Array.isArray(items) || !items.length) throw new Error("Cart is empty.");
  if (items.length > MAX_LINES) throw new Error("Too many different products in one order.");

  const merged = new Map();
  for (const raw of items) {
    const productId = clean(raw && (raw.productId || raw.id), 80);
    const qty = Math.floor(Number(raw && raw.quantity));
    if (!productId || !Number.isFinite(qty) || qty < 1) continue;
    merged.set(productId, (merged.get(productId) || 0) + qty);
  }
  if (!merged.size) throw new Error("Cart is empty.");

  const pending = [];
  for (const [productId, quantity] of merged) {
    const product = Object.prototype.hasOwnProperty.call(PRODUCT_CATALOG, productId)
      ? PRODUCT_CATALOG[productId]
      : null;
    if (!product || product.hidden === true) {
      throw new Error("One of the items in your basket is no longer available. Please refresh the page.");
    }
    if (!product.inStock) throw new Error(`${product.name} is currently out of stock.`);
    if (quantity > MAX_LINE_QTY) throw new Error(`Please contact us to order that many of ${product.name}.`);
    if (quantity < product.minOrder) {
      throw new Error(`${product.name}: the minimum order is ${product.minOrder}.`);
    }
    const caliPack = isCaliPackProduct(productId, product);
    const stashCan = isStashCanProduct(productId, product);
    const iceCup = isIceCupProduct(productId, product);
    const zipperBox = isZipperBoxProduct(productId, product);
    const postagePence = caliPack || stashCan || iceCup
      ? 0
      : product.postagePence == null
        ? DEFAULT_POSTAGE_PENCE
        : product.postagePence;
    pending.push({
      productId,
      product,
      quantity,
      caliPack,
      stashCan,
      iceCup,
      zipperBox,
      postagePence,
    });
  }

  const priced = priceLinesPence(
    pending.map((row) => ({
      id: row.productId,
      quantity: row.quantity,
      pricePence: row.product.pricePence,
      bulkPricePence: row.product.bulkPricePence,
      bulkMinQty: row.product.bulkMinQty,
      caliPack: row.caliPack,
      zipperBox: row.zipperBox,
    }))
  );
  const pricedById = new Map(priced.lines.map((line) => [line.id, line]));
  const lines = pending.map((row) => {
    const pricedLine = pricedById.get(row.productId);
    return {
      productId: row.productId,
      title: row.product.name,
      quantity: row.quantity,
      unitPence: pricedLine.unitPence,
      linePence: pricedLine.linePence,
      postagePence: row.postagePence,
      caliPack: row.caliPack,
      stashCan: row.stashCan,
      iceCup: row.iceCup,
    };
  });
  const subtotalPence = priced.subtotalPence;

  const method = normaliseShippingMethod(shippingMethod);
  if (method === "nextday" && lines.some((line) => !line.caliPack)) {
    throw new Error("Next working day is only available when every item in the basket is a bag.");
  }
  const packQty = lines.reduce((sum, line) => sum + (line.caliPack ? line.quantity : 0), 0);
  const shippingPence = method === "nextday"
    ? nextDayPostagePence(packQty)
    : quotePostagePence(
        lines.map((l) => ({
          quantity: l.quantity,
          postagePence: l.postagePence,
          caliPack: l.caliPack,
          stashCan: l.stashCan,
          iceCup: l.iceCup,
        }))
      );
  const totalPence = subtotalPence + shippingPence;
  if (totalPence > MAX_ORDER_PENCE) {
    throw new Error("This order is too large for online checkout. Please contact us on WhatsApp.");
  }
  return {
    lines,
    subtotalPence,
    shippingPence,
    shippingMethod: method,
    shippingBand: method === "nextday"
      ? "Next working day (usually)"
      : shippingPence > 0
        ? "Highest item postage"
        : "Free UK delivery",
    totalPence,
  };
}

const createHits = new Map();
function rateLimited(ip, bucketName = "create", limit = 12) {
  const key = `${bucketName}:${String(ip || "unknown").slice(0, 64)}`;
  const now = Date.now();
  let bucket = createHits.get(key);
  if (!bucket || now - bucket.start > 60_000) {
    bucket = { start: now, count: 0 };
    createHits.set(key, bucket);
  }
  bucket.count += 1;
  if (createHits.size > 4000) {
    for (const [k, v] of createHits) {
      if (now - v.start > 60_000) createHits.delete(k);
    }
  }
  return bucket.count > limit;
}

// ---------------------------------------------------------------------------
// Compact order record stored on the Viva order (merchantTrns)
// ---------------------------------------------------------------------------

function newReference() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return `SC-${out}`;
}

function shortId(id) {
  return id.startsWith("pack-") ? `p${id.slice(5)}` : id;
}
function longId(id) {
  return /^p\d/.test(id) ? `pack-${id.slice(1)}` : id;
}

function encodeOrderRecord(record) {
  const make = (withNotes) =>
    ORDER_TAG +
    JSON.stringify({
      r: record.reference,
      t: record.totalPence,
      s: record.shippingPence,
      b: record.shippingBand,
      e: record.email,
      a: [record.address.name, record.address.phone, record.address.line1, record.address.city, record.address.postcode],
      i: record.lines.map((l) => [shortId(l.productId), l.quantity]),
      n: withNotes ? record.notes : "",
    });
  let text = make(true);
  if (text.length > MERCHANT_TRNS_MAX) text = make(false);
  if (text.length > MERCHANT_TRNS_MAX) {
    throw new Error("This basket is too large for one online order. Please split it, or order via WhatsApp.");
  }
  return text;
}

function decodeOrderRecord(text) {
  const s = String(text || "");
  if (!s.startsWith(ORDER_TAG)) return null;
  try {
    const r = JSON.parse(s.slice(ORDER_TAG.length));
    const a = Array.isArray(r.a) ? r.a : [];
    return {
      reference: String(r.r || ""),
      totalPence: Number(r.t) || 0,
      shippingPence: Number(r.s) || 0,
      shippingBand: String(r.b || ""),
      email: String(r.e || ""),
      address: { name: a[0] || "", phone: a[1] || "", line1: a[2] || "", city: a[3] || "", postcode: a[4] || "" },
      items: (Array.isArray(r.i) ? r.i : []).map(([id, qty]) => {
        const productId = longId(String(id));
        const product = Object.prototype.hasOwnProperty.call(PRODUCT_CATALOG, productId)
          ? PRODUCT_CATALOG[productId]
          : null;
        return { productId, name: product ? product.name : productId, quantity: Number(qty) || 0, image: product && product.image ? product.image : "" };
      }),
      notes: String(r.n || ""),
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Order notifications (Zapier / Resend) — unchanged behaviour, Viva data
// ---------------------------------------------------------------------------

const EMAIL_SITE_BASE = "https://smokecali.co.uk";
const EMAIL_THUMB_PX = 72;

/**
 * Small copy of a product photo for emails. The site keeps 480px thumbnails:
 *   /products/x.webp      -> /products/thumbs/x.webp
 *   /shop/x.webp          -> /shop/thumbs/x.webp
 *   /shop/vapes/a/x.webp  -> /shop/thumbs/vapes/a/x.webp
 * Returns an absolute https URL on smokecali.co.uk, or "" when there is no photo.
 */
function emailThumbUrl(image) {
  const img = String(image || "").trim();
  if (/^https:\/\//i.test(img)) return img;
  if (!img.startsWith("/")) return "";
  let thumb = img;
  const vape = img.match(/^\/shop\/vapes\/(.+)$/);
  const plain = img.match(/^\/(products|shop)\/(?!thumbs\/)([^/]+)$/);
  if (vape) thumb = `/shop/thumbs/vapes/${vape[1]}`;
  else if (plain) thumb = `/${plain[1]}/thumbs/${plain[2]}`;
  return EMAIL_SITE_BASE + thumb.split("/").map(encodeURIComponent).join("/").replace(/%2F/g, "/");
}

/** Table-based item list with a small photo beside each line (owner order email). */
function ownerItemsHtml(items, shippingPence, shippingBand) {
  if (!items.length) {
    return `<p style="margin:0;">(Order details not available — see the Viva dashboard)</p>`;
  }
  const rows = items.map((li) => {
    const src = emailThumbUrl(li.image);
    const photo = src
      ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(li.name)}" width="${EMAIL_THUMB_PX}" height="${EMAIL_THUMB_PX}" style="display:block;width:${EMAIL_THUMB_PX}px;height:${EMAIL_THUMB_PX}px;object-fit:contain;border:0;background:#ffffff;">`
      : "";
    return `<tr>
        <td width="${EMAIL_THUMB_PX}" valign="middle" style="width:${EMAIL_THUMB_PX}px;padding:6px 12px 6px 0;border-bottom:1px solid #ece7dc;">${photo}</td>
        <td valign="middle" style="padding:6px 0;border-bottom:1px solid #ece7dc;font-size:15px;line-height:1.4;color:#12211c;"><strong>${escapeHtml(li.quantity)}×</strong> ${escapeHtml(li.name)}</td>
      </tr>`;
  });
  const postage = shippingPence
    ? `UK postage (${escapeHtml(shippingBand)}) — ${escapeHtml(money(shippingPence))}`
    : "UK postage — free";
  rows.push(`<tr>
        <td width="${EMAIL_THUMB_PX}" style="width:${EMAIL_THUMB_PX}px;padding:6px 12px 6px 0;"></td>
        <td valign="middle" style="padding:6px 0;font-size:15px;line-height:1.4;color:#12211c;">${postage}</td>
      </tr>`);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
      ${rows.join("\n      ")}
    </table>`;
}

function buildOwnerEmailHtml({ reference, total, warning, name, email, phone, items, shippingPence, shippingBand, addressText, notes, orderCode, transactionId }) {
  const line = (label, value) =>
    `<p style="margin:0 0 4px;"><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`;
  return `<!doctype html>
<html lang="en-GB">
<body style="margin:0;padding:0;background:#f7f4ee;color:#12211c;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f4ee;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:16px;">
        <tr><td style="background:#163832;padding:22px 24px;">
          <p style="margin:0;font-size:20px;font-weight:700;color:#ffffff;">Smoke Cali</p>
          <p style="margin:6px 0 0;font-size:13px;color:#d7bc78;">New order</p>
        </td></tr>
        <tr><td style="padding:24px;font-size:15px;line-height:1.5;">
          <p style="margin:0 0 16px;">A paid order was placed on smokecali.co.uk.</p>
          ${warning ? `<p style="margin:0 0 16px;padding:10px 12px;background:#fff3cd;color:#7a4e12;font-weight:700;">${escapeHtml(warning)}</p>` : ""}
          ${line("Reference", reference)}
          ${line("Total paid", total)}
          ${line("Customer", `${name || "—"} <${email || ""}>`)}
          ${line("Phone", phone || "—")}
          <p style="margin:16px 0 8px;font-weight:700;">Items</p>
          ${ownerItemsHtml(items, shippingPence, shippingBand)}
          <p style="margin:16px 0 4px;font-weight:700;">Delivery</p>
          <p style="margin:0 0 4px;">${escapeHtml(addressText || "—")}</p>
          ${notes ? `<p style="margin:8px 0 0;"><strong>Notes:</strong> ${escapeHtml(notes)}</p>` : ""}
          <p style="margin:16px 0 0;font-size:12px;color:#3d4a46;">Viva order code: ${escapeHtml(orderCode)}<br>Viva transaction: ${escapeHtml(transactionId)}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildOrderAlert({ order, orderCode, transactionId, paidPence, mismatch }) {
  const total = money(paidPence);
  const o = order || { reference: "", email: "", address: {}, items: [], notes: "", shippingPence: 0, shippingBand: "" };
  const name = o.address.name || "";
  const phone = o.address.phone || "";
  const addressText = [o.address.name, o.address.line1, o.address.city, o.address.postcode, phone]
    .filter(Boolean)
    .join(", ");
  const linesText = o.items.length
    ? o.items.map((li) => `• ${li.quantity}× ${li.name}`).join("\n") +
      (o.shippingPence ? `\n• UK postage (${o.shippingBand}) — ${money(o.shippingPence)}` : "\n• UK postage — free")
    : "(Order details not available — see the Viva dashboard)";
  const warning = mismatch
    ? "⚠ CHECK THIS ORDER: the amount paid does not match the basket total recorded. Check the Viva dashboard before dispatching."
    : "";
  const reference = o.reference || orderCode;

  return {
    event: "smoke_cali.order_paid",
    source: "smoke-cali-checkout-webhook",
    // session_id / payment_intent keep the old field names so existing Zaps keep working
    session_id: orderCode,
    payment_intent: transactionId,
    order_code: orderCode,
    transaction_id: transactionId,
    reference,
    amount_formatted: total,
    customer_email: o.email,
    customer_name: name,
    whatsapp_message: [
      "🛒 *Smoke Cali — NEW ORDER*",
      warning,
      `Ref: ${reference}`,
      `Total: ${total}`,
      `Email: ${o.email || "—"}`,
      `Name: ${name || "—"}`,
      `Phone: ${phone || "—"}`,
      "",
      "Items:",
      linesText,
      "",
      `Deliver to: ${addressText || "—"}`,
      o.notes ? `Notes: ${o.notes}` : "",
      `Viva order: ${orderCode}`,
    ]
      .filter((l) => l !== "")
      .join("\n"),
    email_subject: `New Smoke Cali order ${reference} — ${total}`,
    email_body: [
      "A paid order was placed on smokecali.co.uk.",
      warning,
      "",
      `Reference: ${reference}`,
      `Total paid: ${total}`,
      `Customer: ${name || "—"} <${o.email}>`,
      `Phone: ${phone || "—"}`,
      "",
      "Items:",
      linesText,
      "",
      "Delivery:",
      addressText || "—",
      o.notes ? `\nNotes: ${o.notes}` : "",
      "",
      `Viva order code: ${orderCode}`,
      `Viva transaction: ${transactionId}`,
    ].join("\n"),
    email_html: buildOwnerEmailHtml({
      reference,
      total,
      warning,
      name,
      email: o.email,
      phone,
      items: o.items,
      shippingPence: o.shippingPence,
      shippingBand: o.shippingBand,
      addressText,
      notes: o.notes,
      orderCode,
      transactionId,
    }),
  };
}

async function notifyZapier(env, payload) {
  const hook = String(env.ZAPIER_WEBHOOK_URL || "").trim();
  if (!hook || !/^https:\/\//i.test(hook)) {
    return { skipped: true, reason: "ZAPIER_WEBHOOK_URL not set" };
  }
  // The HTML version is only for the owner email. Zapier keeps the same fields as before.
  const { email_html: _ownerHtml, ...zapierPayload } = payload;
  const resp = await fetch(hook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(zapierPayload),
  });
  const text = await resp.text();
  if (!resp.ok) return { ok: false, status: resp.status, body: text.slice(0, 300) };
  return { ok: true, status: resp.status };
}

async function notifyOwnerEmail(env, payload) {
  const apiKey = String(env.RESEND_API_KEY || "").trim();
  if (!apiKey) return { skipped: true, reason: "RESEND_API_KEY not set" };
  const to = String(env.OWNER_NOTIFY_EMAIL || DEFAULT_OWNER_EMAIL).trim();
  const from = String(env.RESEND_FROM_EMAIL || "Smoke Cali <orders@smokecali.co.uk>").trim();
  const resp = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: payload.email_subject,
      text: payload.email_body,
      ...(payload.email_html ? { html: payload.email_html } : {}),
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) return { ok: false, status: resp.status, error: data };
  return { ok: true, id: data.id };
}

const SHOP_EMAIL = "smokecaliltd@gmail.com";
const SHOP_WHATSAPP = "07473 108067";
const SHOP_ADDRESS = "5 Sagar Street, M8 8EU, Manchester, United Kingdom";

function usableFrom(value) {
  const from = String(value || "").trim();
  if (!from || /onboarding@resend\.dev/i.test(from)) return "";
  return from;
}

/** Sender for the customer copy. onboarding@resend.dev cannot deliver to buyers. */
function customerFromAddress(env) {
  return usableFrom(env.CUSTOMER_EMAIL_FROM) || usableFrom(env.RESEND_FROM_EMAIL);
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function siteBase(env) {
  return String(env.SITE_URL || "https://smokecali.co.uk").replace(/\/+$/, "");
}

/**
 * Plain-text order confirmation for the customer. The business alert email is separate
 * and is left unchanged.
 */
function buildCustomerConfirmation(env, { order, paidPence }) {
  const o = order || { reference: "", email: "", items: [], shippingPence: 0 };
  const reference = o.reference || "your order";
  const base = siteBase(env);
  let itemLines = "(We have your payment. We will confirm the items if you reply to this email.)";
  try {
    const totals = buildTotals((o.items || []).map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
    })));
    itemLines = totals.lines
      .map((line) => `• ${line.quantity}× ${line.title} — ${money(line.linePence)}`)
      .join("\n");
  } catch (err) {
    console.error("customer confirmation could not reprice lines", err);
    if (o.items && o.items.length) {
      itemLines = o.items.map((item) => `• ${item.quantity}× ${item.name}`).join("\n");
    }
  }
  const postage = Number(o.shippingPence) > 0 ? money(o.shippingPence) : "£0.00";
  const nextDay = /next working day/i.test(String(o.shippingBand || ""));
  const deliveryCopy = nextDay
    ? [
        "Delivery",
        "You chose next working day (usually).",
        "Order cut-off is 10am, Monday to Friday.",
        "This is not a guaranteed next-day service.",
        `We send by ${DELIVERY_SERVICE}.`,
      ]
    : [
        "Delivery",
        `We send in-stock orders by ${DELIVERY_SERVICE}. We dispatch within 2–3 business days, and delivery then usually takes 2–3 working days.`,
      ];

  const text = [
      "Thank you for your order from Smoke Cali.",
      "",
      "Seller",
      "Smoke Cali Ltd",
      "Company number 16543027",
      SHOP_ADDRESS,
      `Email: ${SHOP_EMAIL}`,
      `WhatsApp: ${SHOP_WHATSAPP}`,
      "",
      `Order reference: ${reference}`,
      "",
      "Items",
      itemLines,
      `Postage: ${postage}`,
      o.shippingBand ? `Service: ${o.shippingBand}` : "",
      `Total: ${money(paidPence)}`,
      "",
      ...deliveryCopy,
      "",
      "Cancellation and returns",
      "You can cancel within 14 days of delivery. The 14 days start on the day after the goods are delivered. You then have 14 days to send them back, and we refund you within 14 days of receiving them (or of proof of postage, if earlier).",
      "If you cancel before we dispatch, we refund the full amount, including postage, and the parcel is not sent. Email or WhatsApp us as soon as you can.",
      "If you change your mind after delivery, you pay the return postage. If the goods are faulty, damaged or not what you ordered, we pay the return postage.",
      "A clear written cancellation is enough to cancel. Email or WhatsApp us for the return address.",
      `Returns: ${base}/returns/`,
      `Terms: ${base}/terms/`,
      "",
      "This does not affect your statutory rights under the Consumer Contracts (Information, Cancellation and Additional Charges) Regulations 2013 or the Consumer Rights Act 2015.",
    ].join("\n");

  const itemHtml = escapeHtml(itemLines).replace(/\n/g, "<br>");
  const deliveryHtml = deliveryCopy.map((line) => `<p style="margin:0 0 8px;">${escapeHtml(line)}</p>`).join("");
  const html = `<!doctype html>
<html lang="en-GB">
<body style="margin:0;padding:0;background:#f7f4ee;color:#12211c;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#163832;padding:22px 24px;">
          <p style="margin:0;font-size:20px;font-weight:700;color:#ffffff;">Smoke Cali</p>
          <p style="margin:6px 0 0;font-size:13px;color:#d7bc78;">Order confirmation</p>
        </td></tr>
        <tr><td style="padding:24px;font-size:15px;line-height:1.5;">
          <p style="margin:0 0 16px;">Thank you for your order.</p>
          <p style="margin:0 0 16px;"><strong>Order reference:</strong> ${escapeHtml(reference)}</p>
          <p style="margin:0 0 8px;font-weight:700;">Items</p>
          <p style="margin:0 0 16px;">${itemHtml}</p>
          <p style="margin:0 0 4px;">Postage: ${escapeHtml(postage)}</p>
          ${o.shippingBand ? `<p style="margin:0 0 4px;">Service: ${escapeHtml(o.shippingBand)}</p>` : ""}
          <p style="margin:0 0 16px;font-size:18px;font-weight:700;color:#7a4e12;">Total: ${escapeHtml(money(paidPence))}</p>
          ${deliveryHtml}
          <p style="margin:16px 0 8px;font-weight:700;">Seller</p>
          <p style="margin:0 0 12px;">Smoke Cali Ltd<br>Company number 16543027<br>${escapeHtml(SHOP_ADDRESS)}<br>Email: ${escapeHtml(SHOP_EMAIL)}<br>WhatsApp: ${escapeHtml(SHOP_WHATSAPP)}</p>
          <p style="margin:0 0 8px;font-weight:700;">Cancellation and returns</p>
          <p style="margin:0 0 8px;">You can cancel within 14 days of delivery. The 14 days start on the day after the goods are delivered. You then have 14 days to send them back, and we refund you within 14 days of receiving them (or of proof of postage, if earlier).</p>
          <p style="margin:0 0 8px;">If you cancel before we dispatch, we refund the full amount, including postage, and the parcel is not sent. Email or WhatsApp us as soon as you can.</p>
          <p style="margin:0 0 8px;">If you change your mind after delivery, you pay the return postage. If the goods are faulty, damaged or not what you ordered, we pay the return postage.</p>
          <p style="margin:0 0 8px;"><a href="${escapeHtml(base)}/returns/" style="color:#163832;">Returns</a> · <a href="${escapeHtml(base)}/terms/" style="color:#163832;">Terms</a></p>
          <p style="margin:16px 0 0;font-size:12px;color:#3d4a46;">This does not affect your statutory rights under the Consumer Contracts (Information, Cancellation and Additional Charges) Regulations 2013 or the Consumer Rights Act 2015.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return {
    subject: `Your Smoke Cali order ${reference}`,
    text,
    html,
  };
}

/**
 * Customer confirmation. Skipped (and logged) when there is no verified sender.
 * A failure here must not fail the paid order or the business alert.
 */
async function notifyCustomerEmail(env, { order, paidPence }) {
  const apiKey = String(env.RESEND_API_KEY || "").trim();
  const to = String((order && order.email) || "").trim();
  if (!apiKey) {
    console.log("customer confirmation skipped: RESEND_API_KEY not set");
    return { skipped: true, reason: "RESEND_API_KEY not set" };
  }
  const from = customerFromAddress(env);
  if (!from) {
    console.log(
      "customer confirmation skipped: set CUSTOMER_EMAIL_FROM or RESEND_FROM_EMAIL to a verified sender such as Smoke Cali <orders@smokecali.co.uk>. onboarding@resend.dev can only deliver to the Resend account owner."
    );
    return { skipped: true, reason: "CUSTOMER_EMAIL_FROM not set" };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    console.log("customer confirmation skipped: no customer email on the order");
    return { skipped: true, reason: "no customer email" };
  }

  const message = buildCustomerConfirmation(env, { order, paidPence });
  try {
    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: SHOP_EMAIL,
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      console.error("customer confirmation failed", resp.status, data);
      return { ok: false, status: resp.status, error: data };
    }
    return { ok: true, id: data.id };
  } catch (err) {
    console.error("customer confirmation failed", err);
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

// ---------------------------------------------------------------------------
// Create checkout (browser -> worker -> Viva)
// ---------------------------------------------------------------------------

async function createVivaCheckout(env, body) {
  if (!vivaCheckoutConfigured(env)) {
    return {
      status: 503,
      data: {
        status: "error",
        message: "Card checkout is not switched on yet. Please order on WhatsApp for now.",
      },
    };
  }

  let totals;
  try {
    totals = buildTotals(body.items, body.shippingMethod);
  } catch (err) {
    return { status: 400, data: { status: "error", message: err.message } };
  }

  const email = clean(body.customerEmail || body.email, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: 400, data: { status: "error", message: "Enter a valid email before checkout." } };
  }

  const address = normalizeAddress(body.shippingAddress);
  const addressError = validateAddress(address);
  if (addressError) {
    return { status: 400, data: { status: "error", message: addressError } };
  }

  const reference = newReference();
  const itemCount = totals.lines.reduce((n, l) => n + l.quantity, 0);

  let merchantTrns;
  try {
    merchantTrns = encodeOrderRecord({
      reference,
      totalPence: totals.totalPence,
      shippingPence: totals.shippingPence,
      shippingBand: totals.shippingBand,
      email,
      address,
      lines: totals.lines,
      notes: clean(body.notes, 400),
    });
  } catch (err) {
    return { status: 400, data: { status: "error", message: err.message } };
  }

  let orderCode;
  try {
    orderCode = await vivaCreateOrder(env, {
      amount: totals.totalPence, // Viva expects the amount in pence (minor units)
      customerTrns: `Smoke Cali order ${reference} (${itemCount} item${itemCount === 1 ? "" : "s"} + delivery)`,
      customer: {
        email,
        fullName: address.name,
        countryCode: "GB",
        requestLang: "en-GB",
      },
      paymentTimeout: 1800,
      preauth: false,
      allowRecurring: false,
      sourceCode: String(env.VIVA_SOURCE_CODE).trim(),
      merchantTrns,
      tags: ["smokecali-website", reference],
    });
  } catch (err) {
    return {
      status: 502,
      data: { status: "error", message: err.message || "Viva checkout failed. Please try again." },
    };
  }

  const url = `${vivaHosts(env).web}/web/checkout?ref=${encodeURIComponent(orderCode)}`;
  return {
    status: 200,
    data: {
      status: "success",
      url,
      orderCode,
      reference,
      total: totals.totalPence / 100,
      mode: vivaMode(env),
    },
  };
}

// ---------------------------------------------------------------------------
// Verify (success page) — asks Viva, never trusts the redirect alone
// ---------------------------------------------------------------------------

async function verifyPayment(env, url) {
  if (!vivaCheckoutConfigured(env)) {
    return { status: 503, data: { status: "error", message: "Payments are not configured." } };
  }
  const t = clean(url.searchParams.get("t"), 60);
  const s = clean(url.searchParams.get("s"), 30);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) {
    return { status: 400, data: { status: "error", message: "Missing transaction reference." } };
  }
  let tx;
  try {
    tx = await vivaRetrieveTransaction(env, t);
  } catch (err) {
    return { status: 502, data: { status: "error", message: err.message } };
  }
  if (!tx) return { status: 404, data: { status: "error", message: "Transaction not found." } };

  const orderCode = String(tx.orderCode || "");
  if (s && /^\d+$/.test(s) && s !== orderCode) {
    return { status: 400, data: { status: "error", message: "Order reference does not match." } };
  }
  const order = decodeOrderRecord(tx.merchantTrns);
  if (!order) {
    return { status: 404, data: { status: "error", message: "Not a website order." } };
  }

  const statusId = String(tx.statusId || "");
  let paymentStatus = "failed";
  if (statusId === "F") paymentStatus = "paid";
  else if (statusId === "A") paymentStatus = "pending";
  const paidPence = Math.round((Number(tx.amount) || 0) * 100);
  if (paymentStatus === "paid" && paidPence !== order.totalPence) paymentStatus = "check";

  return {
    status: 200,
    data: {
      status: "success",
      paymentStatus, // "paid" | "pending" | "failed" | "check"
      reference: order.reference,
      orderCode,
      total: paidPence / 100,
    },
  };
}

// ---------------------------------------------------------------------------
// Webhook: Transaction Payment Created (EventTypeId 1796)
// ---------------------------------------------------------------------------

const seenTransactions = new Map(); // best-effort duplicate guard inside one worker instance

async function handleVivaWebhook(request, env) {
  const rawBody = await request.text();
  let event;
  try {
    event = parseVivaJson(rawBody);
  } catch {
    return json({ status: "ignored", reason: "invalid_json" }, 200);
  }

  try {
    if (Number(event.EventTypeId) !== 1796) {
      return json({ status: "ignored", type: event.EventTypeId }, 200);
    }
    const data = event.EventData || {};
    const transactionId = clean(data.TransactionId, 60);
    if (!transactionId) return json({ status: "ignored", reason: "missing_transaction" }, 200);

    if (!vivaCheckoutConfigured(env)) {
      // 5xx makes Viva retry later, once the worker secrets have been set.
      return json({ status: "error", message: "Viva credentials are not set on the worker." }, 503);
    }
    // Payments from other Viva sources (e.g. a card machine in the shop) are not website orders.
    if (data.SourceCode && String(data.SourceCode) !== String(env.VIVA_SOURCE_CODE).trim()) {
      return json({ status: "ignored", reason: "other_source" }, 200);
    }
    if (seenTransactions.has(transactionId)) {
      return json({ status: "ok", duplicate: true }, 200);
    }

    // Never trust the webhook body on its own: ask Viva for the real transaction.
    const tx = await vivaRetrieveTransaction(env, transactionId); // throws -> 500 -> Viva retries
    if (!tx) return json({ status: "ignored", reason: "unknown_transaction" }, 200);
    if (String(tx.statusId) !== "F") return json({ status: "ignored", reason: "not_paid" }, 200);
    if (data.OrderCode && String(tx.orderCode) !== String(data.OrderCode)) {
      return json({ status: "ignored", reason: "order_mismatch" }, 200);
    }

    const order = decodeOrderRecord(tx.merchantTrns || data.MerchantTrns);
    if (!order) return json({ status: "ignored", reason: "not_a_website_order" }, 200);

    const paidPence = Math.round((Number(tx.amount) || 0) * 100);
    const mismatch = paidPence !== order.totalPence;
    if (mismatch) console.error("Viva amount mismatch", transactionId, paidPence, order.totalPence);

    seenTransactions.set(transactionId, Date.now());
    if (seenTransactions.size > 500) {
      const oldest = seenTransactions.keys().next().value;
      seenTransactions.delete(oldest);
    }

    const payload = buildOrderAlert({
      order,
      orderCode: String(tx.orderCode || data.OrderCode || ""),
      transactionId,
      paidPence,
      mismatch,
    });
    const [zapier, email, customer] = await Promise.all([
      notifyZapier(env, payload).catch((e) => ({ ok: false, error: String(e && e.message ? e.message : e) })),
      notifyOwnerEmail(env, payload).catch((e) => ({ ok: false, error: String(e && e.message ? e.message : e) })),
      notifyCustomerEmail(env, { order, paidPence }).catch((e) => ({
        ok: false,
        error: String(e && e.message ? e.message : e),
      })),
    ]);
    return json({ status: "ok", notified: { zapier, email, customer }, order_code: payload.order_code }, 200);
  } catch (err) {
    console.error("viva webhook handler error", err);
    // 500 so Viva retries (hourly, up to 24 times) — safe because we de-duplicate.
    return json({ status: "error", message: "Temporary problem, please retry." }, 500);
  }
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const ip =
      request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "unknown";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (path === "/health" && request.method === "GET") {
      return json(
        {
          status: "ok",
          provider: "viva",
          viva_mode: vivaMode(env),
          viva_configured: vivaCheckoutConfigured(env),
          webhook_key_available: vivaWebhookConfigured(env),
        },
        200,
        origin
      );
    }

    if (path === "/api/checkout/config" && request.method === "GET") {
      const configured = vivaCheckoutConfigured(env);
      return json(
        {
          status: "success",
          enabled: configured,
          provider: "viva",
          mode: vivaMode(env),
          currency: "GBP",
          deliveryService: DELIVERY_SERVICE,
          defaultPostage: DEFAULT_POSTAGE_PENCE / 100,
          postageRule: POSTAGE_RULE,
          deliveryNote: POSTAGE_RULE,
          freeShippingOver: null,
          message: configured
            ? `Viva checkout ready (${vivaMode(env)}). Postage is the highest item postage, charged once.`
            : "Set the VIVA_* secrets on the checkout worker.",
        },
        200,
        origin
      );
    }

    if (path === "/api/checkout/create" && request.method === "POST") {
      if (rateLimited(ip)) {
        return json({ status: "error", message: "Too many checkout attempts. Try again shortly." }, 429, origin);
      }
      let body = {};
      try {
        body = await request.json();
      } catch {
        return json({ status: "error", message: "Invalid JSON body." }, 400, origin);
      }
      const result = await createVivaCheckout(env, body);
      return json(result.data, result.status, origin);
    }

    if (path === "/api/checkout/verify" && request.method === "GET") {
      if (rateLimited(ip, "verify", 40)) {
        return json({ status: "error", message: "Too many requests. Try again shortly." }, 429, origin);
      }
      const result = await verifyPayment(env, url);
      return json(result.data, result.status, origin);
    }

    if (path === "/api/viva/webhook") {
      if (request.method === "GET" || request.method === "HEAD") {
        // Viva's "Verify" button in Settings > API Access > Webhooks does a GET and expects {"Key": "..."}.
        const key = await getWebhookKey(env).catch(() => "");
        if (!key) {
          return json(
            {
              status: "error",
              message: "Set VIVA_MERCHANT_ID and VIVA_API_KEY (or VIVA_WEBHOOK_KEY) on the worker.",
            },
            503,
            origin
          );
        }
        return json({ Key: key }, 200, origin);
      }
      if (request.method === "POST") return handleVivaWebhook(request, env);
      return json({ status: "error", message: "Use POST from Viva." }, 405, origin);
    }

    return json({ status: "error", message: "Not found" }, 404, origin);
  },
};
export { buildTotals, encodeOrderRecord, decodeOrderRecord, parseVivaJson }; // exported for local tests
