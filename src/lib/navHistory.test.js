import { describe, it, expect } from "vitest";
import { pushHistory, popHistory } from "./navHistory.js";

describe("previous-screen history", () => {
  it("Settings sub-screen returns to Me, then Home", () => {
    let stack = [];
    stack = pushHistory(stack, "home", "me_hub");
    stack = pushHistory(stack, "me_hub", "notifications");
    let back = popHistory(stack, "me_hub");
    expect(back.target).toBe("me_hub");
    back = popHistory(back.stack, "home");
    expect(back.target).toBe("home");
  });

  it("notification origin wins over the sensible parent", () => {
    const stack = pushHistory([], "notifications", "payments");
    expect(popHistory(stack, "me_hub").target).toBe("notifications");
    const fromHome = pushHistory([], "home", "payments");
    expect(popHistory(fromHome, "me_hub").target).toBe("home");
  });

  it("deep link with no history uses the fallback parent", () => {
    expect(popHistory([], "me_hub")).toEqual({ target: "me_hub", stack: [] });
    expect(popHistory(undefined, "home").target).toBe("home");
  });

  it("same-screen and duplicate pushes do not pollute the stack", () => {
    expect(pushHistory([], "home", "home")).toEqual([]);
    expect(pushHistory(["me_hub"], "me_hub", "payments")).toEqual(["me_hub"]);
  });
});
