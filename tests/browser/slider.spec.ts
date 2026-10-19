import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers/axe";

test.beforeEach(async ({ page }) => {
  await page.goto("/test-fixtures/browser/slider/");
});

test("keeps the page responsive and preserves individual disabled state", async ({
  page,
}) => {
  const root = page.locator("[data-disabled-slider] ormo-slider");
  const inherited = page.getByRole("slider", { name: "Root disabled thumb" });
  const authored = page.getByRole("slider", {
    name: "Individually disabled thumb",
  });
  await expect(inherited).toBeDisabled();
  await root.evaluate((element) => {
    if (element instanceof HTMLElement)
      element.removeAttribute("data-disabled");
  });
  await expect(inherited).toBeEnabled();
  await expect(authored).toBeDisabled();
  await root.evaluate((element) => element.setAttribute("data-disabled", ""));
  await expect(inherited).toBeDisabled();
  await expect(authored).toBeDisabled();
  // A task must run after MutationObserver callbacks have settled.
  expect(
    await page.evaluate(
      () => new Promise((resolve) => setTimeout(() => resolve(true), 0)),
    ),
  ).toBe(true);
});

test("keeps step-rounded state, geometry, events, and form data aligned", async ({
  page,
}) => {
  const root = page.locator("[data-rounded-slider] ormo-slider");
  await expect(root).toHaveAttribute("data-value", "[30,90]");
  const result = await root.evaluate((element) => {
    if (!(element instanceof HTMLElement)) throw new Error("Missing slider");
    const slider =
      element as import("../../src/components/slider/types").OrmoSliderElement;
    let announced: number[] | undefined;
    slider.addEventListener("ormo:value-change", (event) => {
      announced = event.detail.value;
    });
    slider.value = [35, 85];
    return {
      value: slider.value,
      announced,
      inputs: Array.from(
        slider.querySelectorAll("input"),
        (input) => input.valueAsNumber,
      ),
      submitted: new FormData(slider.closest("form")!).getAll("rounded"),
    };
  });
  expect(result).toEqual({
    value: [40, 90],
    announced: [40, 90],
    inputs: [40, 90],
    submitted: ["40", "90"],
  });
  await expect(root).toHaveCSS("--ormo-slider-start", `${(40 / 97) * 100}%`);
  await expect(root).toHaveCSS("--ormo-slider-end", `${(90 / 97) * 100}%`);
});

test("respects a cancelled native form reset", async ({ page }) => {
  const minimum = page.getByRole("slider", { name: "Minimum price" });
  await minimum.focus();
  await page.keyboard.press("ArrowRight");
  await page.locator("[data-range-form]").evaluate((form) => {
    form.addEventListener("reset", (event) => event.preventDefault());
  });
  await page.getByRole("button", { name: "Reset price" }).click();
  await expect(minimum).toHaveValue("25");
  await expect(page.locator("[data-range-form] ormo-slider")).toHaveAttribute(
    "data-value",
    "[25,80]",
  );
});

test("uses native keyboard input and updates range geometry", async ({
  page,
}) => {
  const root = page.locator("[data-single-slider] [data-ormo-slider-root]");
  const thumb = page.getByRole("slider", { name: "Volume" });

  await thumb.focus();
  await page.keyboard.press("ArrowRight");

  await expect(thumb).toHaveValue("40");
  await expect(root).toHaveAttribute("data-value", "[40]");
  await expect(root).toHaveCSS("--ormo-slider-start", "0%");
  await expect(root).toHaveCSS("--ormo-slider-end", "40%");
});

test("uses native pointer input", async ({ page }) => {
  const thumb = page.getByRole("slider", { name: "Volume" });
  const bounds = await thumb.boundingBox();
  expect(bounds).not.toBeNull();

  await page.mouse.click(
    bounds!.x + bounds!.width * 0.7,
    bounds!.y + bounds!.height / 2,
  );

  await expect(thumb).toHaveValue("70");
});

test("coordinates ordered range thumbs and submits repeated values", async ({
  page,
}) => {
  const form = page.locator("[data-range-form]");
  const minimum = page.getByRole("slider", { name: "Minimum price" });
  const maximum = page.getByRole("slider", { name: "Maximum price" });

  await minimum.focus();
  await page.keyboard.press("End");
  await expect(minimum).toHaveValue("80");
  await expect(minimum).toHaveAttribute("max", "100");
  await expect(maximum).toHaveAttribute("min", "0");
  await expect
    .poll(() =>
      form.evaluate((element: HTMLFormElement) =>
        new FormData(element).getAll("price"),
      ),
    )
    .toEqual(["80", "80"]);

  await page.getByRole("button", { name: "Reset price" }).click();
  await expect(minimum).toHaveValue("20");
  await expect(maximum).toHaveValue("80");
});

test("reports a controlled request without changing the rendered value", async ({
  page,
}) => {
  const root = page.locator("[data-controlled-slider] [data-ormo-slider-root]");
  const thumb = page.getByRole("slider", { name: "Controlled value" });

  await thumb.focus();
  await page.keyboard.press("ArrowRight");

  await expect(root).toHaveAttribute("data-requested-value", "[50]");
  await expect(root).toHaveAttribute("data-value", "[40]");
  await expect(thumb).toHaveValue("40");
});

test("mirrors RTL arrow keys in every engine and keeps native vertical keys", async ({
  page,
}) => {
  const rtlRoot = page.locator("[data-rtl-slider] [data-ormo-slider-root]");
  const rtl = page.getByRole("slider", { name: "RTL value" });
  await rtl.focus();
  await page.keyboard.press("ArrowRight");
  await expect(rtl).toHaveValue("20");
  await expect(rtlRoot).toHaveAttribute("data-value", "[20]");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(rtl).toHaveValue("40");
  await expect(rtlRoot).toHaveAttribute("data-value", "[40]");
  await page.keyboard.press("ArrowUp");
  await expect(rtl).toHaveValue("50");
  await page.keyboard.press("Home");
  await expect(rtl).toHaveValue("0");

  const vertical = page.getByRole("slider", { name: "Vertical value" });
  await vertical.focus();
  await page.keyboard.press("ArrowUp");
  await expect(vertical).toHaveValue("40");
  await expect(vertical).toHaveAttribute("aria-orientation", "vertical");
});

test("has no automatically detectable accessibility violations", async ({
  page,
}) => {
  await expectNoAxeViolations(page, {
    include: '[data-browser-fixture="slider"]',
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("renders step-rounded values before runtime connection", async ({
    page,
  }) => {
    await expect(
      page.locator("[data-rounded-slider] ormo-slider"),
    ).toHaveAttribute("data-value", "[30,90]");
    await expect(
      page.getByRole("slider", { name: "Rounded minimum" }),
    ).toHaveValue("30");
    await expect(
      page.getByRole("slider", { name: "Rounded maximum" }),
    ).toHaveValue("90");
  });

  test("keeps native range inputs operable and submittable", async ({
    page,
  }) => {
    const minimum = page.getByRole("slider", { name: "Minimum price" });
    const form = page.locator("[data-range-form]");

    await minimum.focus();
    await page.keyboard.press("ArrowRight");
    await expect(minimum).toHaveValue("25");
    await expect
      .poll(() =>
        form.evaluate((element: HTMLFormElement) =>
          new FormData(element).getAll("price"),
        ),
      )
      .toEqual(["25", "80"]);
  });
});
