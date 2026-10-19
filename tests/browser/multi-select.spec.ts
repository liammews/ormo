import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers/axe";

test.beforeEach(async ({ page }) => {
  await page.goto("/test-fixtures/browser/multi-select/");
});

test("toggles multiple choices without closing and separates focus from selection", async ({
  page,
}) => {
  const demo = page.locator('[data-multi-select-demo="default"]');
  const root = demo.locator("ormo-multi-select");
  const trigger = demo.getByRole("button", { name: "Countries", exact: true });
  const listbox = demo.getByRole("listbox");
  await expect(root).toHaveAttribute("data-enhanced", "");
  await expect(trigger).toContainText("France, United Kingdom");
  await trigger.press("ArrowDown");
  await expect(listbox).toBeFocused();
  await listbox.press("ArrowDown");
  await expect(root).toHaveJSProperty("value", ["fr", "gb"]);
  await listbox.press("Space");
  await expect(root).toHaveJSProperty("value", ["fr"]);
  await expect(listbox).toBeVisible();
  await listbox.press("End");
  await listbox.press("Enter");
  await expect(root).toHaveJSProperty("value", ["fr", "ca"]);
  await demo.getByRole("option", { name: "France", exact: true }).click();
  await expect(root).toHaveJSProperty("value", ["ca"]);
  await expect(listbox).toBeFocused();
  await listbox.press("Escape");
  await expect(listbox).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("supports typeahead, Tab, Shift+Tab and outside dismissal", async ({
  page,
}) => {
  const demo = page.locator('[data-multi-select-demo="default"]');
  const trigger = demo.getByRole("button", { name: "Countries", exact: true });
  const listbox = demo.getByRole("listbox");
  await trigger.press("c");
  await expect(listbox).toBeVisible();
  await expect(demo.locator('[data-value="ca"]')).toHaveAttribute(
    "data-highlighted",
    "",
  );
  await listbox.press("Tab");
  await expect(listbox).toBeHidden();
  await expect(
    demo.getByRole("button", { name: "Clear countries" }),
  ).toBeFocused();
  await trigger.click();
  await listbox.press("Shift+Tab");
  await expect(listbox).toBeHidden();
  await trigger.click();
  await page.getByRole("button", { name: "Outside", exact: true }).click();
  await expect(listbox).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Outside", exact: true }),
  ).toBeFocused();
});

test("submits repeated values, validates required and resets all defaults", async ({
  page,
}) => {
  const demo = page.locator('[data-multi-select-demo="default"]');
  const root = demo.locator("ormo-multi-select");
  await demo.getByRole("button", { name: "Submit countries" }).click();
  await expect(demo.locator("output")).toHaveText("fr, gb");
  await demo.getByRole("button", { name: "Clear countries" }).click();
  await demo.getByRole("button", { name: "Submit countries" }).click();
  const trigger = demo.getByRole("button", { name: "Countries", exact: true });
  await expect(trigger).toHaveAttribute("aria-invalid", "true");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await demo.getByRole("option", { name: "Canada", exact: true }).click();
  await demo.getByRole("listbox").press("Escape");
  await demo.getByRole("button", { name: "Submit countries" }).click();
  await expect(demo.locator("output")).toHaveText("ca");
  await demo.getByRole("button", { name: "Reset countries" }).click();
  await expect(root).toHaveJSProperty("value", ["fr", "gb"]);
  await expect(trigger).toContainText("France, United Kingdom");
});

test("keeps dynamic options and reset defaults in sync after reconnect", async ({
  page,
}) => {
  const demo = page.locator('[data-multi-select-demo="default"]');
  const root = demo.locator("ormo-multi-select");
  await expect(root).toHaveAttribute("data-enhanced", "");
  await root.evaluate((element) => {
    const item = document.createElement("div");
    item.setAttribute("role", "option");
    item.dataset.ormoMultiSelectItem = "";
    item.dataset.value = "de";
    item.textContent = "Germany";
    element.querySelector("[data-ormo-multi-select-content]")!.append(item);
  });
  await expect(root.locator('select option[value="de"]')).toHaveCount(1);
  await demo.getByRole("button", { name: "Countries", exact: true }).click();
  await demo.getByRole("option", { name: "Germany" }).click();
  await expect(root).toHaveJSProperty("value", ["fr", "gb", "de"]);
  await root.evaluate((element) => {
    const parent = element.parentElement!;
    const next = element.nextSibling;
    element.remove();
    parent.insertBefore(element, next);
  });
  await expect(root).toHaveJSProperty("value", ["fr", "gb", "de"]);
  await demo.getByRole("button", { name: "Reset countries" }).click();
  await expect(root).toHaveJSProperty("value", ["fr", "gb"]);
});

test("supports disabled and native modes and optional floating placement", async ({
  page,
}) => {
  await expect(
    page.locator(
      '[data-multi-select-demo="disabled"] [data-ormo-multi-select-trigger]',
    ),
  ).toBeDisabled();
  const native = page.locator('[data-multi-select-demo="native"] select');
  await expect(native).toHaveValues(["fr", "gb"]);
  await native.selectOption(["fr", "ca"]);
  await expect(native).toHaveValues(["fr", "ca"]);
  const floating = page.locator('[data-multi-select-demo="floating"]');
  await floating
    .getByRole("button", { name: "Countries", exact: true })
    .click();
  await expect(floating.getByRole("listbox")).toHaveAttribute(
    "data-ormo-multi-select-positioning",
    "floating",
  );
  await expect(floating.getByRole("listbox")).toHaveAttribute(
    "data-resolved-side",
    /bottom|top/,
  );
});

test("has no automatic accessibility violations when closed or open", async ({
  page,
}) => {
  await expectNoAxeViolations(page);
  await page
    .locator('[data-multi-select-demo="default"]')
    .getByRole("button", { name: "Countries", exact: true })
    .click();
  await expectNoAxeViolations(page);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("keeps multiple defaults and native selection usable", async ({
    page,
  }) => {
    const demo = page.locator('[data-multi-select-demo="default"]');
    const select = demo.locator("select");
    await expect(select).toBeVisible();
    await expect(select).toHaveValues(["fr", "gb"]);
    await expect(demo.locator("[data-ormo-multi-select-trigger]")).toBeHidden();
    await select.selectOption(["fr", "ca"]);
    await expect(select).toHaveValues(["fr", "ca"]);
    await demo.getByRole("button", { name: "Reset countries" }).click();
    await expect(select).toHaveValues(["fr", "gb"]);
  });
});
