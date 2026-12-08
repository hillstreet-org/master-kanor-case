import { expect, test } from "@playwright/test";

test("documentation host table stays inside a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/api-docs.html");

  const tableViewport = page.locator(".table-scroll");
  await expect(tableViewport).toBeVisible();
  await expect(tableViewport).toHaveCSS("overflow-x", "auto");

  const dimensions = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    tableViewportWidth: document.querySelector(".table-scroll")?.clientWidth ?? 0,
    tableContentWidth: document.querySelector(".table-scroll")?.scrollWidth ?? 0,
  }));

  expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
  expect(dimensions.tableContentWidth).toBeGreaterThan(dimensions.tableViewportWidth);
});
