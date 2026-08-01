# arisfathur.my.id

Personal portfolio and blog for Aris Fathur Rahman. Static site built with
Astro, deployed to Cloudflare Workers.

- **Design spec:** `docs/superpowers/specs/2026-08-01-personal-portfolio-website-design.md`
- **Implementation plan:** `docs/superpowers/plans/2026-08-01-personal-portfolio-website.md`

## Local development

```bash
npm install
npm run dev      # http://localhost:4321 — drafts ARE visible here
npm run build    # production build — drafts are excluded
npm test         # unit tests
npm run check    # TypeScript
```

## Publishing a blog post

1. Create `src/content/blog/<slug>.md`. The filename becomes the URL:
   `/blog/<slug>`.
2. Copy the frontmatter from `handling-retries-in-go.md`.
3. Set `draft: true` while writing. Drafts render in `npm run dev` and are
   excluded from production builds entirely.
4. Remove `draft: true`, commit, push. CI deploys to Cloudflare Workers on
   push to `main`, but only if every check passes.

**The build enforces SEO limits on your content.** A `title` over 60
characters or a `description` outside 50–160 characters fails the build.
These are the limits at which Google truncates your search result, so the
failure is doing you a favour. A `heroImage` without a `heroImageAlt` also
fails the build.

## Replacing the placeholder content

Search the repository for `TODO(owner)`. Every one is a placeholder waiting
for your real details:

```bash
grep -rn "TODO(owner)" src/
```

- `src/data/site.ts` — job title, tagline, email, social URLs, `knowsAbout`
- `src/data/skills.ts` — your skills
- `src/content/projects/` — one file per project
- `src/content/blog/` — delete both example posts once you have your own
- `src/pages/index.astro` — the intro paragraph
- `src/pages/contact.astro` — contact framing

`src/content/experience/` already holds your real roles — add a file per new
role, `order: 1` being most recent, and omit `endDate` for a current one.

`site.ts` carries two separate text fields, deliberately. `tagline` is the
homepage `<h1>`: short, human, no length floor. `metaDescription` is the
search-result snippet and the `Person` structured-data description, and it
must be 50–160 characters — the same floor the build enforces on every other
description, and the tests fail below it.

## Hidden sections

`/projects` and `/blog` are both switched off while their content is still
being written. An empty index page reads worse than none, and a thin page in
the sitemap works against the site. The routes do not build at all, so
nothing is crawlable and no page links to them.

Turn **projects** on:

1. `features.projects: true` in `src/data/site.ts`
2. Rename `src/pages/_projects/` back to `src/pages/projects/`
3. Add your project URLs to `lighthouserc.json`'s `url` list

Turn the **blog** on:

1. `features.blog: true` in `src/data/site.ts`
2. Rename `src/pages/_blog/` back to `src/pages/blog/`
3. Rename `src/pages/_rss.xml.ts` back to `src/pages/rss.xml.ts`
4. Add your post URLs to `lighthouserc.json`'s `url` list

Astro ignores anything in `src/pages` whose name starts with `_`. The nav,
the homepage sections, the 404 recovery links, and the RSS `<link>` in every
page head all read those two flags, so they come back on their own. Content
in `src/content/projects/` and `src/content/blog/` was never touched.

**Note on the example blog post:** `handling-retries-in-go.md` is a
frontmatter template, not your writing. Delete it before turning the blog
back on, or the site publishes an article attributed to you that you did not
write.

**If you delete the example blog post, update `lighthouserc.json`.** Its
`url` list names `/blog/handling-retries-in-go/` explicitly, and Lighthouse
fails on a URL that no longer builds. Replace it with one of your own posts
— the list is deliberately explicit rather than auto-discovered, because
auto-discovery once silently measured only the 404 page. `npm run
verify:html` needs no such edit; it checks whatever pages the build
produced.

## Deployment

The site runs on a Cloudflare Worker named `personal-web`, serving the static
build from `dist/` — see `wrangler.jsonc`. GitHub Actions builds it, runs the
full gate, and deploys only if everything passes. Cloudflare's own Git
integration is deliberately **not** connected: it runs only the build command,
so a commit failing tests or a Lighthouse budget would deploy anyway.

Two repository secrets drive it, under Settings → Secrets and variables →
Actions: `CLOUDFLARE_API_TOKEN` (an "Edit Cloudflare Workers" token scoped to
this account and the `arisfathur.my.id` zone) and `CLOUDFLARE_ACCOUNT_ID`.

The apex is canonical. `www` is a proxied CNAME with a Redirect Rule 301'ing
it to the apex; it has no origin of its own.

Rollback is `npx wrangler rollback`, or one click in the dashboard.

**Google Search Console — required, not optional.** Verify the domain, then
submit `https://arisfathur.my.id/sitemap-index.xml`. A technically sound site
Google has not been told about still takes weeks to appear. Skipping this step
is the single most common reason a new site does not show up.

## What CI enforces

Every pull request runs: TypeScript, unit tests, production build, HTML
verification (canonical tag, OG tags, exactly one `<h1>`, JSON-LD types,
**and zero JavaScript**), internal link checking, and Lighthouse budgets
(Performance ≥ 95, SEO 100, Accessibility ≥ 95, Best Practices ≥ 95).

If a Lighthouse budget fails, fix the regression rather than lowering the
budget — those scores are the SEO goal expressed as a check.

## Deliberately out of scope

Dark mode, blog tag index pages, a CV PDF, per-post OG images, bilingual
content, comments, search, and analytics. Each is cheap to add later; see
§13 of the design spec.
