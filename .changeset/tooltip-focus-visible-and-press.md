---
"@ormo/primitives": minor
---

Open Tooltip on focus only when the trigger matches `:focus-visible` (and not
during overlay focus restoration), cancel pending hover open timers when the
trigger is pressed, and add the `openOnFocus="visible" | "always"` prop and DOM
property on Tooltip Root. Overlay focus restoration now uses a shared
`restoreFocus` helper that passes `{ focusVisible: false }` on pointer-initiated
dismissals.
