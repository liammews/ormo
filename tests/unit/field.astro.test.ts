import { experimental_AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";

import InvalidField from "../fixtures/field/Invalid.astro";
import ValidField from "../fixtures/field/Valid.astro";
import FieldControl from "../../src/components/field/Control.astro";
import FieldLabel from "../../src/components/field/Label.astro";
import FieldRoot from "../../src/components/field/Root.astro";
import { findOpeningTag } from "./helpers/astro";

describe("Field markup", () => {
  let container: Awaited<ReturnType<typeof experimental_AstroContainer.create>>;

  beforeAll(async () => {
    container = await experimental_AstroContainer.create();
  });

  it("renders native control semantics and an explicit invalid state", async () => {
    const html = await container.renderToString(InvalidField);
    const root = findOpeningTag(html, "ormo-field", 'id="account-email-field"');
    const label = findOpeningTag(html, "label", "data-ormo-field-label");
    const control = findOpeningTag(html, "input", "data-ormo-field-control");
    const error = findOpeningTag(html, "div", "data-ormo-field-error");

    expect(root).toContain("data-invalid");
    expect(root).not.toContain('name="email"');
    expect(root).not.toMatch(/\srequired(?:\s|>)/);

    expect(label).toContain('for="account-email-field-control"');
    expect(control).toContain('id="account-email-field-control"');
    expect(control).toContain('name="email"');
    expect(control).toContain("required");
    expect(control).toContain('aria-invalid="true"');
    expect(control).toContain(
      'aria-describedby="account-email-help account-email-error"',
    );

    expect(error).toContain('id="account-email-error"');
    expect(error).toContain('role="alert"');
    expect(error).not.toMatch(/\shidden(?:\s|>)/);
  });

  it("keeps validity-specific errors hidden and native disabled state intact", async () => {
    const html = await container.renderToString(ValidField);
    const control = findOpeningTag(html, "input", "data-ormo-field-control");
    const error = findOpeningTag(html, "div", "data-ormo-field-error");

    expect(control).toContain('name="email"');
    expect(control).toContain("disabled");
    expect(control).not.toContain("aria-invalid");
    expect(error).toContain('data-match="valueMissing"');
    expect(error).toMatch(/\shidden(?:\s|>)/);
  });

  it("renders validationBubble and generated-for markers accurately", async () => {
    const defaultHtml = await container.renderToString(ValidField);
    const defaultRoot = findOpeningTag(
      defaultHtml,
      "ormo-field",
      "data-ormo-field-root",
    );
    const defaultLabel = findOpeningTag(
      defaultHtml,
      "label",
      "data-ormo-field-label",
    );

    expect(defaultRoot).not.toContain("data-validation-bubble=");
    expect(defaultLabel).toContain("data-ormo-field-generated-for");

    const customHtml = await container.renderToString(FieldRoot, {
      props: { id: "custom-field", validationBubble: "none" },
    });
    const customRoot = findOpeningTag(
      customHtml,
      "ormo-field",
      'id="custom-field"',
    );
    expect(customRoot).toContain('data-validation-bubble="none"');

    const explicitLabelHtml = await container.renderToString(FieldLabel, {
      props: { for: "authored-id" },
    });
    const explicitLabel = findOpeningTag(
      explicitLabelHtml,
      "label",
      "data-ormo-field-label",
    );
    expect(explicitLabel).toContain('for="authored-id"');
    expect(explicitLabel).not.toContain("data-ormo-field-generated-for");

    const textareaHtml = await container.renderToString(FieldControl, {
      props: { as: "textarea", id: "bio-control", name: "bio", rows: 4 },
    });
    const textarea = findOpeningTag(
      textareaHtml,
      "textarea",
      "data-ormo-field-control",
    );
    expect(textarea).toContain('id="bio-control"');
    expect(textarea).toContain('name="bio"');
    expect(textarea).toContain('rows="4"');

    const fileHtml = await container.renderToString(FieldControl, {
      props: { type: "file", name: "avatar", accept: "image/*" },
    });
    const fileInput = findOpeningTag(
      fileHtml,
      "input",
      "data-ormo-field-control",
    );
    expect(fileInput).toContain('type="file"');
    expect(fileInput).toContain('accept="image/*"');
  });
});
