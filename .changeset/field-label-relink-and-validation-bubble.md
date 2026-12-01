---
"@ormo/primitives": minor
---

Add `validationBubble="native" | "none"` on `Field.Root` (and
`OrmoFieldElement.validationBubble`) to suppress the browser's native validation
bubble and focus the first invalid control in DOM order instead, expose the
validation `trigger` (`"blur" | "change" | "programmatic" | "submit"`) in
`FieldValidatorContext` and `ormo:field-state-change`, and relink
server-generated `Field.Label` `for` attributes to native controls that define
their own `id`.
