import { describe, expect, it } from "vitest";
import { crossRoleRedirect } from "./roleRoute.js";

describe("crossRoleRedirect (login landing regression)", () => {
  it("coach logging in at the client root lands on coach home, not 404", () => {
    expect(crossRoleRedirect("coach", "/")).toBe("/coach");
    expect(crossRoleRedirect("coach", "/home")).toBe("/coach");
    expect(crossRoleRedirect("coach", "/program")).toBe("/coach");
    expect(crossRoleRedirect("coach", "/nutrition")).toBe("/coach");
  });

  it("coach tab typed at root goes to that coach tab", () => {
    expect(crossRoleRedirect("coach", "/clients")).toBe("/coach/clients");
    expect(crossRoleRedirect("coach", "/finances")).toBe("/coach/finances");
  });

  it("client logging in on a coach URL lands on client home, not 404", () => {
    expect(crossRoleRedirect("client", "/coach")).toBe("/");
    expect(crossRoleRedirect("client", "/coach/home")).toBe("/");
    expect(crossRoleRedirect("client", "/coach/clients")).toBe("/");
    expect(crossRoleRedirect("client", "/coach/clients/abc-123")).toBe("/");
    expect(crossRoleRedirect("client", "/coach/clients/abc-123/program")).toBe("/");
    expect(crossRoleRedirect("client", "/coach/clients/abc-123/notes")).toBe("/");
  });

  it("correct role routes are left alone", () => {
    expect(crossRoleRedirect("client", "/")).toBeNull();
    expect(crossRoleRedirect("client", "/program")).toBeNull();
    expect(crossRoleRedirect("coach", "/coach")).toBeNull();
    expect(crossRoleRedirect("coach", "/coach/clients/abc-123/notes")).toBeNull();
  });

  it("genuinely unknown URLs keep the 404", () => {
    expect(crossRoleRedirect("coach", "/garbage-xyz")).toBeNull();
    expect(crossRoleRedirect("coach", "/coach/garbage-xyz")).toBeNull();
    expect(crossRoleRedirect("client", "/garbage-xyz")).toBeNull();
    expect(crossRoleRedirect("client", "/coach/garbage-xyz")).toBeNull();
    expect(crossRoleRedirect("client", "/coach/clients/abc-123/garbage-xyz")).toBeNull();
    expect(crossRoleRedirect("client", "/some/deep/path")).toBeNull();
  });

  it("trailing slashes do not break the redirect", () => {
    expect(crossRoleRedirect("coach", "/program/")).toBe("/coach");
    expect(crossRoleRedirect("client", "/coach/")).toBe("/");
  });
});
