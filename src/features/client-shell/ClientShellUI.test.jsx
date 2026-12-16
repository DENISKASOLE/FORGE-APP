// Denis, 2026-12-16: Privacy & security sheet, About Forge
// inside it, Delete as a proper danger row. No client name, no
// "Forge Performance by Coach Denis" in About.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { ClientSettingsModal, AboutForgeSheet } from "./ClientShellUI.jsx";

const client = { name: "DENIS" };

describe("Privacy & security sheet", () => {
  it("Privacy & security title, About row, danger Delete row", () => {
    const html = renderToString(<ClientSettingsModal client={client} onClose={() => {}} />);
    expect(html).toContain(">Privacy &amp; security<");
    expect(html).not.toContain(">Account<");
    expect(html).not.toContain("Password &amp; security");
    expect(html).toContain("Change password");
    expect(html).toContain(">Update<");
    expect(html).toContain("About Forge");
    expect(html).toContain("v1.0.0");
    expect(html).toContain("Delete my account");
    expect(html).toContain("Permanently delete your account");
    expect(html).not.toContain("DENIS");
    expect(html).not.toContain("Forge Performance by Coach Denis");
    expect(html).not.toContain("text-decoration:underline");
    // Order: change password, About, Delete last.
    expect(html.indexOf("Change password")).toBeLessThan(html.indexOf("About Forge"));
    expect(html.indexOf("About Forge")).toBeLessThan(html.indexOf("Delete my account"));
  });

  it("About sheet: Forge v1.0.0 and exact description only", () => {
    const html = renderToString(<AboutForgeSheet onClose={() => {}} />);
    expect(html).toContain("About Forge");
    expect(html).toContain("Forge ");
    expect(html).toContain("v1.0.0");
    expect(html).toContain("Forge is a private coaching app built for Coach Denis and his clients. Training, nutrition, check-ins and progress, all in one place, designed around your program and your week.");
    expect(html).not.toContain("DENIS");
    expect(html).not.toContain("Forge Performance");
  });

  it("About stacks above Privacy & security (z-index), so closing it returns there", () => {
    const account = renderToString(<ClientSettingsModal client={client} onClose={() => {}} />);
    const about = renderToString(<AboutForgeSheet onClose={() => {}} />);
    const zOf = (html, marker) => {
      const at = html.indexOf(marker);
      expect(at).toBeGreaterThan(-1);
      const match = html.slice(at).match(/z-index:(\d+)/);
      expect(match).not.toBeNull();
      return Number(match[1]);
    };
    // Regression PR148: About was zIndex 130 under the sheet's 1000
    // backdrop, invisible until it closed (closing both).
    expect(zOf(about, 'data-about-forge-sheet="true"')).toBeGreaterThan(
      zOf(account, 'data-account-sheet="true"'),
    );
  });
});
