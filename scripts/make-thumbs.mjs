import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

// Small copies of product photos for the rotating hero tiles and the conveyor strip
// (shown at ~150–220px wide, so 480px covers 2x screens).
const root = path.resolve(import.meta.dirname, "..");
const sources = [
  { dir: "public/products", match: /^pack-\d+\.webp$/i },
  { dir: "public/shop", match: /\.webp$/i },
];

for (const { dir, match } of sources) {
  const srcDir = path.join(root, dir);
  const thumbDir = path.join(srcDir, "thumbs");
  fs.mkdirSync(thumbDir, { recursive: true });

  let before = 0;
  let after = 0;
  const files = fs.readdirSync(srcDir).filter((file) => match.test(file));
  for (const file of files) {
    const input = path.join(srcDir, file);
    const output = path.join(thumbDir, file);
    await sharp(input)
      .resize({ width: 480, withoutEnlargement: true })
      .webp({ quality: 72, effort: 6 })
      .toFile(output);
    before += fs.statSync(input).size;
    after += fs.statSync(output).size;
  }
  console.log(
    `${dir}: ${files.length} thumbs, ${(before / 1024).toFixed(0)}KB -> ${(after / 1024).toFixed(0)}KB`
  );
}

// Hayati flavour photos live in public/shop/vapes/<line>/. Thumbs mirror that path.
function walkWebp(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "thumbs") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkWebp(full, acc);
    else if (entry.isFile() && /\.webp$/i.test(entry.name)) acc.push(full);
  }
  return acc;
}

const vapeDir = path.join(root, "public/shop/vapes");
const vapeFiles = walkWebp(vapeDir);
let vapeBefore = 0;
let vapeAfter = 0;
for (const input of vapeFiles) {
  const rel = path.relative(vapeDir, input);
  const output = path.join(root, "public/shop/thumbs/vapes", rel);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  await sharp(input)
    .resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: 72, effort: 6 })
    .toFile(output);
  vapeBefore += fs.statSync(input).size;
  vapeAfter += fs.statSync(output).size;
}
console.log(
  `public/shop/vapes: ${vapeFiles.length} thumbs, ${(vapeBefore / 1024).toFixed(0)}KB -> ${(vapeAfter / 1024).toFixed(0)}KB`
);
