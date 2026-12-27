import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { CoachTemplates } from "./CoachDashboard.jsx";
import { SELF_GUIDED_TEMPLATES, programFromSelfGuidedTemplate } from "../train/selfGuided.js";

describe("coach templates show designed programs", () => {
  it("renders all 12 built-in templates with assign and view/edit, no sex wording", () => {
    const html = renderToString(<CoachTemplates user={{ id: "coach" }} clients={[]} refresh={() => {}} onBack={() => {}} />);
    expect(html).toContain("Designed templates");
    expect(html).toContain("Your saved templates");
    for (const t of SELF_GUIDED_TEMPLATES) {
      expect(html).toContain(t.name);
      expect(html).toContain(t.goal);
    }
    expect((html.match(/Assign to client/g) || []).length).toBe(12);
    expect((html.match(/View \/ Edit/g) || []).length).toBe(12);
    expect(html).not.toMatch(/\b(male|female)\b/i);
  });

  it("each designed template builds an 8-week program", () => {
    for (const t of SELF_GUIDED_TEMPLATES) {
      const program = programFromSelfGuidedTemplate(t, {});
      expect(program.weeks).toHaveLength(8);
      expect(program.weeks[0].workouts).toHaveLength(t.days);
    }
  });
});
