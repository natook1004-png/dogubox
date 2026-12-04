# 2026-12-04 Dogubox QR Generator seo.json FAQ Fix

- owner: gemini
- branch: gemini/dogubox-qr-seo-faq-fix-20261204
- root_cause: `seo.json` `tools.qr-generator.faq` used `[q, a]` arrays instead of `{q, a}` objects expected by `build.py` `seo_extras()`, causing PR #238 Cloudflare build failure.
- fix: Updated `seo.json` `faq` to `{q, a}` objects and added `title`, `uses`, `kw`, `rel`.
