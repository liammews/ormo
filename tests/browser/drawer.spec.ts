import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers/axe";
test.beforeEach(async ({ page }) => {
  await page.goto("/test-fixtures/browser/drawer/");
});
test("opens modally, dismisses, and restores focus", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "Open navigation" });
  await trigger.click();
  const drawer = page.getByRole("dialog", { name: "Explore Ormo" });
  await expect(drawer).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Close navigation" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(trigger).toBeFocused();
});
test("dismisses from its explicit backdrop", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "Open navigation" });
  await trigger.click();
  await page
    .locator("[data-drawer-demo] [data-ormo-drawer-backdrop]")
    .click({ position: { x: 2, y: 2 } });
  await expect(page.getByRole("dialog", { name: "Explore Ormo" })).toBeHidden();
  await expect(trigger).toBeFocused();
});
test("keeps an outer drawer open when the inner backdrop is clicked", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Open outer drawer" }).click();
  await page.getByRole("button", { name: "Open inner drawer" }).click();
  await page
    .locator("[data-inner-backdrop]")
    .click({ position: { x: 2, y: 2 } });
  await expect(page.locator("[data-inner-drawer]")).toHaveAttribute(
    "data-state",
    "closed",
  );
  await expect(page.locator("[data-outer-drawer]")).toHaveAttribute(
    "data-state",
    "open",
  );
  await expect(page.locator("html")).toHaveAttribute(
    "data-ormo-scroll-locked",
    "",
  );
  await expect(
    page.getByRole("button", { name: "Open inner drawer" }),
  ).toBeFocused();
});

test("preserves modal state and focus after a queued close event", async ({
  page,
}) => {
  const trigger = page.getByRole("button", { name: "Open navigation" });
  await trigger.click();
  await page
    .locator("[data-drawer-demo] ormo-drawer")
    .evaluate(async (element) => {
      const root =
        element as import("../../src/components/drawer/types").OrmoDrawerElement;
      const positioner = root.querySelector("dialog")!;
      const closed = new Promise<void>((resolve) =>
        positioner.addEventListener("close", () => resolve(), { once: true }),
      );
      root.hide();
      root.show();
      await closed;
    });
  await expect(page.locator("[data-drawer-demo] ormo-drawer")).toHaveAttribute(
    "data-state",
    "open",
  );
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("html")).toHaveAttribute(
    "data-ormo-scroll-locked",
    "",
  );
  await expect(
    page.getByRole("button", { name: "Close navigation" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-ormo-scroll-locked",
  );
});
test("supports drawerTriggerAttrs, initialFocus, and transition hooks", async ({
  page,
}) => {
  const demo = page.locator("[data-drawer-enhanced]");
  const trigger = demo.getByRole("button", { name: "Open focus drawer" });
  const root = demo.locator("#focus-drawer");
  const positioner = root.locator("[data-ormo-drawer-positioner]");
  const searchInput = demo.getByLabel("Search query");

  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();

  await expect(root).toHaveAttribute("data-state", "open");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(searchInput).toBeFocused();

  await expectNoAxeViolations(page, {
    include: "[data-drawer-enhanced]",
    label: "open enhanced drawer",
  });

  await demo.getByRole("button", { name: "Close search drawer" }).click();
  await expect(positioner).toBeHidden();
  await expect(root).toHaveAttribute("data-state", "closed");
  await expect(trigger).toBeFocused();
});

test("has no detectable accessibility violations", async ({ page }) => {
  await expectNoAxeViolations(page, {
    include: "[data-drawer-demo]",
    label: "closed drawer",
  });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expectNoAxeViolations(page, {
    include: "[data-drawer-demo]",
    label: "open drawer",
  });
});
