---
name: dogubox-worker-deploy-check
description: Verify dogubox build outputs (build.py) and Cloudflare Workers configuration (wrangler.toml, assets, routing, cache headers) before deployment. Use when checking dogubox build readiness, Workers routing, or Cloudflare deployment issues.
---
# dogubox-worker-deploy-check

Check `dogubox` static build outputs and `wrangler.toml` Cloudflare Workers configuration prior to merging or deploying.

## Steps

1. Review `build.py` and `wrangler.toml` for asset directory mappings, route patterns, redirects, and compatibility flags.
2. Confirm newly added tools, guides, or legal pages are included in the build output and sitemap/SEO manifests.
3. Verify cache headers and content-type handling for static assets, and keep `wrangler.toml` free of plaintext secrets.
4. Run `python3 build.py` and `tests/` before merge.
