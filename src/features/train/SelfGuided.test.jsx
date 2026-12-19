import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { SelfGuidedPanel } from "./SelfGuided.jsx";

const base = { id: "c1", name: "Test Client", trainer_id: "t1" };
const noop = () => {};

describe("SelfGuidedPanel", () => {
  it("coach-led without permission sees nothing", () => {
    const html = renderToString(<SelfGuidedPanel client={{ ...base, profile: {} }} program={null} onSaveProgram={noop} onSaveProfile={noop} />);
    expect(html).toBe("");
  });
  it("coach-led with permission gets create, not onboarding", () => {
    const client = { ...base, profile: { accessMode: "coach-led", selfGuided: { canCreateWorkouts: true } } };
    const html = renderToString(<SelfGuidedPanel client={client} program={null} onSaveProgram={noop} onSaveProfile={noop} />);
    expect(html).toContain("Create your workout");
    expect(html).not.toContain("Find my program");
  });
  it("self-guided with no program starts at the honest days question, no ticks", () => {
    const client = { ...base, profile: { accessMode: "self-guided", selfGuided: {} } };
    const html = renderToString(<SelfGuidedPanel client={client} program={null} onSaveProgram={noop} onSaveProfile={noop} />);
    expect(html).toContain("How many days can you genuinely hit the gym?");
    expect(html).toContain("Be honest with yourself");
    expect(html).toContain("Home, no equipment");
    expect(html).toContain("Athletic");
    expect(html).toContain("Female");
    expect(html).toContain("Male");
    expect(html).toContain("40–49");
    expect(html).toContain("I am");
    expect(html).not.toContain("✓");
    expect(html).not.toContain("Push Pull");
  });
});
