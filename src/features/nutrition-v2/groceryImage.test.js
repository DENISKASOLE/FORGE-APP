import { describe, it, expect } from "vitest";
import { grocerySharePayload, groceryImageLines } from "./groceryImage.js";

describe("Share grocery list image only (Denis, 2026-12-16)", () => {
  it("share payload is files only, no text/title/url", () => {
    const file = { name: "grocery-list.png", type: "image/png" };
    const payload = grocerySharePayload(file);
    expect(Object.keys(payload)).toEqual(["files"]);
    expect(payload.files).toEqual([file]);
    expect(payload).not.toHaveProperty("text");
    expect(payload).not.toHaveProperty("title");
    expect(payload).not.toHaveProperty("url");
  });
  it("image lines carry groups, items, notes", () => {
    const lines = groceryImageLines(
      { groups: [{ group: "Protein", items: [{ label: "Chicken breast 1.40kg" }] }] },
      ["Buy salmon on Friday for freshness."],
    );
    expect(lines).toEqual([
      { kind: "group", text: "Protein" },
      { kind: "item", text: "Chicken breast 1.40kg" },
      { kind: "note", text: "Buy salmon on Friday for freshness." },
    ]);
  });
});
