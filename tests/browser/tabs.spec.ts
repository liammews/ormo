import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers/axe";

test.beforeEach(async ({ page }) => {
  await page.goto("/test-fixtures/browser/tabs/");
});

test("selects panels from tabs", async ({ page }) => {
  const demo = page.locator('[data-tabs-demo="default"]');
  const overview = demo.getByRole("tab", { name: "Overview" });
  const projects = demo.getByRole("tab", { name: "Projects" });
  const overviewPanel = demo.locator(
    '[data-ormo-tabs-panel][data-value="overview"]',
  );
  const projectsPanel = demo.locator(
    '[data-ormo-tabs-panel][data-value="projects"]',
  );

  await expect(overview).toHaveAttribute("aria-selected", "true");
  await expect(overviewPanel).toBeVisible();

  await projects.click();
  await expect(projects).toHaveAttribute("aria-selected", "true");
  await expect(projectsPanel).toBeVisible();
  await expect(overview).toHaveAttribute("aria-selected", "false");
  await expect(overviewPanel).toBeHidden();
});

test("supports vertical orientation keyboard navigation", async ({ page }) => {
  const demo = page.locator('[data-tabs-demo="vertical"]');
  const overview = demo.getByRole("tab", { name: "Overview" });
  const team = demo.getByRole("tab", { name: "Team" });

  await overview.focus();
  await page.keyboard.press("ArrowDown");
  await expect(team).toBeFocused();
  await expect(overview).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("Enter");
  await expect(team).toHaveAttribute("aria-selected", "true");
  await expect(
    demo.locator('[data-ormo-tabs-panel][data-value="team"]'),
  ).toBeVisible();
});

test("activates tabs on focus when configured", async ({ page }) => {
  const demo = page.locator('[data-tabs-demo="activate-on-focus"]');
  const overview = demo.getByRole("tab", { name: "Overview" });
  const api = demo.getByRole("tab", { name: "API" });

  await overview.focus();
  await page.keyboard.press("ArrowRight");
  await expect(api).toBeFocused();
  await expect(api).toHaveAttribute("aria-selected", "true");
  await expect(
    demo.locator('[data-ormo-tabs-panel][data-value="api"]'),
  ).toBeVisible();
});

test("skips disabled tabs", async ({ page }) => {
  const demo = page.locator('[data-tabs-demo="disabled"]');
  const overview = demo.getByRole("tab", { name: "Overview" });
  const projects = demo.getByRole("tab", { name: "Projects" });
  const billing = demo.getByRole("tab", { name: "Billing" });

  await expect(projects).toBeDisabled();
  await overview.focus();
  await page.keyboard.press("ArrowRight");
  await expect(billing).toBeFocused();
});

test("supports controlled value assignment", async ({ page }) => {
  const demo = page.locator('[data-tabs-demo="controlled"]');
  const projects = demo.getByRole("tab", { name: "Projects" });

  await page.locator("[data-tabs-select='projects']").click();
  await expect(projects).toHaveAttribute("aria-selected", "true");
  await expect(
    demo.locator('[data-ormo-tabs-panel][data-value="projects"]'),
  ).toBeVisible();
});

test("reflects defaultValue selection in server HTML", async ({ page }) => {
  await page.goto("/test-fixtures/browser/tabs/");

  const demo = page.locator('[data-tabs-demo="default"]');
  const overview = demo.getByRole("tab", { name: "Overview" });
  const overviewPanel = demo.locator(
    '[data-ormo-tabs-panel][data-value="overview"]',
  );
  const projectsPanel = demo.locator(
    '[data-ormo-tabs-panel][data-value="projects"]',
  );

  await expect(overview).toHaveAttribute("aria-selected", "true");
  await expect(overviewPanel).toBeVisible();
  await expect(overviewPanel).toHaveAttribute("data-state", "active");
  await expect(projectsPanel).toBeHidden();
  await expect(projectsPanel).toHaveAttribute("data-state", "inactive");
});

test("tracks Indicator geometry, overflow markers, hiddenUntilFound, and invalid panel reveal", async ({
  page,
}) => {
  const demo = page.locator('[data-tabs-demo="enhanced"]');
  const list = demo.getByRole("tablist", { name: "Enhanced sections" });
  const firstTab = demo.getByRole("tab", { name: "First section" });
  const secondTab = demo.getByRole("tab", { name: "Second section" });
  const thirdTab = demo.getByRole("tab", { name: "Third section" });
  const indicator = demo.locator("[data-test-indicator]");
  const thirdPanel = demo.locator('[data-ormo-tabs-panel][data-value="third"]');

  await expect(firstTab).toHaveAttribute("data-active", "");
  await expect(indicator).toHaveAttribute("data-ready", "");
  const initialLeft = await indicator.evaluate((el) =>
    Number.parseFloat(
      (el as HTMLElement).style.getPropertyValue("--ormo-tabs-indicator-left"),
    ),
  );
  const initialWidth = await indicator.evaluate((el) =>
    Number.parseFloat(
      (el as HTMLElement).style.getPropertyValue("--ormo-tabs-indicator-width"),
    ),
  );
  expect(initialWidth).toBeGreaterThan(0);

  // Horizontal overflow markers appear on a narrow scrollable tablist.
  await expect(list).toHaveAttribute("data-overflow-end", "");

  // Inactive panels use hidden="until-found" and reveal on beforematch.
  await expect(thirdPanel).toHaveAttribute("hidden", "until-found");
  await thirdPanel.evaluate((el) => {
    el.dispatchEvent(new Event("beforematch", { bubbles: true }));
  });
  await expect(thirdTab).toHaveAttribute("aria-selected", "true");
  await expect(thirdTab).toHaveAttribute("data-active", "");
  await expect(thirdPanel).toBeVisible();

  const movedLeft = await indicator.evaluate((el) =>
    Number.parseFloat(
      (el as HTMLElement).style.getPropertyValue("--ormo-tabs-indicator-left"),
    ),
  );
  expect(movedLeft).toBeGreaterThan(initialLeft);

  // Submitting an invalid form control inside an inactive panel reveals its panel.
  await demo.getByRole("button", { name: "Validate tabs form" }).click();
  await expect(secondTab).toHaveAttribute("aria-selected", "true");
  await expect(demo.locator("#hidden-tab-email")).toBeVisible();
});

test("has no automatically detectable accessibility violations", async ({
  page,
}) => {
  for (const demo of [
    "default",
    "vertical",
    "activate-on-focus",
    "disabled",
    "controlled",
    "enhanced",
  ]) {
    await expectNoAxeViolations(page, {
      include: `[data-tabs-demo="${demo}"]`,
      label: demo,
    });
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("reflects defaultValue selection in server HTML", async ({ page }) => {
    await page.goto("/test-fixtures/browser/tabs/");

    const demo = page.locator('[data-tabs-demo="default"]');
    const overview = demo.getByRole("tab", { name: "Overview" });
    const overviewPanel = demo.locator(
      '[data-ormo-tabs-panel][data-value="overview"]',
    );
    const projectsPanel = demo.locator(
      '[data-ormo-tabs-panel][data-value="projects"]',
    );

    await expect(overview).toHaveAttribute("aria-selected", "true");
    await expect(overviewPanel).toBeVisible();
    await expect(overviewPanel).toHaveAttribute("data-state", "active");
    await expect(projectsPanel).toBeHidden();
    await expect(projectsPanel).toHaveAttribute("data-state", "inactive");
  });
});
