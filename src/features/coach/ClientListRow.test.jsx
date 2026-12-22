import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { ClientListRow, clientRowMeta } from "./CoachDashboard.jsx";

const client = {
  id: "c1", name: "Brian", color: "#0f766e", clientType: "1:1",
  packages: [{ id: "p1", total: 36, used: 0 }],
  schedule: [], paymentDueDate: null, paymentPaid: false,
};

describe("clients list row (list, never cards)", () => {
  it("renders tiny picture row with type and sessions left", () => {
    const html = renderToString(<ClientListRow client={client} onClick={() => {}} />);
    expect(html).toContain("Brian");
    expect(html).toContain("In person · 36 left");
    expect(html).toContain("width:40px");
    expect(html).toContain("min-height:62px");
  });
  it("payment flag wins the right side", () => {
    const meta = clientRowMeta({ ...client, paymentDueDate: "2020-01-01" }, new Date("2026-12-22T09:00:00"));
    expect(meta.right).toContain("Overdue");
  });
});
