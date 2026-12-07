import { describe, it, expect } from "vitest";
import { groupByDate, untagged, photosOfAngle, defaultPair, weightChange, latestSet, photosDue, angleOf } from "./photoGallery.js";

const P = (id, type, date, weight = "") => ({ id, type, date, weight, image: id });
const photos = [P("a", "Front", "2026-10-01", "70"), P("b", "Side", "2026-10-01"), P("c", "Front", "2026-11-01", "67"), P("d", "Progress", "2026-11-05"), P("e", "Back", "2026-11-01")];

describe("photoGallery", () => {
  it("groups tagged photos by date, newest first", () => {
    const rows = groupByDate(photos);
    expect(rows.map((r) => r.date)).toEqual(["2026-11-01", "2026-10-01"]);
    expect(rows[1].Front.id).toBe("a");
    expect(rows[1].Back).toBeNull();
    expect(rows[1].weight).toBe("70");
  });
  it("keeps old types as untagged", () => {
    expect(untagged(photos).map((p) => p.id)).toEqual(["d"]);
    expect(angleOf(photos[3])).toBeNull();
  });
  it("lists an angle oldest first and picks first vs latest", () => {
    expect(photosOfAngle(photos, "Front").map((p) => p.id)).toEqual(["a", "c"]);
    expect(defaultPair(photos, "Front")).toEqual(["a", "c"]);
    expect(defaultPair(photos, "Side")).toEqual(["b", null]);
    expect(defaultPair([], "Back")).toEqual([null, null]);
  });
  it("computes weight change", () => {
    expect(weightChange(photos[0], photos[2])).toBe(-3);
    expect(weightChange(photos[1], photos[2])).toBeNull();
  });
  it("latest set has one per angle", () => {
    expect(latestSet(photos).map((p) => p?.id)).toEqual(["c", "b", "e"]);
  });
  it("flags photos due after 4 weeks", () => {
    expect(photosDue([], new Date("2026-12-07"))).toBe(true);
    expect(photosDue(photos, new Date("2026-11-20"))).toBe(false);
    expect(photosDue(photos, new Date("2026-12-07"))).toBe(true);
  });
});
