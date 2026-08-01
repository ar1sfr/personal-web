# arisfathur.my.id

Personal portfolio and blog for Aris Fathur Rahman. Static site built with
Astro, designed for deployment on Cloudflare Pages.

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
4. Remove `draft: true`, commit, push. Cloudflare Pages deploys on push
   to `main`.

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

## Projects section (currently hidden)

`/projects` is switched off while the portfolio pieces are still being
written — an empty index page reads worse than none, and a thin page in the
sitemap works against you. The routes do not build, so nothing is
crawlable, and no page links to them.

To turn it back on:

1. Set `features.projects: true` in `src/data/site.ts`
2. Rename `src/pages/_projects/` back to `src/pages/projects/` — Astro
   ignores any directory in `src/pages` whose name starts with `_`
3. Add your project URLs back to `lighthouserc.json`'s `url` list

The nav, the homepage section, and the 404 page's recovery links all read
that one flag, so they come back on their own. Your project content in
`src/content/projects/` was never touched.

**If you delete the example post or the example project, update
`lighthouserc.json`.** Its `url` list names them explicitly
(`/blog/handling-retries-in-go/` and
`/projects/rate-limited-payment-gateway/`), and Lighthouse fails on a URL
that no longer builds. Replace them with your own paths — the list is
deliberately explicit rather than auto-discovered. `npm run verify:html`
needs no such edit; it checks whatever pages the build produced.

## Deployment setup (one-time)

1. **GitHub:** create a repository and push.
   ```bash
   git remote add origin git@github.com:<you>/personal-website.git
   git push -u origin main
   ```
2. **Cloudflare Pages:** create a project connected to the repository.
   - Build command: `npm run build`
   - Output directory: `dist`
   - Node version: `24`
3. **Domain:** add `arisfathur.my.id` in Cloudflare and point your
   registrar's nameservers at Cloudflare. Add a redirect rule sending
   `www.arisfathur.my.id` to the apex domain — the apex is canonical, and
   serving both dilutes ranking between them.
4. **Google Search Console — required, not optional.** Verify the domain,
   then submit `https://arisfathur.my.id/sitemap-index.xml`. A technically
   sound site Google has not been told about still takes weeks to appear.
   Skipping this step is the single most common reason a new site does not
   show up.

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
