// Decode meal plate pictures in dist/plates after `vite build`.
//
// Why this exists: the plates in public/plates/*.webp are stored in the
// repo as base64 TEXT, not binary WebP. The GitHub connector used to
// push this repo (snapshot push / create_or_update_file) cannot store
// binary files: it wrote the base64 payload as the file contents, so
// production served ASCII base64 with an image/webp content type and
// every <img> failed to decode (MealPlate hides itself on error, so
// pictures silently vanished in coach and client views).
//
// Storing base64 text in the repo keeps pushes working through that
// connector; this script turns dist/plates/*.webp back into real
// binary WebP at build time, so what ships is a normal static image:
// zero Supabase storage/egress, lazy-loaded, cached by the PWA.
//
// Idempotent: a file that already starts with the RIFF magic bytes is
// a real WebP and is left untouched, so re-running (or a future repo
// that stores true binary) is safe. Dev (`vite`) serves the base64
// text as-is and pictures will not render locally; use
// `npm run build && npm run preview` to check plates.
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "dist", "plates");

if (!existsSync(dir)) {
  console.log("decode-plates: no dist/plates directory, nothing to do");
  process.exit(0);
}

let decoded = 0;
let alreadyBinary = 0;
for (const name of readdirSync(dir).filter((n) => n.endsWith(".webp")).sort()) {
  const path = join(dir, name);
  const raw = readFileSync(path);
  if (raw.subarray(0, 4).toString("ascii") === "RIFF") {
    alreadyBinary += 1;
    continue;
  }
  const text = raw.toString("utf8").replace(/\s+/g, "");
  const binary = Buffer.from(text, "base64");
  if (binary.subarray(0, 4).toString("ascii") !== "RIFF") {
    throw new Error(`decode-plates: ${name} is neither RIFF WebP nor base64 of one`);
  }
  writeFileSync(path, binary);
  decoded += 1;
  console.log(`decode-plates: ${name} ${raw.length}B base64 -> ${binary.length}B webp`);
}
console.log(`decode-plates: ${decoded} decoded, ${alreadyBinary} already binary`);
