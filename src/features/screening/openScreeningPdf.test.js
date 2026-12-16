import { describe, it, expect, vi } from "vitest";
import { openScreeningPdf, openBlankPdfTab } from "./openScreeningPdf.js";

const oldRecord = {
  pdf_path: "c/s/parq.pdf",
  answers: { q1: "no" },
  signed_name: "ken",
  screening_version: "2026-08-27-parq-v1",
  signed_at: "2026-08-29T09:53:30Z",
  consents: { accurate: true },
};

function fakeTab() {
  return { closed: false, location: { href: "about:blank" }, close: vi.fn() };
}

describe("openScreeningPdf", () => {
  it("opens the blank tab synchronously on tap, before the async work resolves", async () => {
    const tab = fakeTab();
    const openTab = vi.fn(() => tab);
    let resolveUrl;
    const getSignedUrl = vi.fn(() => new Promise((resolve) => { resolveUrl = resolve; }));
    const navigateTab = vi.fn(() => true);

    // Not awaited: this is the tap handler returning.
    const task = openScreeningPdf({
      screening: oldRecord,
      getSignedUrl,
      buildPdf: vi.fn(async () => new Blob(["pdf"], { type: "application/pdf" })),
      openTab,
      navigateTab,
      fetchImpl: vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) })),
      extract: vi.fn(async () => new Uint8Array([1, 2, 3])),
      createObjectUrl: () => "blob:parq",
    });

    // Tab already open while the signed URL is still pending; the old
    // code only called window.open after all of this, losing the gesture.
    expect(openTab).toHaveBeenCalledTimes(1);
    expect(navigateTab).not.toHaveBeenCalled();

    resolveUrl("https://stored.example/parq.pdf");
    await expect(task).resolves.toEqual({ ok: true, source: "generated" });
    expect(navigateTab).toHaveBeenCalledWith(tab, "blob:parq");
  });

  it("extraction failure navigates the same pre-opened tab to the stored PDF", async () => {
    const tab = fakeTab();
    const navigateTab = vi.fn(() => true);
    const result = await openScreeningPdf({
      screening: oldRecord,
      getSignedUrl: vi.fn(async () => "https://stored.example/parq.pdf"),
      buildPdf: vi.fn(async () => { throw new Error("must not build without signature"); }),
      openTab: () => tab,
      navigateTab,
      fetchImpl: vi.fn(async () => { throw new Error("network"); }),
      extract: vi.fn(async () => null),
    });
    expect(result).toEqual({ ok: true, source: "stored" });
    expect(navigateTab).toHaveBeenCalledWith(tab, "https://stored.example/parq.pdf");
    expect(tab.close).not.toHaveBeenCalled();
  });

  it("popup blocked falls back to anchor download", async () => {
    const download = vi.fn();
    const result = await openScreeningPdf({
      screening: { ...oldRecord, signature_data_url: "data:image/png;base64,AQID" },
      getSignedUrl: vi.fn(async () => ""),
      buildPdf: vi.fn(async () => new Blob(["pdf"], { type: "application/pdf" })),
      openTab: () => null,
      navigateTab: vi.fn(() => false),
      download,
      createObjectUrl: () => "blob:parq",
    });
    expect(result).toEqual({ ok: true, source: "generated" });
    expect(download).toHaveBeenCalledWith("blob:parq");
  });

  it("failure closes the blank tab and reports the error", async () => {
    const tab = fakeTab();
    const onError = vi.fn();
    const result = await openScreeningPdf({
      screening: oldRecord,
      getSignedUrl: vi.fn(async () => ""),
      buildPdf: vi.fn(async () => new Blob(["pdf"])),
      openTab: () => tab,
      navigateTab: vi.fn(() => true),
      onError,
    });
    expect(result).toEqual({ ok: false });
    expect(tab.close).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("openBlankPdfTab opens about:blank and severs opener", () => {
    const tab = { opener: {}, document: { title: "", body: { style: {} } } };
    const win = { open: vi.fn(() => tab) };
    expect(openBlankPdfTab(win)).toBe(tab);
    expect(win.open).toHaveBeenCalledWith("about:blank", "_blank");
    expect(tab.opener).toBeNull();
  });
});
