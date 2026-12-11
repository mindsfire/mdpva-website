// Generates 480px-long-edge WebP thumbnails for portrait photos into
// public/uploads/portraits/. Originals are never touched. Runs on predev/prebuild.
import { readdir, readFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const uploads = path.join(root, "public/uploads");
const outDir = path.join(uploads, "portraits");
const MAX = 480;
const RASTER = /\.(jpe?g|png|webp|avif|tiff?)$/i;

const sources = new Set();
// 1. every `photo:` in the board collection
const boardDir = path.join(root, "src/content/board");
for (const f of await readdir(boardDir)) {
  if (!f.endsWith(".md")) continue;
  const m = (await readFile(path.join(boardDir, f), "utf8")).match(/^photo:\s*["']?([^"'\n]+?)["']?\s*$/m);
  if (m?.[1].startsWith("/uploads/")) sources.add(path.join(root, "public", m[1]));
}
// 2. founder photos
for (const f of await readdir(uploads)) if (/^founder-.*\.(jpe?g|png|webp)$/i.test(f)) sources.add(path.join(uploads, f));

await mkdir(outDir, { recursive: true });
let made = 0, skipped = 0;
for (const src of sources) {
  if (!RASTER.test(src)) continue; // svg etc. are served as-is
  const out = path.join(outDir, path.basename(src).replace(/\.[^.]+$/, ".webp"));
  try {
    const [s, o] = await Promise.all([stat(src), stat(out)]);
    if (o.mtimeMs >= s.mtimeMs) { skipped++; continue; }
  } catch (e) {
    if (e.code === "ENOENT" && !(await stat(src).catch(() => null))) continue; // missing source
  }
  await sharp(src)
    .rotate()
    .resize({ width: MAX, height: MAX, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(out);
  made++;
}
console.log(`portraits: ${made} generated, ${skipped} up to date`);
