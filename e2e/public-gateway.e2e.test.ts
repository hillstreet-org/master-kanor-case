import { expect, test } from "@playwright/test";

test.describe("public access gateway", () => {
  test("shows a restricted gateway without case disclosure", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "A private portal for controlled case review." })).toBeVisible();
    await expect(page.getByText("Private case materials are not displayed on the public gateway.")).toBeVisible();
    await expect(page.getByText("No public registration")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("AFFIDAVIT OF EVIDENCE");
    await expect(page.locator("body")).not.toContainText("Na ako po ay nagsasalaysay");
  });

  test("exposes manually provisioned sign-in only", async ({ page }) => {
    await page.goto("/auth");
    await expect(page.getByText("Authorized Client Portal")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Secure client sign in" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Owner / Admin sign in" })).toHaveCount(0);
    await expect(page.getByText("Accounts are manually provisioned. Your database role and active status are checked after authentication.")).toHaveCount(0);
    await expect(page.getByText("Authorized accounts only · Self-registration is disabled · masterkanorcase.online")).toHaveCount(0);
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in securely" })).toBeVisible();
    await expect(page.getByText("No public registration is available.")).toBeVisible();
    await expect(page.getByText("Sign up")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Google" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "GitHub" })).toHaveCount(0);
  });

  test("does not expose source text when a protected route is opened without a session", async ({ page }) => {
    await page.goto("/official");
    await expect(page.locator("body")).not.toContainText("Na ako po ay nagsasalaysay");
    await expect(page.locator("body")).not.toContainText("AFFIDAVIT OF EVIDENCE");
  });
});


test("mounts every protected page behind an authentication guard", async ({ page }) => {
  for (const path of [
    "/dossier",
    "/case-review",
    "/official",
    "/documentary",
    "/admin",
    "/evidence",
    "/evidence-dossier",
    "/components",
  ]) {
    await page.goto(path);
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("heading", { name: "404" })).toHaveCount(0);
  }
});
