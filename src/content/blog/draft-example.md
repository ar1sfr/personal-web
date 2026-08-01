---
title: A Draft That Never Reaches Production
description: This post exists to demonstrate draft handling. It renders in dev and is excluded from production builds entirely.
pubDate: 2026-08-01
draft: true
---

<!-- TODO(owner): delete this file once you understand draft behaviour. -->

Because `draft: true`, no page is generated for this post in a production
build. It cannot be indexed, and it does not appear in the sitemap or the
RSS feed. Run `npm run dev` and it is visible; run `npm run build` and it
is gone.
