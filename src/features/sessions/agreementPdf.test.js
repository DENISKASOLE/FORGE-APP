import { describe, it, expect } from "vitest";
import { buildAgreementPdf, dataUrlToBytes } from "./agreementPdf.js";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgAB4iG8MwAAAABJRU5ErkJggg==";

describe("agreement PDF", () => {
  it("decodes signature data URLs", () => {
    expect(dataUrlToBytes(PNG)[0]).toBe(0x89);
  });
  it("builds a PDF embedding both signatures", async () => {
    const blob = await buildAgreementPdf({
      clientName: "Arun Kumar", phone: "050", email: "a@b.c", totalSessions: 36,
      price: 9000, paidNote: "1 Jan, transfer", startDate: "2027-01-02",
      expiryDate: "2027-04-02", place: "Home", usualDaysTime: "Mon Wed Fri 9 PM",
      coachSignature: PNG, clientSignature: PNG, signedAt: "2027-01-01T10:00:00Z",
    });
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(2000);
    const head = new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()).slice(0, 5));
    expect(head).toBe("%PDF-");
  });
});
