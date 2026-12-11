import { existsSync } from "node:fs";
import path from "node:path";

/** Map /uploads/x.ext -> /uploads/portraits/x.webp (480px thumb made by scripts/make-portraits.mjs); fall back to the original. */
export function portrait(src: string): string {
  if (!src.startsWith("/uploads/") || src.startsWith("/uploads/portraits/")) return src;
  const thumb = `/uploads/portraits/${path.basename(src).replace(/\.[^.]+$/, "")}.webp`;
  return existsSync(path.join(process.cwd(), "public", thumb)) ? thumb : src;
}
