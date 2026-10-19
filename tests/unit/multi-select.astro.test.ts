import { experimental_AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import Default from "../fixtures/multi-select/Default.astro";
import Native from "../fixtures/multi-select/Native.astro";

describe("MultiSelect markup", () => {
  let container: Awaited<ReturnType<typeof experimental_AstroContainer.create>>;
  beforeAll(async () => {
    container = await experimental_AstroContainer.create();
  });

  it("renders multiple defaults, listbox semantics and a native form fallback", async () => {
    const html = await container.renderToString(Default);
    expect(html).toContain("<ormo-multi-select");
    expect(html).toMatch(/<select[^>]*multiple[^>]*name="country"/);
    expect(html).toContain('id="country-control"');
    expect(html).toMatch(/<option value="fr" selected[^>]*>France<\/option>/);
    expect(html).toMatch(
      /<option value="gb" selected[^>]*>United Kingdom<\/option>/,
    );
    expect(html).toContain('role="listbox" aria-multiselectable="true"');
    expect(html).not.toContain('role="combobox"');
    expect(html).toMatch(/aria-selected="true"[^>]*data-value="fr"/);
    expect(html).toMatch(/aria-selected="true"[^>]*data-value="gb"/);
    expect(html).toContain('<optgroup label="Europe">');
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('data-text-value="Café © 🚀 ≂̸"');
    expect(html).toContain('data-text-value="France"');
    expect(html).not.toContain('<option value=""');
  });

  it("renders a native multiple select with no custom interface", async () => {
    const html = await container.renderToString(Native);
    expect(html).toMatch(/<select[^>]*multiple/);
    expect(html).toContain("data-ormo-multi-select-native");
    expect(html).toMatch(/<option[^>]*value="fr"[^>]*selected/);
    expect(html).toMatch(/<option[^>]*value="gb"[^>]*selected/);
    expect(html).not.toContain("<ormo-multi-select");
    expect(html).not.toContain("data-ormo-multi-select-trigger");
  });
});
