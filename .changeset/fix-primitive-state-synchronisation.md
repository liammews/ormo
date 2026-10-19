---
"@ormo/primitives": patch
---

Fix Slider disabled-state mutation loops and keep step-rounded values in sync
with native inputs. Preserve individual input restrictions when Number Field
root restrictions change. Respect cancelled form resets in both primitives.
Keep nested Drawer backdrop dismissal local and preserve open state and scroll
locking when a Drawer is reopened before its native close event arrives.
