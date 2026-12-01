---
"@ormo/primitives": patch
---

Align `OrmoValueChangeDetail` and `OrmoValueChangeEvent` in `src/events.ts` with
every primitive that emits `ormo:value-change`, including `Slider` (`number[]`,
`thumbIndex`, `"input" | "programmatic" | "reset"`) and `ToggleGroup`
(`previousValue`, `"item" | "programmatic" | "member-removed"`).
