---
name: dogubox-content-auditor
description: Audit new or updated tools, guides, SEO metadata, and i18n translations in the dogubox repository (tools.json, guides.json, seo.json, i18n/, build.py). Use when checking dogubox content, missing translation keys, SEO metadata, or validating a new tool or guide before building or merging.
---
# dogubox-content-auditor

Audit `dogubox` tools, guides, SEO metadata, and localization files (`tools.json`, `guides.json`, `seo.json`, `i18n/`) for completeness and consistency before building or merging.

## Steps

1. Inspect `tools.json`, `guides.json`, `seo.json`, `i18n/`, `guides/`, `src/`, and `tools/`.
2. Check that tool/guide IDs and slugs match across `tools.json`, `guides.json`, and `seo.json`.
3. Verify required SEO fields (title, description, canonical/path) have no empty or duplicate values.
4. Check for missing or mismatched keys across all `i18n/` language files.
5. Run `python3 build.py` and `tests/` to confirm the build passes cleanly.
