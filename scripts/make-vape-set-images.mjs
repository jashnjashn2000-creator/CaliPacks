/**
 * Main photos for the Hayati flavour sets.
 *
 * Four (or five) flavour boxes, upright, in one straight row on pure white.
 * Same height, tops and bottoms aligned, an even gap, no tilt or overlap.
 *
 *   PHOTO_DIR=/path/to/hayati node scripts/make-vape-set-images.mjs
 *
 * Folders: vapes/, pods/, ultra/. File name is the flavour slug.
 *
 * 10ml nic salt bottles are already one bottle on white. Pass the folder of
 * those JPGs to write the flavour WebPs and the four set rows:
 *
 *   LIQUIDS_DIR=/path/to/bottles node scripts/make-vape-set-images.mjs
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const photoDir = process.env.PHOTO_DIR;
const liquidsDir = process.env.LIQUIDS_DIR;
if (!photoDir && !liquidsDir) {
  console.error("Set PHOTO_DIR (vapes/, pods/, ultra/) or LIQUIDS_DIR (10ml nic salt JPGs).");
  process.exit(1);
}

const CANVAS_W = 1600;
const CANVAS_H = 1200;
const MARGIN_X = 36;
const GAP = 36;

const SETS = [
  { out: "public/shop/vapes/pro-max-6000/set-corner-shop.webp", files: ["vapes/blackberry-raspberry.jpg", "vapes/banana-ice.jpg", "vapes/mad-blue.jpg", "vapes/strawberry-watermelon.jpg"] },
  { out: "public/shop/vapes/pro-max-6000/set-market.webp", files: ["vapes/strawberry-raspberry-cherry.jpg", "vapes/lemon-and-lime.jpg", "vapes/blue-sour-raspberry.jpg", "vapes/juicy-peach.jpg"] },
  { out: "public/shop/vapes/pro-max-6000/set-sorbet.webp", files: ["vapes/strawberry-raspberry-ice.jpg", "vapes/pink-lemonade.jpg", "vapes/mr-blue.jpg", "vapes/summer-dream.jpg"] },
  { out: "public/shop/vapes/pro-max-6000/set-electric.webp", files: ["vapes/berry-lemonade.jpg", "vapes/blue-razz-pineapple.jpg", "vapes/blueberry-raspberry.jpg", "vapes/blue-razz-gb.jpg"] },
  { out: "public/shop/vapes/pro-max-6000-pods/set-corner-shop.webp", files: ["pods/blackberry-raspberry.jpg", "pods/banana-ice.jpg", "pods/mad-blue.jpg", "pods/strawberry-watermelon.jpg"] },
  { out: "public/shop/vapes/pro-max-6000-pods/set-market.webp", files: ["pods/strawberry-raspberry-cherry.jpg", "pods/lemon-and-lime.jpg", "pods/blue-sour-raspberry.jpg", "pods/juicy-peach.jpg"] },
  { out: "public/shop/vapes/pro-max-6000-pods/set-sorbet.webp", files: ["pods/strawberry-raspberry-ice.jpg", "pods/pink-lemonade.jpg", "pods/mr-blue.jpg", "pods/summer-dream.jpg"] },
  { out: "public/shop/vapes/pro-max-6000-pods/set-electric.webp", files: ["pods/berry-lemonade.jpg", "pods/blue-razz-pineapple.jpg", "pods/blueberry-raspberry.jpg", "pods/blue-razz-gb.jpg"] },
  { out: "public/shop/vapes/pro-ultra-25000/set-pick-and-mix.webp", files: ["ultra/cherry-berry.jpg", "ultra/lemon-and-lime.jpg", "ultra/mr-blue.jpg", "ultra/grape-gb-strawberry-gb.jpg"] },
  { out: "public/shop/vapes/pro-ultra-25000/set-high-street.webp", files: ["ultra/strawberry-ice-strawberry-raspberry-ice.jpg", "ultra/fresh-mint.jpg", "ultra/blue-sour-raspberry.jpg", "ultra/mango-peach-pineapple.jpg"] },
  { out: "public/shop/vapes/pro-ultra-25000/set-fairground.webp", files: ["ultra/blueberry-hbubba-watermelon-hbubba.jpg", "ultra/cola-ice.jpg", "ultra/blueberry-raspberry-mr-blue.jpg", "ultra/strawberry-watermelon.jpg"] },
  { out: "public/shop/vapes/pro-ultra-25000/set-twist.webp", files: ["ultra/fruit-twist.jpg", "ultra/grape-gb-blue-razz-gb.jpg", "ultra/blue-razz-cherry-blue-razz-gb.jpg", "ultra/lemon-and-lime-summer-dream.jpg", "ultra/blue-razz-gb.jpg"] },
];

/** 10ml nic salt. Left to right matches the listing. Bottles are trimmed to the bottle, then lined up. */
const SALT_DIR = "public/shop/vapes/pro-max-10ml-nic-salt";
const SALT_SETS = [
  { out: `${SALT_DIR}/set-orchard.webp`, files: ["blue-razz-cherry.jpg", "banana-ice.jpg", "mr-blue.jpg", "summer-dream.jpg"] },
  { out: `${SALT_DIR}/set-picnic.webp`, files: ["pink-lemonade.jpg", "lemon-and-lime.jpg", "mad-blue.jpg", "cola-ice.jpg"] },
  { out: `${SALT_DIR}/set-tropic.webp`, files: ["juicy-peach.jpg", "blueberry-raspberry.jpg", "mango-peach-pineapple.jpg", "strawberry-raspberry-ice.jpg"] },
  { out: `${SALT_DIR}/set-carnival.webp`, files: ["fresh-mint.jpg", "blue-razz-gb.jpg", "berry-lemonade.jpg", "blue-sour-raspberry.jpg"] },
];

const MANUAL_CROP = {
  "ultra/cola-ice.jpg": { left: 268, top: 128, width: 332, height: 772 },
  "ultra/mango-peach-pineapple.jpg": { left: 283, top: 128, width: 307, height: 757 },
};

function isWhite(r, g, b) {
  return r > 246 && g > 246 && b > 246;
}

async function boxCrop(file) {
  const rel = file.split("/").slice(-2).join("/");
  if (MANUAL_CROP[rel]) return MANUAL_CROP[rel];
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const ch = info.channels;
  const whiteAt = (x, y) => isWhite(data[(y * w + x) * ch], data[(y * w + x) * ch + 1], data[(y * w + x) * ch + 2]);
  let top = 0;
  let bot = h - 1;
  let left = 0;
  let right = w - 1;
  const rowHas = (y) => { for (let x = 0; x < w; x++) if (!whiteAt(x, y)) return true; return false; };
  const colHas = (x) => { for (let y = 0; y < h; y++) if (!whiteAt(x, y)) return true; return false; };
  while (top < bot && !rowHas(top)) top++;
  while (bot > top && !rowHas(bot)) bot--;
  while (left < right && !colHas(left)) left++;
  while (right > left && !colHas(right)) right--;
  const span = bot - top + 1;
  const counts = [];
  for (let x = left; x <= right; x++) {
    let n = 0;
    for (let y = top; y <= bot; y++) if (!whiteAt(x, y)) n++;
    counts.push(n);
  }
  const thresh = span * 0.035;
  let best = null;
  let runStart = null;
  for (let i = 0; i < counts.length; i++) {
    const low = counts[i] < thresh;
    if (low && runStart == null) runStart = i;
    if ((!low || i === counts.length - 1) && runStart != null) {
      const end = low && i === counts.length - 1 ? i : i - 1;
      const len = end - runStart + 1;
      const mid = (runStart + end) / 2 / counts.length;
      if (len > 10 && mid > 0.42 && mid < 0.72 && (!best || len > best.len)) best = { start: runStart };
      runStart = null;
    }
  }
  const boxRight = best ? left + best.start - 1 : right;
  return { left, top, width: boxRight - left + 1, height: bot - top + 1 };
}

/** Tight bounds of a single bottle on white, with a little padding so the cap is not clipped. */
async function bottleCrop(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const ch = info.channels;
  const whiteAt = (x, y) => isWhite(data[(y * w + x) * ch], data[(y * w + x) * ch + 1], data[(y * w + x) * ch + 2]);
  let top = 0;
  let bot = h - 1;
  let left = 0;
  let right = w - 1;
  const rowHas = (y) => { for (let x = 0; x < w; x++) if (!whiteAt(x, y)) return true; return false; };
  const colHas = (x) => { for (let y = 0; y < h; y++) if (!whiteAt(x, y)) return true; return false; };
  while (top < bot && !rowHas(top)) top++;
  while (bot > top && !rowHas(bot)) bot--;
  while (left < right && !colHas(left)) left++;
  while (right > left && !colHas(right)) right--;
  const pad = 18;
  left = Math.max(0, left - pad);
  top = Math.max(0, top - pad);
  right = Math.min(w - 1, right + pad);
  bot = Math.min(h - 1, bot + pad);
  return { left, top, width: right - left + 1, height: bot - top + 1 };
}

async function loadBox(rel, height, opts = {}) {
  const file = opts.base ? path.join(opts.base, rel) : path.join(photoDir, rel);
  const extract = opts.trimOnly ? await bottleCrop(file) : await boxCrop(file);
  const buf = await sharp(file).extract(extract).resize({ height }).png().toBuffer();
  const meta = await sharp(buf).metadata();
  return { buf, w: meta.width, h: meta.height };
}

async function row(files, opts) {
  const probe = [];
  for (const rel of files) probe.push(await loadBox(rel, 1000, opts));
  const rowW = probe.reduce((n, p) => n + p.w, 0) + GAP * (probe.length - 1);
  const height = Math.max(200, Math.round(1000 * (CANVAS_W - MARGIN_X * 2) / rowW));
  const fitted = [];
  for (const rel of files) fitted.push(await loadBox(rel, height, opts));
  const width = fitted.reduce((n, p) => n + p.w, 0) + GAP * (fitted.length - 1);
  const maxH = Math.max(...fitted.map((p) => p.h));
  let x = Math.round((CANVAS_W - width) / 2);
  const y = Math.round((CANVAS_H - maxH) / 2);
  const layers = fitted.map((p) => {
    const layer = { input: p.buf, left: x, top: y };
    x += p.w + GAP;
    return layer;
  });
  return sharp({ create: { width: CANVAS_W, height: CANVAS_H, channels: 3, background: "#ffffff" } })
    .composite(layers)
    .webp({ quality: 84, effort: 6 });
}

async function writeSet(set, opts) {
  const dest = path.join(root, set.out);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  await (await row(set.files, opts)).toFile(dest);
  const thumb = path.join(root, "public/shop/thumbs/vapes", path.relative("public/shop/vapes", set.out));
  fs.mkdirSync(path.dirname(thumb), { recursive: true });
  await sharp(dest).resize({ width: 480, withoutEnlargement: true }).webp({ quality: 72, effort: 6 }).toFile(thumb);
  const meta = await sharp(dest).metadata();
  console.log(`${set.out} ${meta.width}x${meta.height} ${(fs.statSync(dest).size / 1024).toFixed(0)}KB`);
}

if (photoDir) {
  for (const set of SETS) await writeSet(set);
}

if (liquidsDir) {
  const flavourDir = path.join(root, SALT_DIR);
  fs.mkdirSync(flavourDir, { recursive: true });
  const seen = new Set();
  for (const set of SALT_SETS) {
    for (const file of set.files) {
      if (seen.has(file)) continue;
      seen.add(file);
      const dest = path.join(flavourDir, file.replace(/\.jpe?g$/i, ".webp"));
      await sharp(path.join(liquidsDir, file))
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 82, effort: 6 })
        .toFile(dest);
      const thumb = path.join(root, "public/shop/thumbs/vapes/pro-max-10ml-nic-salt", path.basename(dest));
      fs.mkdirSync(path.dirname(thumb), { recursive: true });
      await sharp(dest).resize({ width: 480, withoutEnlargement: true }).webp({ quality: 72, effort: 6 }).toFile(thumb);
      console.log(`${path.relative(root, dest)} ${(fs.statSync(dest).size / 1024).toFixed(0)}KB`);
    }
    await writeSet(set, { base: liquidsDir, trimOnly: true });
  }
}
