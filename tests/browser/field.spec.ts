import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers/axe";

test.beforeEach(async ({ page }) => {
  await page.goto("/test-fixtures/browser/field/");
});

test("wires the default field label, description, and validation", async ({
  page,
}) => {
  const demo = page.locator("[data-field-demo]");
  const field = demo.locator("ormo-field").first();
  const input = demo.getByRole("textbox", { name: "Email address" });
  const description = demo.locator("[data-ormo-field-description]");

  await expect(field).not.toHaveAttribute("name");
  await expect(input).toHaveAttribute("required", "");
  await expect(input).toHaveAttribute("name", "email");
  await expect(description).toBeVisible();

  await input.focus();
  await input.blur();

  await expect(field).toHaveAttribute("data-invalid", "");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(field.getByRole("alert")).toHaveText(
    "Enter your email address.",
  );
});

test("preserves live native control state", async ({ page }) => {
  const demo = page.locator("[data-field-demo]");
  const field = demo.locator("ormo-field");
  const input = demo.getByRole("textbox", { name: "Email address" });

  await input.evaluate((element: HTMLInputElement) => {
    element.disabled = true;
    element.required = false;
    element.readOnly = true;
    element.name = "live-email";
  });

  await expect(field).toHaveAttribute("data-disabled", "");
  await expect(input).toBeDisabled();
  await expect(input).not.toHaveAttribute("required");
  await expect(input).toHaveAttribute("readonly", "");
  await expect(input).toHaveAttribute("name", "live-email");

  await field.evaluate(
    (element: HTMLElement & { invalid: boolean }) => (element.invalid = true),
  );
  await field.evaluate(
    (element: HTMLElement & { invalid: boolean }) => (element.invalid = false),
  );

  await expect(input).toBeDisabled();
  await expect(input).toHaveAttribute("readonly", "");
  await expect(input).toHaveAttribute("name", "live-email");
});

test("submits native form data after field validation", async ({ page }) => {
  const demo = page.locator("[data-field-demo]");
  const input = demo.getByRole("textbox", { name: "Email address" });

  await demo.evaluate((element) => {
    const form = element as HTMLFormElement;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      form.dataset.submittedValue = String(new FormData(form).get("email"));
    });
  });

  await input.fill("person@example.com");
  await demo.getByRole("button", { name: "Submit field" }).click();

  await expect(demo).toHaveAttribute(
    "data-submitted-value",
    "person@example.com",
  );
});

test("contains asynchronous validator failures and blocks submission", async ({
  page,
}) => {
  const demo = page.locator("[data-field-demo]");
  const field = demo.locator("ormo-field");
  const input = demo.getByRole("textbox", { name: "Email address" });

  await field.evaluate(
    (
      element: HTMLElement & {
        validator: () => Promise<never>;
      },
    ) => {
      element.addEventListener("ormo:field-validation-error", () => {
        element.dataset.validationError = "";
      });
      element.validator = async () => {
        throw new Error("Validation service unavailable");
      };
    },
  );
  await demo.evaluate((element) => {
    const form = element as HTMLFormElement;
    form.addEventListener("submit", () => {
      form.dataset.submitted = "";
    });
  });

  await input.fill("person@example.com");
  await demo.getByRole("button", { name: "Submit field" }).click();

  await expect(field).toHaveAttribute("data-validation-error", "");
  await expect(field).toHaveAttribute("data-invalid", "");
  await expect(field).not.toHaveAttribute("data-validating");
  await expect(demo).not.toHaveAttribute("data-submitted");
  await expect(input).toBeFocused();
});

test("exposes the intentional error demo to assistive tech", async ({
  page,
}) => {
  const demo = page.locator("[data-field-error-demo]");
  const input = demo.getByRole("textbox", { name: "Email address" });

  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(demo.getByRole("alert")).toBeVisible();
});

test("skips fields barred from validation inside a disabled fieldset", async ({
  page,
}) => {
  const form = page.locator("[data-field-disabled-fieldset-demo]");
  const fieldset = form.locator("[data-barred-fieldset]");
  const barredField = form.locator("#barred-field");
  const activeField = form.locator("#active-field");
  const projectInput = form.getByRole("textbox", { name: "Project name" });
  const submitButton = form.getByRole("button", { name: "Submit barred form" });

  await barredField.evaluate(
    (
      element: HTMLElement & {
        validator: () => string;
      },
    ) => {
      element.validator = () => {
        element.dataset.validatorRan = "true";
        return "Custom error on barred control";
      };
    },
  );
  await form.evaluate((element) => {
    const formElement = element as HTMLFormElement;
    formElement.addEventListener("submit", (event) => {
      event.preventDefault();
      formElement.dataset.submittedProject = String(
        new FormData(formElement).get("project"),
      );
    });
  });

  await expect(barredField).toHaveAttribute("data-disabled", "");

  // Empty active field should block submit and receive focus; barred field is skipped.
  await submitButton.click();
  await expect(activeField).toHaveAttribute("data-invalid", "");
  await expect(projectInput).toBeFocused();
  await expect(barredField).not.toHaveAttribute("data-invalid");
  await expect(barredField).not.toHaveAttribute("data-validator-ran");

  // Once active field is valid, form submits even with empty required barred field.
  await projectInput.fill("Ormo");
  await submitButton.click();
  await expect(form).toHaveAttribute("data-submitted-project", "Ormo");
  await expect(barredField).not.toHaveAttribute("data-validator-ran");

  // Re-enabling the fieldset restores validation on the next submit.
  await fieldset.evaluate((element: HTMLFieldSetElement) => {
    element.disabled = false;
  });
  await expect(barredField).not.toHaveAttribute("data-disabled");
  await submitButton.click();
  await expect(barredField).toHaveAttribute("data-invalid", "");
  await expect(barredField).toHaveAttribute("data-validator-ran", "true");
});

test("relinks Field.Label to a native control id and suppresses browser bubbles when validationBubble is none", async ({
  page,
}) => {
  const form = page.locator("[data-field-custom-bubble-demo]");
  const summaryLabel = form.locator("label", { hasText: "Summary" });
  const summaryField = form.locator("#summary-field");
  const summaryTextarea = form.locator("#custom-summary");
  const websiteField = form.locator("#website-field");
  const websiteInput = form.getByRole("textbox", { name: "Website" });
  const submitButton = form.getByRole("button", {
    name: "Submit custom bubble form",
  });

  // Label relinked from server-generated summary-field-control to custom-summary.
  await expect(summaryLabel).toHaveAttribute("for", "custom-summary");
  await summaryLabel.click();
  await expect(summaryTextarea).toBeFocused();

  await summaryTextarea.evaluate((element) => {
    element.addEventListener("invalid", (event) => {
      element.closest("form")!.dataset.invalidPrevented = String(
        event.defaultPrevented,
      );
    });
  });

  await submitButton.click();
  await expect(summaryField).toHaveAttribute("data-invalid", "");
  await expect(websiteField).toHaveAttribute("data-invalid", "");
  await expect(summaryField.getByRole("alert")).toBeVisible();
  await expect(summaryTextarea).toBeFocused();
  await expect(form).toHaveAttribute("data-invalid-prevented", "true");

  await summaryTextarea.fill("Short summary");
  await submitButton.click();
  await expect(websiteInput).toBeFocused();
});

test("has no automatically detectable accessibility violations", async ({
  page,
}) => {
  for (const selector of [
    "[data-field-demo]",
    "[data-field-error-demo]",
    "[data-field-disabled-demo]",
  ]) {
    await expectNoAxeViolations(page, { include: selector, label: selector });
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("retains native naming, editing, validation, and form data", async ({
    page,
  }) => {
    await page.goto("/test-fixtures/browser/field/");
    const demo = page.locator("[data-field-demo]");
    const input = demo.getByRole("textbox", { name: "Email address" });

    await expect(input).toHaveAttribute("required", "");
    await expect(input).toHaveAttribute("name", "email");
    await input.fill("person@example.com");

    expect(
      await demo.evaluate((form: HTMLFormElement) => ({
        valid: form.checkValidity(),
        value: new FormData(form).get("email"),
      })),
    ).toEqual({ valid: true, value: "person@example.com" });
  });
});
