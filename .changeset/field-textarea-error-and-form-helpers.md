---
"@ormo/primitives": minor
---

Allow `type="file"` on `Input`, add `as="textarea"` on `Field.Control`,
auto-populate empty `Field.Error` elements from the control's live
`validationMessage`, add `field.setError(message)`, export `validateFieldset`
and `setFormErrors`, and regenerate colliding IDs when form or list primitives
are cloned in the DOM.
