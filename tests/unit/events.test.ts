import { describe, expect, it } from "vitest";

import type {
  OrmoValueChangeDetail,
  OrmoValueChangeEvent,
} from "../../src/events";
import type { AccordionValueChangeDetail } from "../../src/components/accordion/types";
import type { CheckboxGroupValueChangeDetail } from "../../src/components/checkbox/types";
import type { RadioGroupValueChangeDetail } from "../../src/components/radio/types";
import type { SliderValueChangeDetail } from "../../src/components/slider/types";
import type { TabsValueChangeDetail } from "../../src/components/tabs/types";
import type { ToggleGroupValueChangeDetail } from "../../src/components/toggle-group/types";

describe("shared value-change event types", () => {
  it("accepts every primitive value-change detail shape", () => {
    const accordion: AccordionValueChangeDetail = { value: "item-1" };
    const tabs: TabsValueChangeDetail = { value: "overview" };
    const checkboxGroup: CheckboxGroupValueChangeDetail = {
      value: ["a"],
      reason: "member",
    };
    const radioGroup: RadioGroupValueChangeDetail = {
      value: "express",
      reason: "programmatic",
    };
    const toggleGroup: ToggleGroupValueChangeDetail = {
      value: ["bold"],
      previousValue: [],
      reason: "item",
    };
    const slider: SliderValueChangeDetail = {
      value: [25, 75],
      previousValue: [20, 75],
      thumbIndex: 0,
      reason: "input",
    };

    const details: OrmoValueChangeDetail[] = [
      accordion,
      tabs,
      checkboxGroup,
      radioGroup,
      toggleGroup,
      slider,
    ];
    const events: OrmoValueChangeEvent[] = details.map(
      (detail) => new CustomEvent("ormo:value-change", { detail }),
    );

    expect(events).toHaveLength(6);
    expect(events[5]?.detail).toEqual(slider);
  });
});
