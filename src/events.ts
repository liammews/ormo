import type { AccordionValueChangeDetail } from "./components/accordion/types";
import type { CheckboxGroupValueChangeDetail } from "./components/checkbox/types";
import type { RadioGroupValueChangeDetail } from "./components/radio/types";
import type { SliderValueChangeDetail } from "./components/slider/types";
import type { TabsValueChangeDetail } from "./components/tabs/types";
import type { ToggleGroupValueChangeDetail } from "./components/toggle-group/types";

export type OrmoValueChangeDetail =
  | AccordionValueChangeDetail
  | CheckboxGroupValueChangeDetail
  | RadioGroupValueChangeDetail
  | SliderValueChangeDetail
  | TabsValueChangeDetail
  | ToggleGroupValueChangeDetail;

export type OrmoValueChangeEvent = CustomEvent<OrmoValueChangeDetail>;

declare global {
  interface GlobalEventHandlersEventMap {
    "ormo:value-change": OrmoValueChangeEvent;
  }
}
