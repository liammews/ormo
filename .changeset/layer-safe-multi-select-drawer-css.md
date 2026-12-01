---
"@ormo/primitives": patch
---

Let consumer styles in cascade layers, such as Tailwind v4 utilities, style
MultiSelect and Drawer content without `!important`. MultiSelect runtime CSS no
longer resets border, padding, colour, background, overflow or margin on popup
content, and Drawer runtime selectors now use `:where()`.
