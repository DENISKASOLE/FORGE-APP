import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { NotFound } from "./NotFound.jsx";
import { Skeleton } from "./ui/Skeleton.jsx";

describe("NotFound", () => {
  it("renders a real 404 with heading and home link", () => {
    const html = renderToString(<MemoryRouter><NotFound home="/coach" label="Back to coach home" /></MemoryRouter>);
    expect(html).toContain("404");
    expect(html).toContain("<h1");
    expect(html).toContain('href="/coach"');
    expect(html).toContain("Back to coach home");
  });
  it("skeleton announces loading", () => {
    const html = renderToString(<Skeleton label="Loading finances" />);
    expect(html).toContain('role="status"');
    expect(html).toContain("Loading finances");
  });
});
