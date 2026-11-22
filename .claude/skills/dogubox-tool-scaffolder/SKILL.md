---
name: dogubox-tool-scaffolder
description: Scaffold new web utility tools and guides for the dogubox repository following its existing structure (src/, tools/, guides/, tools.json, guides.json, seo.json, i18n/, tests/). Use when adding a new tool, calculator, converter, or guide to dogubox.
---
# dogubox-tool-scaffolder

Design and scaffold complete new tools or guides for `dogubox` so every required metadata, localization, UI, and test file is covered consistently.

## Steps

1. Define the tool slug, category, input/output behavior, and target languages in `i18n/`.
2. Create or register files across `src/` or `tools/`, `tools.json`, `seo.json`, `i18n/`, optional `guides.json`/`guides/`, and `tests/`.
3. Apply responsive mobile-first UI, clear empty/error/validation states, and clean client-side edge-case handling without unrequested external dependencies.
4. Verify with `python3 build.py` and `tests/`.
