import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { AddClientModal } from "./CoachDashboard.jsx";
import { setPrivateUnlocked } from "../../lib/privateMode.js";

describe("AddClientModal client type setup", () => {
  it("step 1 offers one-on-one, online and self-guided with explanations, no ticks", () => {
    setPrivateUnlocked(true);
    const html = renderToString(<AddClientModal onClose={() => {}} onCreate={() => {}} />);
    setPrivateUnlocked(false);
    expect(html).toContain("Create client");
    expect(html).toContain("One-on-one in person");
    expect(html).toContain("Online coaching");
    expect(html).toContain("Self-guided");
    expect(html).toContain("App only, no sessions");
    expect(html).toContain("Type can change later");
    expect(html).not.toContain("✓");
  });

  it("online and self-guided stay hidden while private mode is locked", () => {
    setPrivateUnlocked(false);
    const html = renderToString(<AddClientModal onClose={() => {}} onCreate={() => {}} />);
    expect(html).toContain("One-on-one in person");
    expect(html).not.toContain("Online coaching");
  });
});
