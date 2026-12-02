/**
 * Composite main photos for the Hayati flavour collections.
 *
 * Reads the approved box photos (vapes/, pods/, ultra/; file name is the flavour slug)
 * and writes a square WebP of that set's boxes, fanned on pure white.
 * Colours and packaging are not recoloured. No shadow, no logo, no watermark.
 *
 *   PHOTO_DIR=/path/to/hayati node scripts/make-vape-set-images.mjs
 *
 * Then refresh thumbs with: node scripts/make-thumbs.mjs
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const photoDir = process.env.PHOTO_DIR;
if (!photoDir) {
  console.error("Set PHOTO_DIR to the folder that contains vapes/, pods/ and ultra/.");
  process.exit(1);
}

const CANVAS = 1200;
const PAD = 36;

/** Right edge of these two boxes is not a clean white gap, so the crop is fixed. */
const MANUAL_CROP = {
  "ultra/cola-ice.jpg": { left: 268, top: 128, width: 332, height: 772 },
  "ultra/mango-peach-pineapple.jpg": { left: 283, top: 128, width: 307, height: 757 },
};

const SETS = [
  {
    out: "public/shop/vapes/pro-max-6000/set-blue-razz.webp",
    files: ["vapes/mad-blue.jpg", "vapes/blue-sour-raspberry.jpg", "vapes/blueberry-raspberry.jpg", "vapes/blue-razz-gb.jpg"],
  },
  {
    out: "public/shop/vapes/pro-max-6000/set-berry.webp",
    files: ["vapes/strawberry-watermelon.jpg", "vapes/strawberry-raspberry-ice.jpg", "vapes/strawberry-raspberry-cherry.jpg", "vapes/blackberry-raspberry.jpg"],
  },
  {
    out: "public/shop/vapes/pro-max-6000/set-citrus.webp",
    files: ["vapes/lemon-and-lime.jpg", "vapes/banana-ice.jpg", "vapes/pink-lemonade.jpg", "vapes/juicy-peach.jpg"],
  },
  {
    out: "public/shop/vapes/pro-max-6000/set-summer-dream.webp",
    files: ["vapes/mr-blue.jpg", "vapes/blue-razz-pineapple.jpg", "vapes/berry-lemonade.jpg", "vapes/summer-dream.jpg"],
  },
  {
    out: "public/shop/vapes/pro-max-6000-pods/set-blue-razz.webp",
    files: ["pods/mad-blue.jpg", "pods/blue-sour-raspberry.jpg", "pods/blueberry-raspberry.jpg", "pods/blue-razz-gb.jpg"],
  },
  {
    out: "public/shop/vapes/pro-max-6000-pods/set-berry.webp",
    files: ["pods/strawberry-watermelon.jpg", "pods/strawberry-raspberry-ice.jpg", "pods/strawberry-raspberry-cherry.jpg", "pods/blackberry-raspberry.jpg"],
  },
  {
    out: "public/shop/vapes/pro-max-6000-pods/set-citrus.webp",
    files: ["pods/lemon-and-lime.jpg", "pods/banana-ice.jpg", "pods/pink-lemonade.jpg", "pods/juicy-peach.jpg"],
  },
  {
    out: "public/shop/vapes/pro-max-6000-pods/set-summer-dream.webp",
    files: ["pods/mr-blue.jpg", "pods/blue-razz-pineapple.jpg", "pods/berry-lemonade.jpg", "pods/summer-dream.jpg"],
  },
  {
    out: "public/shop/vapes/pro-ultra-25000/set-mr-blue.webp",
    files: ["ultra/mr-blue.jpg", "ultra/blueberry-raspberry-mr-blue.jpg", "ultra/blue-sour-raspberry.jpg", "ultra/blue-razz-gb.jpg"],
  },
  {
    out: "public/shop/vapes/pro-ultra-25000/set-berry-pink.webp",
    files: ["ultra/grape-gb-blue-razz-gb.jpg", "ultra/grape-gb-strawberry-gb.jpg", "ultra/cherry-berry.jpg", "ultra/blue-razz-cherry-blue-razz-gb.jpg"],
  },
  {
    out: "public/shop/vapes/pro-ultra-25000/set-berry-splash.webp",
    files: ["ultra/lemon-and-lime-summer-dream.jpg", "ultra/strawberry-watermelon.jpg", "ultra/blueberry-hbubba-watermelon-hbubba.jpg", "ultra/strawberry-ice-strawberry-raspberry-ice.jpg"],
  },
  {
    out: "public/shop/vapes/pro-ultra-25000/set-citrus.webp",
    files: ["ultra/fresh-mint.jpg", "ultra/lemon-and-lime.jpg", "ultra/fruit-twist.jpg", "ultra/mango-peach-pineapple.jpg", "ultra/cola-ice.jpg"],
  },
];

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
  const rowHas = (y) => {
    for (let x = 0; x < w; x++) if (!whiteAt(x, y)) return true;
    return false;
  };
  const colHas = (x) => {
    for (let y = 0; y < h; y++) if (!whiteAt(x, y)) return true;
    return false;
  };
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
      if (len > 10 && mid > 0.42 && mid < 0.72 && (!best || len > best.len)) {
        best = { start: runStart, len };
      }
      runStart = null;
    }
  }
  const boxRight = best ? left + best.start - 1 : right;
  const l = Math.max(0, left - 1);
  const t = Math.max(0, top - 1);
  const r = Math.min(w - 1, boxRight + 1);
  const b = Math.min(h - 1, bot + 1);
  return { left: l, top: t, width: r - l + 1, height: b - t + 1 };
}

function angles(count) {
  if (count === 5) return [-8, -4, 0, 4, 8];
  return [-6, -2, 2, 6];
}

async function loadBox(rel) {
  const file = path.join(photoDir, rel);
  const extract = await boxCrop(file);
  return sharp(file).extract(extract).ensureAlpha().png().toBuffer();
}

async function fan(files) {
  const n = files.length;
  const raw = [];
  for (const rel of files) raw.push(await loadBox(rel));
  const targetH = 1400;
  const prepared = [];
  const degs = angles(n);
  for (let i = 0; i < n; i++) {
    const buf = await sharp(raw[i])
      .resize({ height: targetH, fit: "inside" })
      .rotate(degs[i], { background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .png()
      .toBuffer();
    const meta = await sharp(buf).metadata();
    prepared.push({ buf, w: meta.width, h: meta.height });
  }
  const vStep = Math.round(targetH * 0.045);
  const placed = [];
  let x = 0;
  for (let i = 0; i < n; i++) {
    placed.push({ input: prepared[i].buf, left: x, top: i * vStep, w: prepared[i].w, h: prepared[i].h });
    x += Math.round(prepared[i].w * 0.5);
  }
  const width = Math.max(...placed.map((p) => p.left + p.w));
  const height = Math.max(...placed.map((p) => p.top + p.h));
  const sheet = await sharp({
    create: { width, height, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
  })
    .composite(placed.map((p) => ({ input: p.input, left: p.left, top: p.top })))
    .flatten({ background: "#ffffff" })
    .png()
    .toBuffer();
  const fitted = await sharp(sheet)
    .resize(CANVAS - PAD * 2, CANVAS - PAD * 2, { fit: "inside", background: "#ffffff" })
    .toBuffer();
  const meta = await sharp(fitted).metadata();
  const left = Math.round((CANVAS - meta.width) / 2);
  const top = Math.round((CANVAS - meta.height) / 2);
  return sharp({
    create: { width: CANVAS, height: CANVAS, channels: 3, background: "#ffffff" },
  })
    .composite([{ input: fitted, left, top }])
    .webp({ quality: 82, effort: 6, smartSubsample: true });
}

for (const set of SETS) {
  const dest = path.join(root, set.out);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const image = await fan(set.files);
  await image.toFile(dest);
  const thumb = path.join(root, "public/shop/thumbs/vapes", path.relative("public/shop/vapes", set.out));
  fs.mkdirSync(path.dirname(thumb), { recursive: true });
  await sharp(dest).resize({ width: 480, withoutEnlargement: true }).webp({ quality: 72, effort: 6 }).toFile(thumb);
  const meta = await sharp(dest).metadata();
  const bytes = fs.statSync(dest).size;
  console.log(`${set.out} ${meta.width}x${meta.height} ${(bytes / 1024).toFixed(0)}KB`);
}
