import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { PLATE_LIBRARY, matchPlateForMeal, plateImageForMeal, validPlateImage } from "./plateLibrary.js";
import { normalizePlanVersion, parsePlanImport, cloneVersionWithNewIds } from "./nutritionV2Model.js";

const meal = (note, items = ["Food"]) => ({ key: "lunch", name: "Lunch", note, items: items.map((name) => ({ name })) });

describe("plate library", () => {
  it("has 21 plates with /plates/*.webp paths", () => {
    expect(PLATE_LIBRARY).toHaveLength(21);
    PLATE_LIBRARY.forEach((p) => expect(p.src).toBe(`/plates/${p.id}.webp`));
    expect(new Set(PLATE_LIBRARY.map((p) => p.id)).size).toBe(21);
  });

  it("matches by note title, most specific food wins", () => {
    expect(matchPlateForMeal(meal("Eggs, whites and oats. 2 eggs, 40g oats")).id).toBe("plate-breakfast-eggs-oats");
    expect(matchPlateForMeal(meal("Greek yogurt bowl. 400g yogurt, 30g oats")).id).toBe("plate-swap-yogurt-bowl");
    expect(matchPlateForMeal(meal("Cottage cheese and eggs. 200g cottage cheese, 2 eggs")).id).toBe("plate-breakfast-cottage-cheese-eggs");
    expect(matchPlateForMeal(meal("Soya upma and cottage cheese. 40g soya chunks")).id).toBe("plate-breakfast-soya-upma");
    expect(matchPlateForMeal(meal("Paneer bhurji and chapati")).id).toBe("plate-breakfast-paneer-bhurji");
    expect(matchPlateForMeal(meal("Chicken coconut curry. 200g chicken, 100g basmati, coconut milk")).id).toBe("plate-dinner-chicken-coconut-curry");
    expect(matchPlateForMeal(meal("Chicken and chickpeas")).id).toBe("plate-lunch-chicken-chickpeas");
    expect(matchPlateForMeal(meal("Chicken and lentils")).id).toBe("plate-dinner-chicken-lentils");
    expect(matchPlateForMeal(meal("Turkey and quinoa")).id).toBe("plate-lunch-turkey-quinoa");
    expect(matchPlateForMeal(meal("Turkey and basmati (post-training)")).id).toBe("plate-lunch-turkey-basmati");
    expect(matchPlateForMeal(meal("Chicken and basmati")).id).toBe("plate-lunch-chicken-basmati");
    expect(matchPlateForMeal(meal("Mutton and red lentils")).id).toBe("plate-dinner-mutton-lentils");
    expect(matchPlateForMeal(meal("Prawns and edamame")).id).toBe("plate-dinner-prawns-edamame");
    expect(matchPlateForMeal(meal("Salmon and quinoa")).id).toBe("plate-dinner-salmon-quinoa");
    expect(matchPlateForMeal(meal("Cod and basmati")).id).toBe("plate-dinner-cod-basmati");
    expect(matchPlateForMeal(meal("Tuna and chickpeas")).id).toBe("plate-lunch-tuna-chickpeas");
    expect(matchPlateForMeal(meal("Cheat meal: burger and fries")).id).toBe("plate-cheat-burger");
    expect(matchPlateForMeal({key:"dinner",name:"Dinner",note:"Free meal, eat out",items:[]}).id).toBe("plate-cheat-burger");
  });

  it("matches from item names when there is no note, and gives up gracefully", () => {
    expect(matchPlateForMeal(meal("", ["Salmon", "Quinoa"])).id).toBe("plate-dinner-salmon-quinoa");
    expect(matchPlateForMeal(meal("No snacks.", []))).toBeNull();
    expect(matchPlateForMeal(meal("Mystery stew", ["Mystery"]))).toBeNull();
    expect(matchPlateForMeal(null)).toBeNull();
    expect(matchPlateForMeal({})).toBeNull();
  });

  it("explicit image wins, explicit null means none, absent auto-matches", () => {
    const m = meal("Salmon and quinoa");
    expect(plateImageForMeal(m)).toBe("/plates/plate-dinner-salmon-quinoa.webp");
    expect(plateImageForMeal({ ...m, image: "/plates/plate-lunch-tuna-chickpeas.webp" })).toBe("/plates/plate-lunch-tuna-chickpeas.webp");
    expect(plateImageForMeal({ ...m, image: null })).toBeNull();
    expect(validPlateImage("/plates/plate-x.webp")).toBe("/plates/plate-x.webp");
    expect(validPlateImage("javascript:alert(1)")).toBeNull();
    expect(validPlateImage("/etc/passwd")).toBeNull();
    expect(validPlateImage(42)).toBeNull();
  });
});

describe("meal image through normalization and import", () => {
  it("normalizePlanVersion preserves image and explicit null, drops junk", () => {
    const v = normalizePlanVersion({
      meals: [
        { key: "breakfast", image: "/plates/plate-breakfast-eggs-oats.webp", items: [] },
        { key: "lunch", image: null, items: [] },
        { key: "dinner", image: "https://evil.example/x.png\" onerror=\"y", items: [] },
        { key: "snack", image: 7, items: [] },
      ],
      days: { 1: { meals: [{ key: "dinner", image: "/plates/plate-dinner-cod-basmati.webp", items: [] }] } },
    });
    expect(v.meals[0].image).toBe("/plates/plate-breakfast-eggs-oats.webp");
    expect(v.meals[1].image).toBeNull();
    expect(v.meals[2].image).toBeUndefined();
    expect(v.meals[3].image).toBeUndefined();
    expect(v.days[1].meals[0].image).toBe("/plates/plate-dinner-cod-basmati.webp");
    const clone = cloneVersionWithNewIds({ ...v, meals: v.meals.map((m) => ({ ...m, items: [] })) });
    expect(clone.meals[0].image).toBe("/plates/plate-breakfast-eggs-oats.webp");
    expect(clone.days[1].meals[0].image).toBe("/plates/plate-dinner-cod-basmati.webp");
  });

  it("import auto-assigns, respects explicit image and null, rejects junk", () => {
    const p = parsePlanImport({
      meals: [
        { key: "breakfast", note: "Eggs, whites and oats", items: [{ name: "Egg", macros: { kcal: 100 } }] },
        { key: "lunch", note: "Chicken and basmati", image: "/plates/plate-lunch-tuna-chickpeas.webp", items: [{ name: "Chicken", macros: { kcal: 100 } }] },
        { key: "dinner", note: "Cod and basmati", image: null, items: [{ name: "Cod", macros: { kcal: 100 } }] },
        { key: "snack", note: "No snacks.", items: [] },
      ],
      days: { 4: { meals: [{ key: "dinner", note: "Prawns and edamame", items: [{ name: "Prawns", macros: { kcal: 100 } }] }] } },
    });
    const byKey = Object.fromEntries(p.meals.map((m) => [m.key, m]));
    expect(byKey.breakfast.image).toBe("/plates/plate-breakfast-eggs-oats.webp");
    expect(byKey.lunch.image).toBe("/plates/plate-lunch-tuna-chickpeas.webp");
    expect(byKey.dinner.image).toBeNull();
    expect(byKey.snack.image).toBeUndefined();
    expect(p.days[4].meals.find((m) => m.key === "dinner").image).toBe("/plates/plate-dinner-prawns-edamame.webp");
    expect(() => parsePlanImport({ meals: [{ key: "lunch", image: "/tmp/x.png", items: [] }] })).toThrow(/image/);
  });

  it("every meal in Sudharsan's real import file gets a picture", () => {
    const path = join(homedir(), "workspace/proactivity/nutrition-plan/Sudharsan_forge_import_itemised.json");
    if (!existsSync(path)) return; // local-only fixture
    const p = parsePlanImport(JSON.parse(readFileSync(path, "utf8")));
    let pictured = 0;
    for (const day of Object.values(p.days)) {
      for (const m of day.meals) {
        if (!m.items.length) { expect(m.image).toBeUndefined(); continue; }
        expect(m.image, `${m.key} ${m.note}`).toMatch(/^\/plates\/plate-[a-z-]+\.webp$/);
        pictured++;
      }
    }
    expect(pictured).toBe(21);
    p.meals.filter((m) => m.items.length).forEach((m) => expect(m.image).toBeTruthy());
  });
});
