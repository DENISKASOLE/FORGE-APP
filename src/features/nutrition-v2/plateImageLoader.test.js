import { describe, it, expect, beforeEach, vi } from "vitest";
import { Buffer } from "node:buffer";
import {
  isRiffWebp,
  base64ToBytes,
  plateBytesFromArrayBuffer,
  loadPlateObjectUrl,
  clearPlateImageCache,
} from "./plateImageLoader.js";

// Minimal RIFF/WebP header + payload; enough for the format sniffing.
const webpBytes = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, // RIFF + size
  0x57, 0x45, 0x42, 0x50, // WEBP
  0x01, 0x02, 0x03, 0x04,
]);
const webpBase64 = Buffer.from(webpBytes).toString("base64");

describe("plate image loader", () => {
  beforeEach(() => clearPlateImageCache());

  it("detects RIFF/WebP bytes and rejects other data", () => {
    expect(isRiffWebp(webpBytes)).toBe(true);
    expect(isRiffWebp(new TextEncoder().encode(webpBase64))).toBe(false);
    expect(isRiffWebp(new Uint8Array([0x52, 0x49]))).toBe(false);
  });

  it("decodes base64 text to the original bytes, whitespace tolerant", () => {
    const wrapped = webpBase64.replace(/(.{8})/g, "$1\n");
    expect(base64ToBytes(wrapped)).toEqual(webpBytes);
    expect(() => base64ToBytes("not base64!!")).toThrow();
    expect(() => base64ToBytes("")).toThrow();
  });

  it("passes binary WebP through and decodes base64-text plates", () => {
    expect(plateBytesFromArrayBuffer(webpBytes.buffer)).toEqual(webpBytes);
    const asText = new TextEncoder().encode(webpBase64);
    expect(plateBytesFromArrayBuffer(asText.buffer)).toEqual(webpBytes);
  });

  it("rejects payloads that are neither WebP nor base64 WebP", () => {
    const html = new TextEncoder().encode("<html>not found</html>");
    expect(() => plateBytesFromArrayBuffer(html.buffer)).toThrow();
    const notWebp = new TextEncoder().encode(Buffer.from("hello world hello").toString("base64"));
    expect(() => plateBytesFromArrayBuffer(notWebp.buffer)).toThrow();
  });

  it("fetches once per plate and caches the object URL", async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      arrayBuffer: async () => new TextEncoder().encode(webpBase64).buffer,
    }));
    const a = await loadPlateObjectUrl("/plates/x.webp?v=2", fetchImpl);
    const b = await loadPlateObjectUrl("/plates/x.webp?v=2", fetchImpl);
    expect(a).toBe(b);
    expect(a.startsWith("blob:")).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("does not cache failures, so a later mount can retry", async () => {
    const failing = vi.fn(async () => ({ ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) }));
    await expect(loadPlateObjectUrl("/plates/y.webp?v=2", failing)).rejects.toThrow();
    const working = vi.fn(async () => ({
      ok: true,
      status: 200,
      arrayBuffer: async () => webpBytes.buffer,
    }));
    await expect(loadPlateObjectUrl("/plates/y.webp?v=2", working)).resolves.toMatch(/^blob:/);
    expect(working).toHaveBeenCalledTimes(1);
  });
});
