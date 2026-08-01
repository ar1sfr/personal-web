# Personal Portfolio Website — Design Spec

- **Date:** 2026-08-01
- **Owner:** Aris Fathur Rahman
- **Domain:** `arisfathur.my.id`
- **Status:** Approved, ready for implementation planning

## 1. Goal

A personal portfolio website that presents Aris Fathur Rahman as a backend / software engineer to recruiters and peers, and hosts a blog for technical articles and experience writeups. The site must be clean, light, and simple, and must be technically optimized so that a search for the owner's name returns this site as the authoritative result.

### Success criteria

Measurable, verified at launch:

1. Site is live at `https://arisfathur.my.id`. The apex domain is canonical; `www` redirects to apex.
2. Lighthouse scores on the homepage and on a blog post: Performance ≥ 95, SEO = 100, Accessibility ≥ 95, Best Practices ≥ 95. Enforced in CI, not measured by hand.
3. Zero client-side JavaScript is shipped on every page.
4. `Person`, `BlogPosting`, and `BreadcrumbList` structured data validate without errors in Google's Rich Results Test.
5. `sitemap-index.xml` lists every published page, and has been submitted to Google Search Console.
6. The build fails on invalid content or a broken internal link.

Out of our direct control, stated honestly: a search for "Aris Fathur Rahman" should return this site within roughly four weeks of indexing. Name searches are low-competition, so this is a realistic expectation — but ranking timing is Google's decision, not a property the implementation can guarantee.

### Non-goals

Ranking on the first page for competitive generic terms such as "backend developer" or "golang engineer". A personal site cannot outrank job boards and established publications for those. Broader reach comes from blog posts targeting specific long-tail technical topics, which is a content strategy rather than an implementation feature.

## 2. Domain note: `.my.id` geo-targeting

`.my.id` is an Indonesian country-code TLD, and Google treats country-code TLDs as geo-targeted. The site will be favored in Indonesian search results and slightly disfavored elsewhere. This targeting cannot be overridden in Search Console the way it can for a generic TLD.

Impact: none on the primary goal (name search — low competition, the site wins regardless). Some effect on international discovery of blog posts.

Mitigation, built in rather than retrofitted: the site's hostname is defined once in `src/data/site.ts` and every absolute URL — canonical tags, structured data, sitemap, RSS — derives from it. Moving to a generic TLD later is a one-line change plus registrar-level redirects, not a rebuild.

## 3. Decisions

Each decision below was made deliberately; the rationale is recorded so it can be revisited on purpose rather than by accident.

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Astro (5.x conventions) | Purpose-built for content sites; ships zero JS by default; typed content collections; first-party sitemap, RSS, and image optimization |
| UI framework | None | The site has no interactive state. A framework would ship a runtime to render static text. Astro allows adding one later per-component. |
| Styling | Plain CSS with custom properties | Six page types is well within hand-written CSS. Astro scopes component styles automatically. Zero extra dependencies. |
| Content authoring | Markdown files in the repo | Commit to publish. No database, no login, no server, no CMS to maintain or secure. |
| Blog post URLs | `/blog/<slug>` | Short, dateless URLs encourage updating evergreen posts. Changing URLs after indexing costs ranking, so this is fixed now. |
| Page structure | Intro, skills, experience, featured projects, and contact all on the homepage | A recruiter sees everything qualifying in one screenful with zero clicks, and keyword relevance concentrates on the URL most likely to rank for the owner's name. |
| Language | English only | Widest recruiter reach including remote roles; half the content to maintain; one canonical URL per page with no `hreflang`. |
| Theme | Light only | As requested. Colors are tokens, so adding dark mode later is one `prefers-color-scheme` block, not a component pass. |
| Fonts | Self-hosted Inter (variable, Latin subset, `woff2`, preloaded) | System fonts render inconsistently across the platforms recruiters use. Self-hosting avoids a third-party connection, which is faster and better for privacy than Google Fonts. |
| OG images | One default image sitewide | Per-post generation adds a rendering dependency and build step for a mostly aesthetic payoff. Deferred. |
| Hosting | Cloudflare Pages | Free, global CDN, builds on git push, free DNS for the domain. |
| Content sourcing | Placeholder files with a worked example per type | Avoids any risk of fabricated work history. The owner fills in real details. |

## 4. Architecture

The site is entirely static. Astro renders all pages to HTML and CSS at build time. There is no server, no database, no API, and no client-side framework. Cloudflare Pages serves the built output from its CDN.

Consequences worth stating: no runtime attack surface, no runtime cost, and nothing that can fail at request time. All error handling is therefore build-time (§9).

```
Markdown + data files
   │  (build time)
   ▼
Zod schema validation ──► fails build on invalid content
   │
   ▼
Typed getCollection() queries in pages
   │
   ▼
Static HTML + CSS in dist/
   │  (git push to main)
   ▼
Cloudflare Pages CDN
```

## 5. Repository structure

```
personal-website/
├── src/
│   ├── content/
│   │   ├── blog/                  # one .md per article
│   │   ├── projects/              # one .md per project
│   │   └── experience/            # one .md per role
│   ├── content.config.ts          # collection schemas
│   ├── data/
│   │   ├── site.ts                # name, domain, tagline, social links
│   │   └── skills.ts              # grouped skill lists
│   ├── layouts/
│   │   ├── BaseLayout.astro       # <html>, <head>, Seo, Header, Footer
│   │   ├── PageLayout.astro       # standard content page
│   │   ├── PostLayout.astro       # blog post
│   │   └── ProjectLayout.astro    # project detail
│   ├── components/
│   │   ├── Seo.astro              # meta, OG, Twitter, canonical, JSON-LD
│   │   ├── Header.astro
│   │   ├── Footer.astro
│   │   ├── PostCard.astro
│   │   ├── ProjectCard.astro
│   │   ├── ExperienceItem.astro
│   │   └── SkillGroup.astro
│   ├── lib/
│   │   ├── posts.ts               # query and filter helpers
│   │   ├── date.ts                # formatting
│   │   ├── seo.ts                 # canonical URL builder
│   │   └── schema.ts              # JSON-LD builders
│   ├── pages/                     # routes, see §7
│   ├── assets/                    # images referenced by content
│   └── styles/global.css          # design tokens + base styles
├── public/
│   ├── fonts/                     # Inter woff2 subset
│   ├── og-default.png
│   ├── robots.txt
│   └── favicon.svg
├── docs/superpowers/specs/        # this document
├── .github/workflows/ci.yml
├── lighthouserc.json
├── astro.config.mjs
├── tsconfig.json
└── package.json
```

Each module has one purpose and a narrow interface. `src/lib/*` holds pure functions with no Astro dependency, which is what makes them unit-testable (§10). Components receive data as props and perform no querying, so a component can be understood without reading the page that renders it.

### Single source of truth

`src/data/site.ts` defines:

```ts
export const site = {
  name: 'Aris Fathur Rahman',
  domain: 'arisfathur.my.id',
  url: 'https://arisfathur.my.id',
  jobTitle: string,        // e.g. 'Backend Engineer'
  tagline: string,         // ≤ 90 chars — homepage <h1> and default meta description
  email: string,
  social: { github: string, linkedin: string },
} as const;
```

`tagline`, `jobTitle`, `email`, and `social` are authored by the owner. The `tagline` length cap exists because it becomes the homepage `<h1>` and feeds the default meta description; it is the highest-leverage SEO text on the site.

Every absolute URL, page title, and structured-data field derives from this file. No hostname or personal detail is hard-coded anywhere else.

## 6. Content model

Three collections, all Markdown with validated frontmatter, loaded via the glob loader.

### Blog

```ts
{
  title:        z.string().max(60),           // SERP title truncation limit
  description:  z.string().min(50).max(160),  // SERP snippet limit
  pubDate:      z.coerce.date(),
  updatedDate:  z.coerce.date().optional(),
  tags:         z.array(z.string()).default([]),
  draft:        z.boolean().default(false),
  heroImage:    image().optional(),
  heroImageAlt: z.string().optional(),
}
```

Refined with a cross-field rule: `heroImageAlt` is required and non-empty whenever `heroImage` is set. An image cannot ship without alt text; the build fails instead.

**The schema enforces SEO hygiene deliberately.** A title over 60 characters is truncated in results; a description outside 50–160 characters is truncated or discarded in favor of text Google selects. Encoding those bounds in the schema means content that would produce a poor search result fails the build rather than publishing quietly. This is the same guarantee as validating a request payload, applied to content discipline — which is where personal blogs typically degrade.

### Projects

```ts
{
  title:       z.string().max(60),
  description: z.string().min(50).max(160),
  stack:       z.array(z.string()).min(1),
  role:        z.string(),
  repoUrl:     z.string().url().optional(),
  liveUrl:     z.string().url().optional(),
  featured:    z.boolean().default(false),
  order:       z.number().default(0),
}
```

Body content is the writeup: problem, approach, outcome. `featured` selects which projects appear on the homepage.

### Experience

```ts
{
  company:   z.string(),
  role:      z.string(),
  startDate: z.coerce.date(),
  endDate:   z.coerce.date().optional(),   // omitted means current role
  location:  z.string(),
  tech:      z.array(z.string()).default([]),
  order:     z.number(),
}
```

Body content is the role's bullet points.

### Skills

`src/data/skills.ts` — grouped label lists, not a collection. Skills are labels; a Markdown file per skill would be ceremony with no payoff.

### Drafts

`draft: true` posts render in `astro dev` for local preview and are excluded from production builds. No page is generated, so they cannot be indexed and cannot appear in the sitemap or RSS feed.

Filtering lives in one helper used by every consumer. Its signature takes the draft policy as an argument rather than reading the environment internally, so it stays a pure function and is unit-testable in both modes:

```ts
getPublishedPosts(entries, { includeDrafts }: { includeDrafts: boolean }): Post[]
```

Callers pass `includeDrafts: import.meta.env.DEV`. The environment is read at the call site, in one place.

### Tags

Tags are stored and displayed as plain labels, not links. Tag index pages are out of scope for this phase (§12); the field existing now means adding `/blog/tags/<tag>` later requires no content migration.

## 7. Routes

| Route | Source | Purpose |
|---|---|---|
| `/` | `pages/index.astro` | Intro, skills, experience, featured projects, contact |
| `/projects` | `pages/projects/index.astro` | All projects, by `order` |
| `/projects/<slug>` | `pages/projects/[...slug].astro` | One project |
| `/blog` | `pages/blog/index.astro` | Published posts, newest first |
| `/blog/<slug>` | `pages/blog/[...slug].astro` | One post |
| `/contact` | `pages/contact.astro` | Contact methods in full |
| `/404` | `pages/404.astro` | Served automatically by Cloudflare Pages |
| `/rss.xml` | `pages/rss.xml.ts` | Feed: title, description, pubDate, link |
| `/sitemap-index.xml` | `@astrojs/sitemap` | Generated at build |
| `/robots.txt` | `public/robots.txt` | Allow all; points at the sitemap |

### Homepage contact section vs. `/contact`

These must not become two versions of the same page — near-duplicate thin pages are an SEO liability. The division is fixed:

- **Homepage contact section:** a brief closing call to action — one sentence plus an email link and social links.
- **`/contact`:** the full page, holding contact methods and guidance on preferred contact route and what to expect. It exists because recruiters navigate looking for it.

URL normalization, to prevent duplicate-content dilution:

- `trailingSlash: 'never'` in `astro.config.mjs`, consistently applied.
- Apex domain is canonical; `www` redirects to apex at Cloudflare.

`robots.txt`:

```
User-agent: *
Allow: /

Sitemap: https://arisfathur.my.id/sitemap-index.xml
```

## 8. SEO layer

A single `Seo.astro` component is rendered by `BaseLayout`, so no page can ship without metadata.

Per page:

- **Absolute canonical URL**, built by `src/lib/seo.ts` from `site.url`.
- **Title and meta description.** Title rules, stated precisely because they interact with the 60-character schema cap in §6:
  - Homepage: `Aris Fathur Rahman — <jobTitle>`
  - Blog posts and projects: the frontmatter `title` **verbatim, with no site-name suffix**. Appending ` — Aris Fathur Rahman` would add 22 characters and push a schema-legal 60-character title past the truncation point, defeating the cap. The post title is the ranking-relevant text and gets the whole budget.
  - Static pages (`/projects`, `/blog`, `/contact`): `<Page> — Aris Fathur Rahman`, where page names are short by construction.
- **Open Graph tags** (`og:title`, `og:description`, `og:type`, `og:url`, `og:image`) and **Twitter card** (`summary_large_image`). These control link previews in Slack, LinkedIn, and WhatsApp — the channels through which recruiters share candidate links.
- **One `<h1>` per page**, correct heading hierarchy, semantic landmarks (`header`, `main`, `nav`, `footer`).
- **Explicit image dimensions** via `astro:assets`, so no layout shift.

### Structured data (JSON-LD)

Built by `src/lib/schema.ts`:

- **`Person`** on the homepage: `name`, `jobTitle`, `url`, `sameAs` (GitHub, LinkedIn), `knowsAbout` (technologies). This is the specific mechanism by which a search for the owner's name resolves to this site as the authoritative result — it tells Google that the scattered profiles are one identity, with this site as the canonical home.
- **`BlogPosting`** on each post: `headline`, `description`, `datePublished`, `dateModified`, `author` referencing the `Person`, `mainEntityOfPage`.
- **`BreadcrumbList`** on project and post pages, producing `arisfathur.my.id › blog › post` in results instead of a raw URL.

### Performance as a ranking input

Zero shipped JavaScript, one preloaded self-hosted font, optimized and correctly-sized images, and no render-blocking resources. Core Web Vitals are a ranking factor; the CI budgets in §10 keep them from regressing.

## 9. Error handling

The site has no runtime, so essentially all failure modes are build-time. This is by design.

| Failure | Handling |
|---|---|
| Malformed or missing frontmatter | Build fails, naming the file and field |
| Title or description outside SEO bounds | Build fails |
| `heroImage` set without `heroImageAlt` | Build fails |
| `heroImage` pointing at a missing file | Build fails (`astro:assets`) |
| Type error in a component or helper | Build fails (`astro check`, TypeScript strict) |
| Broken internal link | CI fails (linkinator over `dist/`) |
| Build failure on `main` | Cloudflare Pages keeps the last successful deployment live and reports the failure. Worst case is a stale site, never a broken one. |
| Visitor hits an unknown URL | Custom `/404` with routes back to homepage and blog |

## 10. Testing

Scaled to what this is. Component and end-to-end tests are deliberately excluded — for static text pages they cost real effort and catch almost nothing that the type checker and schemas do not already catch.

**Unit tests (Vitest) on `src/lib/*` pure functions:**

- `posts.ts` — `getPublishedPosts()` excludes drafts when `includeDrafts: false` and retains them when `true`; sorting is newest-first.
- `date.ts` — display formatting and ISO output.
- `seo.ts` — canonical URLs are absolute, with no doubled slashes, for nested and root routes.
- `schema.ts` — `Person`, `BlogPosting`, and `BreadcrumbList` builders emit all required fields with absolute URLs. These are tested because malformed structured data fails silently: the page looks correct and the rich result never appears.

**Static checks:** `astro check` and TypeScript strict mode.

**Lighthouse CI** (`@lhci/cli`, `staticDistDir: './dist'`) with failing budgets on `/` and a representative blog post: Performance ≥ 95, SEO = 100, Accessibility ≥ 95, Best Practices ≥ 95.

This budget is the mechanism that converts the SEO goal from an intention into an enforced constraint. Adding a heavy image or a render-blocking script fails the pull request instead of quietly costing ranking.

**Link check:** linkinator over `dist/`.

## 11. Deployment and CI

**Deployment:** push to `main` → Cloudflare Pages builds (`npm run build`, output `dist`) and deploys to the CDN.

**CI** — `.github/workflows/ci.yml`, on pull requests and pushes to `main`:

1. Checkout, set up Node 24 with npm cache
2. `npm ci`
3. `astro check`
4. `vitest run`
5. `astro build`
6. `linkinator dist --recurse`
7. `lhci autorun`

## 12. Prerequisites — owner actions

Implementation cannot complete these; they are listed explicitly rather than assumed.

1. Create a GitHub repository and add it as the remote. (The local repository is initialized as of this spec's commit.)
2. Create a Cloudflare account, add `arisfathur.my.id`, and point DNS to Cloudflare at the registrar. Configure the `www` → apex redirect.
3. Connect the GitHub repository to Cloudflare Pages.
4. After the first deploy: verify the domain in Google Search Console and submit `sitemap-index.xml`. A technically sound site that Google has not been told about still takes weeks to index; this step is required, not optional.
5. Author the real content into the generated placeholder files: work history, projects, skills, social links, `jobTitle`, and the `tagline`.

Node v24 is already installed via nvm; no action needed.

## 13. Out of scope for this phase

Deferred deliberately, each cheap to add later because of decisions already made:

- Dark mode — colors are tokens, so this is one `prefers-color-scheme` block
- Blog tag index pages — the `tags` field already exists, so no content migration
- Downloadable CV / résumé PDF
- Per-post generated OG images
- Bilingual English/Indonesian content and `hreflang`
- Comments, full-text search, newsletter signup
- Analytics — Cloudflare Web Analytics is free, cookie-free, and needs no consent banner, making it the natural first addition if wanted

## 14. Design tokens

Concrete values, so implementation carries no ambiguity.

```css
/* Color — light theme only */
--color-bg:        #fcfcfc;
--color-surface:   #ffffff;
--color-text:      #18181b;  /* not pure black: harsh on white */
--color-text-muted:#52525b;
--color-border:    #e4e4e7;
--color-accent:    #2563eb;  /* AA-compliant on --color-bg */
--color-accent-hover: #1d4ed8;

/* Type — Inter variable, 1.25 modular scale */
--font-sans: 'Inter', system-ui, -apple-system, sans-serif;
--fs-sm:   0.875rem;   /* 14px */
--fs-base: 1.0625rem;  /* 17px */
--fs-lg:   1.3125rem;  /* 21px */
--fs-xl:   1.625rem;   /* 26px */
--fs-2xl:  2rem;       /* 32px */
--fs-3xl:  2.5rem;     /* 40px */
--lh-body: 1.65;
--lh-heading: 1.25;

/* Spacing — 4px base */
--space-1: 0.25rem;  --space-2: 0.5rem;   --space-3: 0.75rem;
--space-4: 1rem;     --space-6: 1.5rem;   --space-8: 2rem;
--space-12: 3rem;    --space-16: 4rem;    --space-24: 6rem;

/* Layout */
--width-prose:     68ch;
--width-container: 1080px;
```

Breakpoints: 640px and 1024px, mobile-first.

## 15. Visual design

**Layout: one centered column.** No sidebar. Prose caps at `--width-prose` (roughly the line length where reading speed peaks); card rows cap at `--width-container`. A single column is the correct answer rather than a shortcut — it makes the mobile layout nearly free and removes the most common source of visual noise in personal sites.

- **Header:** name on the left, three links on the right (Projects, Blog, Contact). Not sticky — a static header is lighter and does not consume mobile screen height.
- **Homepage rhythm:** intro → skills → experience → featured projects → contact, with consistent vertical spacing so the page reads as one document rather than stitched-together blocks.
- **Experience:** vertical list — role, company, dates, then bullets. No company logos, which avoids managing image assets and their licensing.
- **Projects:** cards with title, one-line description, stack labels, and repo/demo links.
- **Blog index:** a plain list of date, title, and description. Lists scan faster than cards when the content is text.
- **Footer:** social links and copyright.

**Accessibility, enforced rather than aspirational:** WCAG AA contrast minimums (satisfied by the tokens above), visible `:focus-visible` outlines, a skip-to-content link, semantic landmarks, and schema-required image alt text (§6).

**Motion:** CSS hover transitions only. No scroll-triggered animation — it requires JavaScript and tends to degrade layout stability, which is a ranking input.
