import { describe, expect, it } from "vitest";

import {
  getMultiSelectGroupSsrContext,
  getMultiSelectSsrContext,
  htmlToText,
  renderWithMultiSelectContext,
  renderWithMultiSelectGroupContext,
  multiSelectItemHtmlToText,
  type MultiSelectSsrContext,
} from "../../src/internal/multi-select-ssr-context";

function context(rootId: string): MultiSelectSsrContext {
  return {
    native: false,
    rootId,
    defaultValue: [],
    items: [],
    groupCount: 0,
  };
}

describe("select SSR context", () => {
  it("extracts text with complete named, decimal and hexadecimal entities", () => {
    expect(
      htmlToText(
        "<span>Caf&eacute;</span>&nbsp;&#169; &#x1F680; &NotEqualTilde;",
      ),
    ).toBe("Café © 🚀 ≂̸");
    expect(htmlToText("  Alpha\n <strong> Beta </strong>  Gamma ")).toBe(
      "Alpha Beta Gamma",
    );
  });

  it("excludes ItemIndicator markup from inferred item text", () => {
    expect(
      multiSelectItemHtmlToText(
        'France <span class="indicator" aria-hidden="true" data-ormo-multi-select-item-indicator><svg><path></path></svg></span>',
      ),
    ).toBe("France");
  });

  it("isolates nested select and group contexts across concurrent renders", async () => {
    const seen: Array<Array<string | undefined>> = [];
    await Promise.all(
      ["first", "second"].map((rootId) =>
        renderWithMultiSelectContext(context(rootId), async () => {
          await Promise.resolve();
          return renderWithMultiSelectGroupContext(
            {
              id: `${rootId}-group`,
              labelId: `${rootId}-label`,
              label: rootId,
            },
            async () => {
              seen.push([
                getMultiSelectSsrContext()?.rootId,
                getMultiSelectGroupSsrContext()?.id,
              ]);
              return "";
            },
          );
        }),
      ),
    );

    expect(seen).toEqual(
      expect.arrayContaining([
        ["first", "first-group"],
        ["second", "second-group"],
      ]),
    );
    expect(getMultiSelectSsrContext()).toBeUndefined();
    expect(getMultiSelectGroupSsrContext()).toBeUndefined();
  });
  it("isolates nested roots from an outer group and restores context after failure", async () => {
    await renderWithMultiSelectContext(context("outer"), async () => {
      return renderWithMultiSelectGroupContext(
        { id: "outer-group", labelId: "outer-label", label: "Outer" },
        async () => {
          await expect(
            renderWithMultiSelectContext(context("inner"), async () => {
              expect(getMultiSelectSsrContext()?.rootId).toBe("inner");
              expect(getMultiSelectGroupSsrContext()).toBeUndefined();
              throw new Error("render failed");
            }),
          ).rejects.toThrow("render failed");
          expect(getMultiSelectSsrContext()?.rootId).toBe("outer");
          expect(getMultiSelectGroupSsrContext()?.id).toBe("outer-group");
          return "";
        },
      );
    });
    expect(getMultiSelectSsrContext()).toBeUndefined();
    expect(getMultiSelectGroupSsrContext()).toBeUndefined();
  });
});
