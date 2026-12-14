// Runtime plate loader (Dec 2026). Production kept serving
// /plates/*.webp as base64 ASCII text even after the build-time decode
// fix, so the browser received text where it expected a WebP and every
// plate <img> errored out. This loader works either way: fetch the
// file, and if the bytes are a real RIFF/WebP use them as-is; if they
// are base64 text (how the GitHub connector stored them), decode to
// bytes first. Either path ends in a blob: object URL the <img> can
// render. Plates stay static app assets: zero Supabase storage/egress.

export function isRiffWebp(bytes) {
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && // RIFF
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50 // WEBP
  );
}

export function base64ToBytes(text) {
  const clean = String(text).replace(/\s+/g, "");
  if (!clean || clean.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) {
    throw new Error("Plate file is not valid base64");
  }
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// ArrayBuffer from fetch -> WebP bytes, whichever form the server sent.
export function plateBytesFromArrayBuffer(buffer) {
  const bytes = new Uint8Array(buffer);
  if (isRiffWebp(bytes)) return bytes;
  const decoded = base64ToBytes(new TextDecoder().decode(bytes));
  if (!isRiffWebp(decoded)) throw new Error("Plate file did not decode to a WebP image");
  return decoded;
}

// One fetch+decode per plate per session; the same object URL is reused
// by the big meal card and every small swap thumb. 16 plates, so the
// object URLs are kept for the session rather than revoked.
const cache = new Map();

export function loadPlateObjectUrl(src, fetchImpl = fetch) {
  let pending = cache.get(src);
  if (!pending) {
    pending = (async () => {
      const res = await fetchImpl(src);
      if (!res.ok) throw new Error(`Plate fetch failed: ${res.status}`);
      const bytes = plateBytesFromArrayBuffer(await res.arrayBuffer());
      return URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
    })();
    cache.set(src, pending);
    // A failed load must not poison the cache for the whole session.
    pending.catch(() => {
      if (cache.get(src) === pending) cache.delete(src);
    });
  }
  return pending;
}

export function clearPlateImageCache() {
  cache.clear();
}
