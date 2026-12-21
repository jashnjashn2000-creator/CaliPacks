/**
 * Offline self-test for the checkout worker. Fakes Viva's servers, so it needs no credentials
 * and never contacts Viva or takes a payment.   Run:  node test-local.mjs
 */
import assert from "node:assert/strict";
import worker, { buildTotals } from "./src/index.js";
import { iceCupPostagePence, nextDayPostagePence, quotePostagePence } from "./src/shipping-rates.js";
import { priceLinesPence } from "./src/order-deals.js";
import { PRODUCT_CATALOG } from "./src/product-catalog.js";

const env = {
  VIVA_ENV: "demo",
  VIVA_CLIENT_ID: "test-client.apps.vivapayments.com",
  VIVA_CLIENT_SECRET: "test-secret",
  VIVA_SOURCE_CODE: "1234",
  VIVA_MERCHANT_ID: "00000000-0000-0000-0000-000000000000",
  VIVA_API_KEY: "test-api-key",
};

const calls = [];
const txStore = new Map();
let failCustomerEmail = false;
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  calls.push({ url, init });
  const reply = (obj, status = 200) => new Response(typeof obj === "string" ? obj : JSON.stringify(obj), { status });
  if (url === "https://api.resend.com/emails") {
    const body = JSON.parse(init.body);
    if (failCustomerEmail && String((body.to || [])[0] || "").includes("buyer@")) {
      return reply({ message: "domain not verified" }, 403);
    }
    return reply({ id: "email_test" });
  }
  if (url === "https://demo-accounts.vivapayments.com/connect/token") {
    assert.match(init.headers.Authorization, /^Basic /);
    assert.equal(init.body, "grant_type=client_credentials");
    return reply({ access_token: "tok", expires_in: 3600, token_type: "Bearer" });
  }
  if (url === "https://demo-api.vivapayments.com/checkout/v2/orders") {
    assert.equal(init.headers.Authorization, "Bearer tok");
    const body = JSON.parse(init.body);
    // 16-digit code above Number.MAX_SAFE_INTEGER on purpose
    txStore.set("order", body);
    return reply('{"orderCode":9071992547409931}');
  }
  if (url.startsWith("https://demo-api.vivapayments.com/checkout/v2/transactions/")) {
    const id = url.split("/").pop();
    const t = txStore.get(id);
    return t ? reply(t) : reply({}, 404);
  }
  if (url === "https://demo.vivapayments.com/api/messages/config/token") {
    assert.match(init.headers.Authorization, /^Basic /);
    return reply({ Key: "ABC123KEY" });
  }
  throw new Error("unexpected fetch " + url);
};

const call = (path, opts = {}) =>
  worker.fetch(new Request("http://x" + path, opts), { ...env, ...(opts.env || {}) });
const post = (path, body, e) =>
  call(path, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" }, env: e });

const address = { name: "Test Buyer", phone: "07123456789", line1: "1 Test St", city: "Manchester", postcode: "M8 8EU" };

// 1. price tampering: the browser's prices are ignored
let totals = buildTotals([{ productId: "pack-002", quantity: 50, unitPrice: 0.0001, title: "hacked" }]);
assert.equal(totals.subtotalPence, 1000); // 50 x 20p
assert.equal(totals.shippingPence, 299); // 50 packs: £2.99, not the tampered browser price
assert.equal(totals.totalPence, 1299);
assert.throws(() => buildTotals([{ productId: "pack-002", quantity: 10 }]), /minimum order/);
assert.throws(() => buildTotals([{ productId: "nope", quantity: 1 }]), /no longer available/);
assert.throws(() => buildTotals([]), /empty/);

// 2. create order
let r = await post("/api/checkout/create", {
  customerEmail: "buyer@example.com",
  shippingAddress: address,
  notes: "ring bell",
  items: [{ productId: "pack-002", quantity: 50, unitPrice: 0.0001 }],
});
let data = await r.json();
assert.equal(r.status, 200, JSON.stringify(data));
assert.equal(data.orderCode, "9071992547409931");
assert.equal(data.url, "https://demo.vivapayments.com/web/checkout?ref=9071992547409931");
const sent = txStore.get("order");
assert.equal(sent.amount, 1299);
assert.equal(sent.sourceCode, "1234");
assert.ok(sent.merchantTrns.startsWith("SCV1:"));

// 3. live switch
r = await post("/api/checkout/create", {}, { VIVA_ENV: "live" });
assert.equal(r.status, 400); // fails validation, but proves routing; live URL checked below
assert.equal((await (await call("/health", { env: { VIVA_ENV: "live" } })).json()).viva_mode, "live");
assert.equal((await (await call("/health")).json()).viva_mode, "demo");

// 4. config missing -> clear error
r = await post("/api/checkout/create", { items: [] }, { VIVA_CLIENT_ID: "", VIVA_CLIENT_SECRET: "" });
assert.equal(r.status, 503);

// 5. webhook verification key (GET)
r = await call("/api/viva/webhook");
assert.deepEqual(await r.json(), { Key: "ABC123KEY" });

// 6. verify + webhook for a paid transaction
const TX = "11111111-2222-3333-4444-555555555555";
txStore.set(TX, { amount: 12.99, orderCode: "9071992547409931", statusId: "F", merchantTrns: sent.merchantTrns });
r = await call(`/api/checkout/verify?t=${TX}&s=9071992547409931`);
data = await r.json();
assert.equal(data.paymentStatus, "paid");
assert.equal(data.total, 12.99);
r = await call(`/api/checkout/verify?t=${TX}&s=1111`);
assert.equal(r.status, 400);

const hook = (extra = {}) => ({
  EventTypeId: 1796,
  EventData: { TransactionId: TX, OrderCode: "@@OC@@", SourceCode: "1234", StatusId: "F", ...extra },
});
// Viva sends the order code as a bare 16-digit number; build the raw JSON text the same way.
const rawHook = (o) => JSON.stringify(o).replace('"@@OC@@"', "9071992547409931");
r = await call("/api/viva/webhook", { method: "POST", body: rawHook(hook()) });
data = await r.json();
assert.equal(r.status, 200, JSON.stringify(data));
assert.equal(data.status, "ok");
r = await call("/api/viva/webhook", { method: "POST", body: rawHook(hook()) });
assert.equal((await r.json()).duplicate, true);

// 7. webhook for other source / unpaid / wrong amount
r = await call("/api/viva/webhook", { method: "POST", body: rawHook(hook({ SourceCode: "9999" })) });
assert.equal((await r.json()).reason, "other_source");
const TX2 = "aaaaaaaa-2222-3333-4444-555555555555";
txStore.set(TX2, { amount: 12.99, orderCode: "9071992547409931", statusId: "E", merchantTrns: sent.merchantTrns });
r = await call("/api/viva/webhook", { method: "POST", body: rawHook(hook({ TransactionId: TX2 })) });
assert.equal((await r.json()).reason, "not_paid");
const TX3 = "bbbbbbbb-2222-3333-4444-555555555555";
txStore.set(TX3, { amount: 0.5, orderCode: "9071992547409931", statusId: "F", merchantTrns: sent.merchantTrns });
r = await call(`/api/checkout/verify?t=${TX3}`);
assert.equal((await r.json()).paymentStatus, "check");

// 8. nothing sensitive in responses
for (const c of calls) assert.ok(!String(c.url).includes("test-secret"));

// 9. Postage: highest single item, charged once. Quantity does not multiply it.
assert.equal(quotePostagePence([]), 0);
assert.equal(quotePostagePence([{ postagePence: 0, quantity: 3 }]), 0);
assert.equal(quotePostagePence([{ postagePence: 299, quantity: 4 }, { postagePence: 399, quantity: 2 }]), 399);
assert.equal(quotePostagePence([{ postagePence: 299, quantity: 1 }, { postagePence: 299, quantity: 1 }]), 299);
assert.equal(quotePostagePence([{ postagePence: undefined, quantity: 1 }]), 399);

const expectSku = (id, pricePence, postagePence, nameIncludes) => {
  const row = PRODUCT_CATALOG[id];
  assert.ok(row, id);
  assert.equal(row.pricePence, pricePence, id);
  assert.equal(row.postagePence, postagePence, id);
  if (nameIncludes) assert.match(row.name, nameIncludes);
};

expectSku("shop-vacuum-sealer", 1999, 399, /Vacuum Sealer Machine/);
expectSku("shop-vacuum-rolls", 599, 399, /15 cm wide/);
expectSku("shop-vacuum-rolls-m", 699, 399, /20 cm wide/);
expectSku("shop-vacuum-rolls-l", 799, 399, /28 cm wide/);
expectSku("shop-vacuum-rolls-all", 2199, 0, /15 cm, 20 cm and 28 cm/);
expectSku("shop-travel-kit", 1599, 399, /Cartoon Smoking Travel Kit/);
expectSku("shop-mz100", 899, 0, /On Balance MZ-100/);
expectSku("shop-triton-t3", 1699, 0, /My Weigh Triton T3/);
expectSku("shop-colour-hookah", 5499, 399, /Pink AK-47 Hookah/);
expectSku("shop-mini-bubblers", 899, 399, /^Mini Glass Bubblers$/);
expectSku("shop-spiral-bubblers", 899, 399, /Spiral Perc Glass Bubbler/);
expectSku("shop-swan-pipe", 899, 399, /Swan Shape Glass Pipe/);
expectSku("pack-001", 22, 399);
assert.equal(PRODUCT_CATALOG["pack-001"].bulkPricePence, 20);
assert.equal(PRODUCT_CATALOG["pack-001"].bulkMinQty, 50);
assert.equal(PRODUCT_CATALOG["pack-001"].minOrder, 25);
assert.equal(PRODUCT_CATALOG["pack-111"].pricePence, 22);
assert.equal(PRODUCT_CATALOG["pack-111"].minOrder, 25);
expectSku("shop-gold-grinder", 799, 0);
assert.equal(PRODUCT_CATALOG["shop-graphic-lighters"], undefined);
expectSku("shop-lgt-4smoke", 1299, 0, /Disposable Lighters/);
expectSku("shop-lgt-skulls", 1599, 0, /Skull Designs/);
expectSku("shop-bong-m-01", 1499, 350, /Frog/);
expectSku("shop-bong-m-12", 1699, 350, /One-Eye/);
expectSku("shop-bong-m-13", 1699, 350, /Yellow Teeth/);
expectSku("shop-bong-m-14", 1699, 350, /Peach/);
expectSku("shop-bong-m-18", 1499, 350, /Yellow Gold-Ring/);
expectSku("shop-bong-s-22", 899, 399, /Swan Rig/);
assert.equal(PRODUCT_CATALOG["shop-gummy-beaker"], undefined);
expectSku("shop-bong-m-7461", 1499, 350, /Runtz Green Apple/);
expectSku("shop-bong-m-7462", 1499, 350, /Nerds Big Chewy/);
expectSku("shop-bong-m-7463", 1499, 350, /Rainbow/);
expectSku("shop-bong-m-7467", 1499, 350, /Blue/);
expectSku("shop-bong-l-7474", 2499, 399, /Skittles/);
expectSku("shop-bong-l-7502", 2499, 399, /Octopus/);
expectSku("shop-bnd-vac-rolls", 3699, 0, /3 Black Rolls/);
expectSku("shop-bnd-gr-gold-mz", 1699, 0, /Gold Honeycomb/);
expectSku("shop-bnd-gr-teal-mz", 1699, 0, /Teal 4-Piece/);
expectSku("shop-bnd-gr-charm-t3", 1699, 0, /Crystal Charm/);
assert.equal(PRODUCT_CATALOG["shop-bnd-gr-gold-mz"].name.includes("Grinder + Digital Scale Bundle"), true);
assert.equal(PRODUCT_CATALOG["pack-001"].caliPack, true);
assert.equal(PRODUCT_CATALOG["pack-001"].inStock, false); // Rainbow Candy is out of stock
assert.throws(() => buildTotals([{ productId: "pack-001", quantity: 25 }]), /out of stock/);
assert.equal(PRODUCT_CATALOG["shop-mz100"].caliPack, undefined);

// Browser postage is ignored. Bundle alone is free. Highest postage wins across lines.
const bundleOnly = buildTotals([{ productId: "shop-vacuum-rolls-all", quantity: 2, postagePence: 9999 }]);
assert.equal(bundleOnly.subtotalPence, 4398);
assert.equal(bundleOnly.shippingPence, 0);
assert.equal(bundleOnly.totalPence, 4398);

const mixed = buildTotals([
  { productId: "shop-vacuum-rolls-all", quantity: 1 },
  { productId: "shop-spiral-bubblers", quantity: 3 },
  { productId: "shop-mz100", quantity: 1 },
]);
assert.equal(mixed.subtotalPence, 2199 + 899 * 3 + 899);
assert.equal(mixed.shippingPence, 399); // small bongs are £3.99 postage
assert.equal(mixed.totalPence, mixed.subtotalPence + 399);

const scales = buildTotals([
  { productId: "shop-mz100", quantity: 1 },
  { productId: "shop-triton-t3", quantity: 2 },
]);
assert.equal(scales.shippingPence, 0);
assert.equal(scales.totalPence, 899 + 1699 * 2);

const glass = buildTotals([
  { productId: "shop-swan-pipe", quantity: 1 },
  { productId: "shop-spiral-bubblers", quantity: 1 },
  { productId: "shop-vacuum-sealer", quantity: 1 },
]);
assert.equal(glass.subtotalPence, 899 + 899 + 1999);
assert.equal(glass.shippingPence, 399); // highest, not added together
assert.equal(glass.totalPence, glass.subtotalPence + 399);

const rolls = buildTotals([
  { productId: "shop-vacuum-rolls", quantity: 1 },
  { productId: "shop-vacuum-rolls-m", quantity: 1 },
  { productId: "shop-vacuum-rolls-l", quantity: 1 },
]);
assert.equal(rolls.subtotalPence, 599 + 699 + 799);
assert.equal(rolls.shippingPence, 399);

// 10. Cali Packs: £0.22 from 25, £0.20 once that line is 50+.
// Postage is £2.99 up to 200 packs in the order, £3.99 for 201–400, £5.50 for 401–600, £6.59 over 600.
assert.throws(() => buildTotals([{ productId: "pack-002", quantity: 24 }]), /minimum order/);
const pack25 = buildTotals([{ productId: "pack-002", quantity: 25, unitPrice: 0.01 }]);
assert.equal(pack25.lines[0].unitPence, 22);
assert.equal(pack25.subtotalPence, 550);
assert.equal(pack25.shippingPence, 299);
assert.equal(pack25.totalPence, 849);
const pack49 = buildTotals([{ productId: "pack-002", quantity: 49, unitPrice: 0.2 }]);
assert.equal(pack49.lines[0].unitPence, 22);
assert.equal(pack49.subtotalPence, 1078);
assert.equal(pack49.shippingPence, 299);
assert.equal(pack49.totalPence, 1377);
const pack50 = buildTotals([{ productId: "pack-002", quantity: 50, unitPrice: 0.22 }]);
assert.equal(pack50.lines[0].unitPence, 20);
assert.equal(pack50.subtotalPence, 1000);
assert.equal(pack50.shippingPence, 299);
assert.equal(pack50.totalPence, 1299);
const pack100 = buildTotals([{ productId: "pack-002", quantity: 100 }]);
assert.equal(pack100.lines[0].unitPence, 20);
assert.equal(pack100.subtotalPence, 2000);
assert.equal(pack100.shippingPence, 299);
assert.equal(pack100.totalPence, 2299);
const pack200 = buildTotals([{ productId: "pack-002", quantity: 200 }]);
assert.equal(pack200.shippingPence, 299);
const pack201 = buildTotals([{ productId: "pack-002", quantity: 201 }]);
assert.equal(pack201.lines[0].unitPence, 18);
assert.equal(pack201.subtotalPence, 201 * 18);
assert.equal(pack201.shippingPence, 399);
for (const [qty, expected] of [[400, 399], [401, 550], [600, 550], [601, 659], [650, 659]]) {
  assert.equal(buildTotals([{ productId: "pack-002", quantity: qty }]).shippingPence, expected, `${qty} packs`);
}
const packsAcrossDesigns = buildTotals([
  { productId: "pack-003", quantity: 100 },
  { productId: "pack-002", quantity: 101 },
]);
assert.equal(packsAcrossDesigns.shippingPence, 399);
const packsWithFree = buildTotals([
  { productId: "pack-002", quantity: 250 },
  { productId: "shop-mz100", quantity: 1 },
]);
assert.equal(packsWithFree.shippingPence, 399);
const packsWithMedium = buildTotals([
  { productId: "pack-002", quantity: 50 },
  { productId: "shop-bong-m-01", quantity: 1 },
]);
assert.equal(packsWithMedium.shippingPence, 350); // £3.50 beats the £2.99 pack band, charged once
const packsWithSmall = buildTotals([
  { productId: "pack-002", quantity: 250 },
  { productId: "shop-swan-pipe", quantity: 1 },
]);
assert.equal(packsWithSmall.shippingPence, 399); // £3.99 swan pipe equals the £3.99 pack band, charged once
// 25 + 25 of the same design merges to 50 and takes the £0.20 price.
const merged = buildTotals([
  { productId: "pack-003", quantity: 25 },
  { productId: "pack-003", quantity: 25 },
]);
assert.equal(merged.lines.length, 1);
assert.equal(merged.lines[0].unitPence, 20);
assert.equal(merged.subtotalPence, 1000);
// Two different designs stay at £0.22 even though the basket has 50 packs.
const split = buildTotals([
  { productId: "pack-003", quantity: 25 },
  { productId: "pack-002", quantity: 25 },
]);
assert.equal(split.subtotalPence, 1100);
assert.equal(split.shippingPence, 299);
assert.equal(split.totalPence, 1399);

const oneCanPack = buildTotals([{ productId: "shop-can-alien-space", quantity: 1 }]);
assert.equal(oneCanPack.subtotalPence, 750);
assert.equal(oneCanPack.shippingPence, 299);
assert.equal(oneCanPack.totalPence, 1049);
const fiveCanPacks = buildTotals([{ productId: "shop-can-lemonhead", quantity: 5 }]);
assert.equal(fiveCanPacks.subtotalPence, 3750);
assert.equal(fiveCanPacks.shippingPence, 399);
assert.equal(fiveCanPacks.totalPence, 4149);
const mixedCansAndFree = buildTotals([
  { productId: "shop-can-gush", quantity: 1 },
  { productId: "shop-mz100", quantity: 1 },
]);
assert.equal(mixedCansAndFree.shippingPence, 299);
assert.equal(PRODUCT_CATALOG["shop-stash-cans"], undefined);
assert.throws(() => buildTotals([{ productId: "shop-stash-cans", quantity: 1 }]), /no longer available/);
assert.equal(PRODUCT_CATALOG["shop-can-alien-space"].stashCan, true);
assert.equal(PRODUCT_CATALOG["shop-lgt-skulls"].hidden, true);
assert.equal(PRODUCT_CATALOG["shop-lgt-4smoke"].hidden, true);
assert.equal(PRODUCT_CATALOG["shop-clipper-lighters"].hidden, true);
assert.throws(() => buildTotals([{ productId: "shop-lgt-skulls", quantity: 1 }]), /no longer available/);
assert.throws(() => buildTotals([{ productId: "shop-clipper-lighters", quantity: 1 }]), /no longer available/);

const oneCupPack = buildTotals([{ productId: "shop-cup-whoppers", quantity: 1 }]);
assert.equal(oneCupPack.subtotalPence, 850);
assert.equal(oneCupPack.shippingPence, 299);
const cups40 = buildTotals([
  { productId: "shop-cup-whoppers", quantity: 2 },
  { productId: "shop-cup-trop-cherry", quantity: 2 },
]);
assert.equal(cups40.shippingPence, 299);
const cups50 = buildTotals([
  { productId: "shop-cup-whoppers", quantity: 3 },
  { productId: "shop-cup-trop-cherry", quantity: 2 },
]);
assert.equal(cups50.shippingPence, 350);
assert.equal(PRODUCT_CATALOG["shop-cup-whoppers"].iceCup, true);
assert.equal(PRODUCT_CATALOG["shop-cup-whoppers"].pricePence, 850);
assert.equal(PRODUCT_CATALOG["shop-cup-whoppers"].minOrder, 1);
assert.equal(iceCupPostagePence(40), 299);
assert.equal(iceCupPostagePence(41), 350);
assert.equal(PRODUCT_CATALOG["shop-zip-25x25-clear"].pricePence, 819);
assert.equal(PRODUCT_CATALOG["shop-zip-25x25-clear"].postagePence, 0);
assert.equal(PRODUCT_CATALOG["shop-zip-25x25-clear"].zipperBox, true);
assert.equal(PRODUCT_CATALOG["shop-zip-25x25-orange"].postagePence, 0);
assert.equal(PRODUCT_CATALOG["shop-zip-30x30-green"].pricePence, 919);
assert.equal(PRODUCT_CATALOG["shop-zip-60x60-clear"].pricePence, 1019);
assert.equal(PRODUCT_CATALOG["shop-zip-60x90-clear"].pricePence, 1049);
assert.equal(PRODUCT_CATALOG["shop-zip-60x90-clear"].postagePence, 0);
assert.equal(PRODUCT_CATALOG["shop-zip-70x70-clear"].pricePence, 1049);
assert.equal(PRODUCT_CATALOG["shop-zip-70x105-clear"].pricePence, 1249);
assert.equal(PRODUCT_CATALOG["shop-zip-75x75-clear"].pricePence, 1149);
assert.equal(PRODUCT_CATALOG["shop-zip-80x80-clear"].pricePence, 1049);
assert.equal(PRODUCT_CATALOG["shop-zip-90x90-clear"].pricePence, 1149);
assert.equal(PRODUCT_CATALOG["shop-zip-100x100-clear"].pricePence, 1249);
assert.equal(PRODUCT_CATALOG["shop-zip-100x150-clear"].pricePence, 1349);
assert.equal(PRODUCT_CATALOG["shop-zip-125x125-clear"].pricePence, 1349);
assert.match(PRODUCT_CATALOG["shop-zip-25x25-clear"].name, /Box of 500/);
assert.doesNotMatch(PRODUCT_CATALOG["shop-zip-80x80-clear"].name, /1000/);
assert.equal(PRODUCT_CATALOG["shop-puff-3x3"].pricePence, 1249);
assert.equal(PRODUCT_CATALOG["shop-puff-3x3"].postagePence, 0);
assert.equal(PRODUCT_CATALOG["shop-puff-3x3"].zipperBox, undefined);
assert.equal(PRODUCT_CATALOG["shop-puff-3x4"].pricePence, 1449);
assert.equal(PRODUCT_CATALOG["shop-puff-4x6"].pricePence, 1749);
assert.equal(PRODUCT_CATALOG["shop-puff-65x75"].pricePence, 2149);
assert.equal(PRODUCT_CATALOG["shop-puff-85x10"].pricePence, 2049);
assert.equal(PRODUCT_CATALOG["shop-puff-12x16"].pricePence, 2349);
const zipBox = buildTotals([{ productId: "shop-zip-25x25-purple", quantity: 1 }]);
assert.equal(zipBox.subtotalPence, 819);
assert.equal(zipBox.shippingPence, 0);
const puffBox = buildTotals([{ productId: "shop-puff-85x10", quantity: 1 }]);
assert.equal(puffBox.subtotalPence, 2049);
assert.equal(puffBox.shippingPence, 0);
const twoZipBoxes = buildTotals([
  { productId: "shop-zip-25x25-clear", quantity: 1 },
  { productId: "shop-zip-30x30-green", quantity: 1 },
]);
assert.equal(twoZipBoxes.subtotalPence, 819 + 919);
assert.equal(twoZipBoxes.shippingPence, 0);
const threeZipBoxes = buildTotals([
  { productId: "shop-zip-25x25-clear", quantity: 1 },
  { productId: "shop-zip-30x30-green", quantity: 1 },
  { productId: "shop-zip-60x60-clear", quantity: 1 },
]);
assert.equal(threeZipBoxes.lines.find((line) => line.productId === "shop-zip-25x25-clear").unitPence, 778);
assert.equal(threeZipBoxes.lines.find((line) => line.productId === "shop-zip-30x30-green").unitPence, 873);
assert.equal(threeZipBoxes.lines.find((line) => line.productId === "shop-zip-60x60-clear").unitPence, 968);
assert.equal(threeZipBoxes.subtotalPence, 778 + 873 + 968);
assert.equal(threeZipBoxes.shippingPence, 0);
const zipAndPuff = buildTotals([
  { productId: "shop-zip-25x25-clear", quantity: 2 },
  { productId: "shop-puff-3x3", quantity: 1 },
]);
assert.equal(zipAndPuff.lines.find((line) => line.productId === "shop-zip-25x25-clear").unitPence, 819);
assert.equal(zipAndPuff.lines.find((line) => line.productId === "shop-puff-3x3").unitPence, 1249);

assert.equal(nextDayPostagePence(25), 499);
assert.equal(nextDayPostagePence(200), 499);
assert.equal(nextDayPostagePence(201), 599);
assert.equal(nextDayPostagePence(600), 599);
assert.equal(nextDayPostagePence(601), 750);
const nextDayOrder = buildTotals([{ productId: "pack-002", quantity: 25 }], "nextday");
assert.equal(nextDayOrder.shippingPence, 499);
assert.equal(nextDayOrder.shippingBand, "Next working day (usually)");
assert.equal(nextDayOrder.totalPence, 25 * 22 + 499);
const nextDayOver = buildTotals([{ productId: "pack-002", quantity: 201 }], "nextday");
assert.equal(nextDayOver.shippingPence, 599);
assert.throws(
  () => buildTotals(
    [
      { productId: "pack-002", quantity: 25 },
      { productId: "shop-mz100", quantity: 1 },
    ],
    "nextday"
  ),
  /bag/
);
const standardStill = buildTotals([{ productId: "pack-002", quantity: 25 }]);
assert.equal(standardStill.shippingPence, 299);

assert.equal(quotePostagePence([{ caliPack: true, quantity: 200, postagePence: 399 }]), 299);
assert.equal(quotePostagePence([{ caliPack: true, quantity: 201, postagePence: 9999 }]), 399);
assert.equal(quotePostagePence([{ caliPack: true, quantity: 400, postagePence: 9999 }]), 399);
assert.equal(quotePostagePence([{ caliPack: true, quantity: 401, postagePence: 9999 }]), 550);
assert.equal(quotePostagePence([{ caliPack: true, quantity: 600, postagePence: 9999 }]), 550);
assert.equal(quotePostagePence([{ caliPack: true, quantity: 601, postagePence: 9999 }]), 659);
assert.equal(
  quotePostagePence([
    { caliPack: true, quantity: 25, postagePence: 399 },
    { postagePence: 0, quantity: 2 },
  ]),
  299
);

assert.equal(quotePostagePence([{ stashCan: true, quantity: 1, postagePence: 399 }]), 299);
assert.equal(quotePostagePence([{ stashCan: true, quantity: 4, postagePence: 399 }]), 299);
assert.equal(quotePostagePence([{ stashCan: true, quantity: 5, postagePence: 0 }]), 399);
assert.equal(
  quotePostagePence([
    { stashCan: true, quantity: 1, postagePence: 399 },
    { postagePence: 0, quantity: 1 },
  ]),
  299
);
assert.equal(
  quotePostagePence([
    { stashCan: true, quantity: 1, postagePence: 399 },
    { postagePence: 399, quantity: 1 },
  ]),
  399
);
assert.equal(
  quotePostagePence([
    { stashCan: true, quantity: 5, postagePence: 399 },
    { caliPack: true, quantity: 25, postagePence: 399 },
  ]),
  399
);

// 11. Customer confirmation email. The business alert still sends. A missing
// verified sender skips the customer copy and does not fail the paid order.
const resendCalls = () => calls.filter((c) => c.url === "https://api.resend.com/emails");
const resendBody = (call) => JSON.parse(call.init.body);
const paidTx = (id) => {
  txStore.set(id, {
    amount: 12.99,
    orderCode: "9071992547409931",
    statusId: "F",
    merchantTrns: sent.merchantTrns,
  });
};
const TXC = "cccccccc-2222-3333-4444-555555555555";
paidTx(TXC);
r = await call("/api/viva/webhook", {
  method: "POST",
  body: rawHook(hook({ TransactionId: TXC })),
  env: { RESEND_API_KEY: "re_test" },
});
data = await r.json();
assert.equal(r.status, 200, JSON.stringify(data));
assert.equal(data.status, "ok");
assert.equal(data.notified.customer.skipped, true);
assert.equal(data.notified.email.ok, true);
const ownerOnly = resendCalls().map(resendBody);
assert.equal(ownerOnly.length, 1);
assert.equal(ownerOnly[0].to[0], "hello@calipacks.co.uk");
assert.doesNotMatch(ownerOnly[0].subject, /Your Smoke Cali order/);

const TXD = "dddddddd-2222-3333-4444-555555555555";
paidTx(TXD);
r = await call("/api/viva/webhook", {
  method: "POST",
  body: rawHook(hook({ TransactionId: TXD })),
  env: {
    RESEND_API_KEY: "re_test",
    CUSTOMER_EMAIL_FROM: "Smoke Cali <onboarding@resend.dev>",
  },
});
data = await r.json();
assert.equal(r.status, 200);
assert.equal(data.notified.customer.skipped, true);

const TXE = "eeeeeeee-2222-3333-4444-555555555555";
paidTx(TXE);
const beforeVerified = resendCalls().length;
r = await call("/api/viva/webhook", {
  method: "POST",
  body: rawHook(hook({ TransactionId: TXE })),
  env: {
    RESEND_API_KEY: "re_test",
    CUSTOMER_EMAIL_FROM: "Smoke Cali <orders@smokecali.co.uk>",
    SITE_URL: "https://smokecali.co.uk",
  },
});
data = await r.json();
assert.equal(r.status, 200, JSON.stringify(data));
assert.equal(data.notified.customer.ok, true);
assert.equal(data.notified.email.ok, true);
const both = resendCalls().slice(beforeVerified).map(resendBody);
const customerMail = both.find((body) => body.to[0] === "buyer@example.com");
const ownerMail = both.find((body) => body.to[0] === "hello@calipacks.co.uk");
assert.ok(customerMail, JSON.stringify(both.map((b) => b.to)));
assert.ok(ownerMail);
assert.equal(customerMail.from, "Smoke Cali <orders@smokecali.co.uk>");
assert.equal(customerMail.reply_to, "smokecaliltd@gmail.com");
assert.match(customerMail.subject, /^Your Smoke Cali order SC-/);
assert.match(customerMail.text, /Smoke Cali Ltd/);
assert.match(customerMail.text, /16543027/);
assert.match(customerMail.text, /5 Sagar Street/);
assert.match(customerMail.text, /smokecaliltd@gmail.com/);
assert.match(customerMail.text, /07473 108067/);
assert.match(customerMail.text, /50× Black Cherry Runts/);
assert.match(customerMail.text, /Postage: £2\.99/);
assert.match(customerMail.text, /Total: £12\.99/);
assert.match(customerMail.text, /Evri tracked delivery/);
assert.match(customerMail.text, /https:\/\/smokecali\.co\.uk\/returns\//);
assert.match(customerMail.text, /https:\/\/smokecali\.co\.uk\/terms\//);
assert.match(customerMail.text, /you pay the return postage/i);
assert.match(customerMail.html, /Smoke Cali/);
assert.match(customerMail.html, /50× Black Cherry Runts/);
assert.match(customerMail.html, /Postage: £2\.99/);
assert.match(customerMail.html, /Total: £12\.99/);
assert.match(customerMail.html, /https:\/\/smokecali\.co\.uk\/returns\//);
assert.equal(ownerMail.subject.startsWith("New Smoke Cali order"), true);
assert.match(ownerMail.text, /50× Black Cherry Runts/);
assert.match(ownerMail.html, /<img src="https:\/\/smokecali\.co\.uk\/products\/thumbs\/pack-002\.webp" alt="Black Cherry Runts" width="72"/);
assert.match(ownerMail.html, /50×<\/strong> Black Cherry Runts/);
assert.doesNotMatch(customerMail.html, /<img/);

const TXG = "99999999-2222-3333-4444-555555555555";
paidTx(TXG);
const beforeSharedFrom = resendCalls().length;
r = await call("/api/viva/webhook", {
  method: "POST",
  body: rawHook(hook({ TransactionId: TXG })),
  env: {
    RESEND_API_KEY: "re_test",
    RESEND_FROM_EMAIL: "Smoke Cali <orders@smokecali.co.uk>",
  },
});
data = await r.json();
assert.equal(r.status, 200, JSON.stringify(data));
assert.equal(data.notified.customer.ok, true);
const sharedFrom = resendCalls().slice(beforeSharedFrom).map(resendBody);
const sharedCustomer = sharedFrom.find((body) => body.to[0] === "buyer@example.com");
assert.equal(sharedCustomer.from, "Smoke Cali <orders@smokecali.co.uk>");

failCustomerEmail = true;
const TXF = "ffffffff-2222-3333-4444-555555555555";
paidTx(TXF);
r = await call("/api/viva/webhook", {
  method: "POST",
  body: rawHook(hook({ TransactionId: TXF })),
  env: {
    RESEND_API_KEY: "re_test",
    CUSTOMER_EMAIL_FROM: "Smoke Cali <orders@smokecali.co.uk>",
  },
});
data = await r.json();
assert.equal(r.status, 200, JSON.stringify(data));
assert.equal(data.status, "ok");
assert.equal(data.notified.customer.ok, false);
assert.equal(data.notified.email.ok, true);

r = await post("/api/checkout/create", {
  customerEmail: "buyer@example.com",
  shippingAddress: address,
  shippingMethod: "nextday",
  items: [{ productId: "pack-002", quantity: 25 }],
});
data = await r.json();
assert.equal(r.status, 200, JSON.stringify(data));
assert.equal(txStore.get("order").amount, 25 * 22 + 499);

r = await post("/api/checkout/create", {
  customerEmail: "buyer@example.com",
  shippingAddress: address,
  shippingMethod: "nextday",
  items: [
    { productId: "pack-002", quantity: 25 },
    { productId: "shop-cup-whoppers", quantity: 20 },
  ],
});
assert.equal(r.status, 400);
assert.match((await r.json()).message, /bag/);

r = await post("/api/checkout/create", {
  customerEmail: "buyer@example.com",
  shippingAddress: address,
  items: [{ productId: "shop-lgt-4smoke", quantity: 1 }],
});
assert.equal(r.status, 400);

function catalogLines(items) {
  return items.map(({ productId, quantity }) => {
    const row = PRODUCT_CATALOG[productId];
    assert.ok(row, productId);
    return {
      id: productId,
      quantity,
      pricePence: row.pricePence,
      bulkPricePence: row.bulkPricePence,
      bulkMinQty: row.bulkMinQty,
      caliPack: row.caliPack === true,
      zipperBox: row.zipperBox === true,
    };
  });
}

function assertSameSubtotal(items, shippingMethod) {
  const totals = buildTotals(items, shippingMethod);
  const priced = priceLinesPence(catalogLines(items));
  assert.equal(priced.subtotalPence, totals.subtotalPence);
  return { totals, priced };
}

const bags128 = assertSameSubtotal([{ productId: "pack-002", quantity: 128 }]);
assert.equal(bags128.totals.lines[0].unitPence, 18);
assert.equal(bags128.totals.subtotalPence, 128 * 18);
assert.equal(bags128.totals.shippingPence, 299);
assert.equal(bags128.priced.bagSavingPence, 128 * 2);

const bags127 = assertSameSubtotal([{ productId: "pack-002", quantity: 127 }]);
assert.equal(bags127.totals.lines[0].unitPence, 20);
assert.equal(bags127.totals.subtotalPence, 127 * 20);
assert.equal(bags127.priced.bagSavingPence, 0);

const bags120 = assertSameSubtotal([{ productId: "pack-002", quantity: 120 }]);
assert.equal(bags120.totals.lines[0].unitPence, 20);
assert.equal(bags120.totals.subtotalPence, 120 * 20);
assert.equal(bags120.priced.bagSavingPence, 0);

const mixed128 = assertSameSubtotal([
  { productId: "pack-003", quantity: 25 },
  { productId: "pack-002", quantity: 103 },
]);
assert.equal(mixed128.totals.subtotalPence, 128 * 18);
assert.equal(mixed128.totals.lines.every((line) => line.unitPence === 18), true);
assert.equal(mixed128.priced.bagSavingPence, (22 - 18) * 25 + (20 - 18) * 103);

const mixed127 = assertSameSubtotal([
  { productId: "pack-003", quantity: 25 },
  { productId: "pack-002", quantity: 102 },
]);
assert.equal(mixed127.totals.lines[0].unitPence, 22);
assert.equal(mixed127.totals.lines[1].unitPence, 20);
assert.equal(mixed127.priced.bagSavingPence, 0);

const bags601 = assertSameSubtotal([{ productId: "pack-002", quantity: 601 }], "nextday");
assert.equal(bags601.totals.lines[0].unitPence, 18);
assert.equal(bags601.totals.subtotalPence, 601 * 18);
assert.equal(bags601.totals.shippingPence, 750);
assert.equal(bags601.totals.totalPence, 601 * 18 + 750);

const bags600 = buildTotals([{ productId: "pack-002", quantity: 600 }], "nextday");
assert.equal(bags600.lines[0].unitPence, 18);
assert.equal(bags600.shippingPence, 599);

const cheapBags = priceLinesPence([{ id: "cheap", quantity: 130, pricePence: 15, caliPack: true }]);
assert.equal(cheapBags.lines[0].unitPence, 15);
assert.equal(cheapBags.subtotalPence, 130 * 15);
assert.equal(cheapBags.bagSavingPence, 0);

const mixedZip = assertSameSubtotal([
  { productId: "shop-zip-25x25-clear", quantity: 1 },
  { productId: "shop-zip-30x30-green", quantity: 1 },
  { productId: "shop-zip-60x60-clear", quantity: 1 },
]);
assert.equal(mixedZip.totals.subtotalPence, 2619);
assert.equal(mixedZip.totals.shippingPence, 0);
assert.equal(mixedZip.priced.zipperSavingPence, 819 + 919 + 1019 - 2619);

expectSku("vape-max6000-sorbet-mr-blue-each", 799, 310, /Mr Blue — Each/);
expectSku("vape-max6000-sorbet-mr-blue-box", 3199, 399, /Mr Blue — Box/);
expectSku("vape-maxpods-corner-banana-ice-each", 599, 310, /Banana Ice — Each/);
expectSku("vape-maxpods-corner-banana-ice-box", 2599, 399, /Banana Ice — Box/);
expectSku("vape-ultra25000-pick-mr-blue-each", 1199, 310, /Mr Blue — Each/);
expectSku("vape-ultra25000-pick-mr-blue-box", 5199, 399, /Mr Blue — Box/);
expectSku("vape-ultra25000-street-fresh-mint-box", 5199, 399, /Fresh Mint — Box/);
assert.equal(PRODUCT_CATALOG["vape-ultra25000-street-fresh-mint-each"], undefined);
expectSku("vape-salt10-orchard-mr-blue-box", 1899, 399, /Mr Blue — Box of 10/);
expectSku("vape-salt10-carnival-blue-razz-gb-box", 1899, 399, /Blue Razz Gummy Bear — Box of 10/);
expectSku("vape-salt10-picnic-cola-ice-box", 1899, 399, /Cola Ice — Box of 10/);
expectSku("vape-salt10-tropic-strawberry-raspberry-ice-box", 1899, 399, /Strawberry Raspberry Ice — Box of 10/);
assert.match(PRODUCT_CATALOG["vape-salt10-orchard-mr-blue-box"].name, /10mg/);
assert.match(PRODUCT_CATALOG["vape-salt10-orchard-mr-blue-box"].name, /Box of 10/);
assert.equal(PRODUCT_CATALOG["vape-salt10-orchard-mr-blue-each"], undefined);
assert.equal(PRODUCT_CATALOG["vape-salt10-carnival-blue-razz-gb-each"], undefined);
assert.equal(PRODUCT_CATALOG["vape-ultra25000-fair-blueberry-raspberry-mr-blue-each"].name.includes("Blueberry Raspberry / Mr Blue"), true);
assert.equal(PRODUCT_CATALOG["vape-ultra25000-fair-blueberry-hbubba-watermelon-hbubba-each"].name.includes("Blueberry H'Bubba / Watermelon H'Bubba"), true);
assert.equal(PRODUCT_CATALOG["vape-ultra25000-fair-cola-ice-each"].pricePence, 1199);
assert.equal(PRODUCT_CATALOG["vape-ultra25000-fair-cola-ice-box"].pricePence, 5199);

const tamperedVape = buildTotals([{ productId: "vape-max6000-sorbet-mr-blue-each", quantity: 1, unitPrice: 0.01 }]);
assert.equal(tamperedVape.lines[0].unitPence, 799);
assert.equal(tamperedVape.shippingPence, 310);
assert.equal(tamperedVape.totalPence, 799 + 310);

const threeSingles = buildTotals([{ productId: "vape-max6000-sorbet-mr-blue-each", quantity: 3 }]);
assert.equal(threeSingles.subtotalPence, 799 * 3);
assert.equal(threeSingles.shippingPence, 310);

const singlePlusBox = buildTotals([
  { productId: "vape-max6000-sorbet-mr-blue-each", quantity: 2 },
  { productId: "vape-maxpods-corner-banana-ice-box", quantity: 1 },
]);
assert.equal(singlePlusBox.shippingPence, 399);

const threePodBoxes = buildTotals([{ productId: "vape-maxpods-corner-banana-ice-box", quantity: 3 }]);
assert.equal(threePodBoxes.subtotalPence, 2599 * 3);
assert.equal(threePodBoxes.shippingPence, 399);

const tamperedSalt = buildTotals([{ productId: "vape-salt10-orchard-mr-blue-box", quantity: 1, unitPrice: 0.01 }]);
assert.equal(tamperedSalt.lines[0].unitPence, 1899);
assert.equal(tamperedSalt.shippingPence, 399);
assert.equal(tamperedSalt.totalPence, 1899 + 399);

const twoSaltBoxes = buildTotals([{ productId: "vape-salt10-picnic-cola-ice-box", quantity: 2 }]);
assert.equal(twoSaltBoxes.subtotalPence, 1899 * 2);
assert.equal(twoSaltBoxes.shippingPence, 399);

const saltPlusSingle = buildTotals([
  { productId: "vape-salt10-tropic-strawberry-raspberry-ice-box", quantity: 1 },
  { productId: "vape-max6000-sorbet-mr-blue-each", quantity: 1 },
]);
assert.equal(saltPlusSingle.subtotalPence, 1899 + 799);
assert.equal(saltPlusSingle.shippingPence, 399);

assert.throws(
  () => buildTotals([{ productId: "vape-salt10-orchard-mr-blue-each", quantity: 1 }]),
  /no longer available/
);

const vapeWithFreeItem = buildTotals([
  { productId: "vape-ultra25000-street-fresh-mint-box", quantity: 1 },
  { productId: "shop-gold-grinder", quantity: 1 },
]);
assert.equal(vapeWithFreeItem.lines[0].unitPence, 5199);
assert.equal(vapeWithFreeItem.shippingPence, 399);

assert.throws(
  () => buildTotals([{ productId: "vape-ultra25000-fresh-mint-each", quantity: 1 }]),
  /no longer available/
);
assert.throws(
  () => buildTotals([{ productId: "vape-ultra25000-street-fresh-mint-each", quantity: 1 }]),
  /no longer available/
);
assert.throws(
  () => buildTotals([{ productId: "vape-max6000-summer-mr-blue-each", quantity: 1 }]),
  /no longer available/
);
assert.throws(
  () => buildTotals([{ productId: "vape-max6000-mr-blue-each", quantity: 1 }]),
  /no longer available/
);
assert.throws(
  () => buildTotals([{ productId: "vape-ultra25000-mr-blue-each", quantity: 1 }]),
  /no longer available/
);
assert.throws(
  () => buildTotals([{ productId: "vape-max6000-sorbet-mr-blue-each", quantity: 1 }], "nextday"),
  /bag/
);

console.log("All worker checks passed.");
