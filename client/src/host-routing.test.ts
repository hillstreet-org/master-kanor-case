import { describe, expect, it } from "vitest";
import {
  authHostRedirect,
  classifyHost,
} from "./lib/hostRouting";

describe("standard host separation", () => {
  it("classifies every production hostname", () => {
    expect(classifyHost("masterkanorcase.online")).toBe("apex");
    expect(classifyHost("www.masterkanorcase.online")).toBe("apex");
    expect(classifyHost("app.masterkanorcase.online")).toBe("app");
    expect(classifyHost("admin.masterkanorcase.online")).toBe("admin");
    expect(classifyHost("auth.masterkanorcase.online")).toBe("auth");
    expect(classifyHost("api.masterkanorcase.online")).toBe("api");
    expect(classifyHost("mcp.masterkanorcase.online")).toBe("mcp");
    expect(classifyHost("docs.masterkanorcase.online")).toBe("docs");
    expect(classifyHost("hooks.masterkanorcase.online")).toBe("hooks");
    expect(classifyHost("status.masterkanorcase.online")).toBe("status");
    expect(classifyHost("unknown.example.com")).toBe("unknown");
  });

  it("redirects the auth host to the canonical apex issuer origin", () => {
    expect(authHostRedirect("/", "")).toBe("https://masterkanorcase.online/login");
    expect(authHostRedirect("/auth/callback", "?code=abc&next=%2Fclient")).toBe(
      "https://masterkanorcase.online/auth/callback?code=abc&next=%2Fclient",
    );
    expect(authHostRedirect("/auth/set-password", "#token")).toBe(
      "https://masterkanorcase.online/auth/set-password#token",
    );
  });
});
