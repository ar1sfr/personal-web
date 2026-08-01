# Personal Portfolio Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a static portfolio website with a Markdown blog for Aris Fathur Rahman at `arisfathur.my.id`, technically optimized so a search for his name returns this site.

**Architecture:** Astro renders everything to HTML and CSS at build time — no server, no database, no client-side framework, no shipped JavaScript. Content lives as Markdown validated by Zod schemas that fail the build on SEO-invalid frontmatter. Pure functions in `src/lib/` hold all logic and carry the unit tests; `.astro` components only render props. Cloudflare Pages serves the built output.

**Tech Stack:** Astro 7.x, TypeScript (strict), Zod 4 (direct dependency), Vitest, `@astrojs/sitemap`, `@astrojs/rss`, plain CSS with custom properties, Lighthouse CI, linkinator, GitHub Actions, Cloudflare Pages.

**Source spec:** `docs/superpowers/specs/2026-08-01-personal-portfolio-website-design.md`

## Global Constraints

Every task's requirements implicitly include this section. Values are copied verbatim from the spec.

- **Domain:** `arisfathur.my.id`. Site URL `https://arisfathur.my.id`. Apex is canonical; `www` redirects to apex.
- **Zero client-side JavaScript on every page.** Enforced in CI by `scripts/verify-html.mjs` (Task 9), which fails on any `<script>` tag that is not `type="application/ld+json"`.
- **No UI framework.** No React, Vue, or Svelte integration. Astro components only.
- **Plain CSS with custom properties.** No Tailwind, no CSS framework, no preprocessor.
- **Light theme only.** No dark mode, no `prefers-color-scheme` block, no theme toggle.
- **English only.** No i18n, no `hreflang`.
- **`trailingSlash: 'never'`** with `build.format: 'directory'`.
- **Content bounds, enforced by schema:** `title` maximum 60 characters; `description` minimum 50 and maximum 160 characters.
- **Title rules:** homepage `Aris Fathur Rahman — <jobTitle>`; blog posts and projects use the frontmatter `title` verbatim with **no** site-name suffix; static pages use `<Page> — Aris Fathur Rahman`.
- **Blog post URLs:** `/blog/<slug>`. Never date-prefixed.
- **Lighthouse budgets, failing in CI:** Performance ≥ 0.95, SEO = 1.0, Accessibility ≥ 0.95, Best Practices ≥ 0.95.
- **Fonts:** self-hosted Inter variable, Latin subset, `woff2`, preloaded. No Google Fonts, no third-party font connection.
- **OG images:** one default image sitewide. No per-post generation.
- **Tags:** stored and displayed as plain labels. No tag index pages, no tag links.
- **Node:** v24 (already installed via nvm).
- **Accessibility:** WCAG AA contrast, visible `:focus-visible` outlines, skip-to-content link, semantic landmarks.
- **Design tokens:** exact values in Task 7. Do not invent colors or sizes.
- **All personal data comes from `src/data/site.ts`.** No hostname, name, email, or social URL hard-coded anywhere else.
- **Never invent the owner's work history.** Content files ship as worked examples with explicit `TODO` markers; the owner replaces them.

## Two naming deviations from the spec, applied deliberately

The spec's §5 file listing names one module `src/lib/schema.ts` for JSON-LD builders, while §6 also describes content frontmatter schemas. Two different things called "schema" in one `src/lib/` directory is a bug waiting to happen, so this plan splits them:

- `src/lib/content-schemas.ts` — Zod schemas validating Markdown frontmatter
- `src/lib/jsonld.ts` — JSON-LD structured-data builders

Everything else follows the spec's structure exactly.

## File Structure

| File | Responsibility |
|---|---|
| `astro.config.mjs` | Site URL, trailing slash, sitemap integration |
| `tsconfig.json` | TypeScript strict mode |
| `vitest.config.ts` | Vitest via Astro's `getViteConfig` so `astro:*` imports resolve in tests |
| `src/data/site.ts` | Single source of truth: name, domain, URL, jobTitle, tagline, email, socials |
| `src/data/skills.ts` | Grouped skill labels |
| `src/lib/seo.ts` | Canonical URL construction |
| `src/lib/date.ts` | Date formatting (display and ISO) |
| `src/lib/content-schemas.ts` | Zod frontmatter schemas for all three collections |
| `src/lib/posts.ts` | Post querying: draft filtering and sorting |
| `src/lib/jsonld.ts` | `Person`, `BlogPosting`, `BreadcrumbList` builders |
| `src/content.config.ts` | Wires collections to loaders and schemas |
| `src/content/{blog,projects,experience}/*.md` | Content |
| `src/styles/global.css` | Design tokens, base styles, `@font-face` |
| `src/layouts/BaseLayout.astro` | `<html>`, `<head>`, skip link, header, footer |
| `src/layouts/{PageLayout,PostLayout,ProjectLayout}.astro` | Per-type page shells |
| `src/components/Seo.astro` | Meta, OG, Twitter, canonical, JSON-LD |
| `src/components/{Header,Footer,PostCard,ProjectCard,ExperienceItem,SkillGroup}.astro` | Presentational only, props in |
| `src/pages/**` | Routes |
| `scripts/verify-html.mjs` | Post-build assertions on built HTML (zero-JS, head tags, JSON-LD, single h1) |
| `scripts/make-og.mjs` | Generates `public/og-default.png` deterministically via sharp |
| `lighthouserc.json` | Lighthouse CI budgets |
| `.github/workflows/ci.yml` | check → test → build → verify → links → Lighthouse |

Logic lives in `src/lib/*` as pure functions and no Astro imports at all — they import `z` from the `zod` package directly, which is what makes them unit-testable. Components receive data as props and never query collections, so a component can be understood without reading its caller.

---

### Task 1: Project scaffold, configuration, and site data

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`
- Create: `src/data/site.ts`
- Test: `tests/site.test.ts`

**Interfaces:**
- Consumes: nothing (first task)
- Produces: `site` object from `src/data/site.ts` with exact shape:
  ```ts
  {
    readonly name: 'Aris Fathur Rahman'
    readonly domain: 'arisfathur.my.id'
    readonly url: 'https://arisfathur.my.id'
    readonly jobTitle: string
    readonly tagline: string
    readonly email: string
    readonly social: { readonly github: string; readonly linkedin: string }
    readonly knowsAbout: readonly string[]
  }
  ```
  Every later task imports this rather than hard-coding any value.

- [ ] **Step 1: Scaffold the Astro project into the existing directory**

The repository already exists with `docs/` and `.gitignore` committed. Scaffold in place:

```bash
npm create astro@latest . -- --template minimal --no-install --no-git --typescript strict --skip-houston
npm install
npm install @astrojs/sitemap @astrojs/rss zod
npm install -D vitest @lhci/cli linkinator @fontsource-variable/inter @astrojs/check typescript
```

`zod` is installed directly and pinned to the same major Astro depends on
(`^4`), so npm resolves both to one copy. Astro deprecated re-exporting `z`
from `astro:content`, and that re-export is a value-only binding — using it
for a type (`z.ZodTypeAny`) fails type checking outright.

`@astrojs/check` and `typescript` are what make `npm run check` executable;
without them the script exists but cannot run, and Task 14's CI depends on it.

If the scaffolder refuses because the directory is non-empty, answer its prompt to continue — it preserves existing files.

- [ ] **Step 2: Configure Astro**

Replace `astro.config.mjs`:

```js
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { site } from './src/data/site';

export default defineConfig({
  site: site.url,
  trailingSlash: 'never',
  build: { format: 'directory' },
  integrations: [sitemap()],
});
```

The hostname is imported, not repeated. `astro.config`'s `site` generates
absolute URLs in the **sitemap and RSS feed**, while `site.ts`'s `url`
generates **canonical tags and structured data** — if those two ever
disagree, the sitemap advertises one hostname while canonical tags claim
another, and nothing in the browser looks wrong. Importing makes divergence
impossible and keeps the spec's promise that changing domains is a one-line
edit.

This import resolves against `src/data/site.ts`, created in Step 7. Nothing
runs Astro before Step 9, so the ordering is fine.

- [ ] **Step 3: Configure Vitest through Astro**

Create `vitest.config.ts`. `getViteConfig` makes Astro's virtual `astro:*` modules resolvable in tests, which later tasks rely on:

```ts
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
```

- [ ] **Step 4: Add npm scripts**

Merge into `package.json` `"scripts"`:

```json
{
  "dev": "astro dev",
  "build": "astro build",
  "preview": "astro preview",
  "check": "astro check",
  "test": "vitest run",
  "verify:html": "node scripts/verify-html.mjs",
  "og": "node scripts/make-og.mjs"
}
```

- [ ] **Step 5: Write the failing test for site data invariants**

These invariants are not decoration — `canonicalUrl()` in Task 2 produces broken canonical tags if any of them is violated, and a broken canonical tag is invisible in the browser.

Create `tests/site.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { site } from '../src/data/site';

describe('site data', () => {
  it('uses https', () => {
    expect(site.url.startsWith('https://')).toBe(true);
  });

  it('has no trailing slash on url', () => {
    expect(site.url.endsWith('/')).toBe(false);
  });

  it('url and domain agree', () => {
    expect(site.url).toBe(`https://${site.domain}`);
  });

  it('tagline fits the 90-character cap', () => {
    expect(site.tagline.length).toBeGreaterThan(0);
    expect(site.tagline.length).toBeLessThanOrEqual(90);
  });

  it('social links are absolute urls', () => {
    expect(site.social.github).toMatch(/^https:\/\//);
    expect(site.social.linkedin).toMatch(/^https:\/\//);
  });
});
```

- [ ] **Step 6: Run the test to verify it fails**

Run: `npx vitest run tests/site.test.ts`
Expected: FAIL — cannot resolve `../src/data/site`.

- [ ] **Step 7: Create the site data module**

Create `src/data/site.ts`. The `TODO` markers are intentional and are the owner's to replace — do not invent values for them:

```ts
export const site = {
  name: 'Aris Fathur Rahman',
  domain: 'arisfathur.my.id',
  url: 'https://arisfathur.my.id',

  // TODO(owner): your job title, e.g. 'Backend Engineer'
  jobTitle: 'Backend Engineer',

  // TODO(owner): one line, max 90 chars. Becomes the homepage <h1> and the
  // default meta description — the highest-leverage SEO text on the site.
  tagline: 'Backend engineer building reliable services in Go.',

  // TODO(owner): replace with your real contact address
  email: 'fathur.fathur7@gmail.com',

  social: {
    // TODO(owner): replace with your real profile URLs
    github: 'https://github.com/arisfathur',
    linkedin: 'https://www.linkedin.com/in/arisfathur',
  },

  // TODO(owner): technologies you want associated with your name in search.
  // Feeds the Person structured data's knowsAbout field.
  knowsAbout: ['Go', 'TypeScript', 'PostgreSQL', 'Docker', 'REST APIs'],
} as const;
```

- [ ] **Step 8: Run the test to verify it passes**

Run: `npx vitest run tests/site.test.ts`
Expected: PASS — 5 tests.

- [ ] **Step 9: Verify the project builds**

Run: `npm run build`
Expected: build succeeds. A "no pages" warning is fine at this stage.

- [ ] **Step 10: Commit**

```bash
git add package.json package-lock.json astro.config.mjs tsconfig.json vitest.config.ts src/data/site.ts tests/site.test.ts
git commit -m "feat: scaffold Astro project with site data and test setup"
```

---

### Task 2: URL and date helpers

**Files:**
- Create: `src/lib/seo.ts`, `src/lib/date.ts`
- Test: `tests/seo.test.ts`, `tests/date.test.ts`

**Interfaces:**
- Consumes: `site` from `src/data/site.ts`
- Produces:
  ```ts
  // src/lib/seo.ts
  export function canonicalUrl(pathname: string): string
  // src/lib/date.ts
  export function formatDate(date: Date): string   // 'August 1, 2026'
  export function toISODate(date: Date): string    // '2026-08-01'
  ```

- [ ] **Step 1: Write the failing tests for canonical URLs**

Create `tests/seo.test.ts`. The root case is deliberately different: the homepage canonical keeps its slash, every other path has none.

```ts
import { describe, expect, it } from 'vitest';
import { canonicalUrl } from '../src/lib/seo';

describe('canonicalUrl', () => {
  it('returns the root with a single trailing slash', () => {
    expect(canonicalUrl('/')).toBe('https://arisfathur.my.id/');
  });

  it('builds a nested path without a trailing slash', () => {
    expect(canonicalUrl('/blog/hello-world')).toBe('https://arisfathur.my.id/blog/hello-world');
  });

  it('strips a trailing slash from a non-root path', () => {
    expect(canonicalUrl('/blog/')).toBe('https://arisfathur.my.id/blog');
  });

  it('adds a missing leading slash', () => {
    expect(canonicalUrl('blog')).toBe('https://arisfathur.my.id/blog');
  });

  it('never produces a doubled slash', () => {
    expect(canonicalUrl('//blog//hello//')).not.toMatch(/[^:]\/\//);
  });

  it('is idempotent when given an already-absolute url', () => {
    expect(canonicalUrl('https://arisfathur.my.id/blog')).toBe('https://arisfathur.my.id/blog');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/seo.test.ts`
Expected: FAIL — cannot resolve `../src/lib/seo`.

- [ ] **Step 3: Implement the canonical URL builder**

Create `src/lib/seo.ts`:

```ts
import { site } from '../data/site';

/**
 * Build the absolute canonical URL for a page.
 * Root is `<url>/`; every other path has no trailing slash, matching
 * astro.config.mjs `trailingSlash: 'never'`.
 */
export function canonicalUrl(pathname: string): string {
  if (pathname.startsWith(site.url)) {
    pathname = pathname.slice(site.url.length);
  }

  const collapsed = pathname.replace(/\/{2,}/g, '/');
  const withLeading = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  const trimmed = withLeading.replace(/\/+$/, '');

  return trimmed === '' ? `${site.url}/` : `${site.url}${trimmed}`;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/seo.test.ts`
Expected: PASS — 6 tests.

- [ ] **Step 5: Write the failing tests for date helpers**

Create `tests/date.test.ts`. Both helpers pin the timezone to UTC so output does not vary with the machine that runs the build:

```ts
import { describe, expect, it } from 'vitest';
import { formatDate, toISODate } from '../src/lib/date';

describe('formatDate', () => {
  it('formats a date for display', () => {
    expect(formatDate(new Date('2026-08-01T00:00:00Z'))).toBe('August 1, 2026');
  });

  it('does not shift the day across timezones', () => {
    expect(formatDate(new Date('2026-01-01T00:30:00Z'))).toBe('January 1, 2026');
  });
});

describe('toISODate', () => {
  it('returns a date-only ISO string', () => {
    expect(toISODate(new Date('2026-08-01T13:45:12Z'))).toBe('2026-08-01');
  });
});
```

- [ ] **Step 6: Run the tests to verify they fail**

Run: `npx vitest run tests/date.test.ts`
Expected: FAIL — cannot resolve `../src/lib/date`.

- [ ] **Step 7: Implement the date helpers**

Create `src/lib/date.ts`:

```ts
const displayFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

/** Human-readable date, e.g. 'August 1, 2026'. */
export function formatDate(date: Date): string {
  return displayFormatter.format(date);
}

/** Date-only ISO string for <time datetime> and structured data. */
export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
```

- [ ] **Step 8: Run the tests to verify they pass**

Run: `npx vitest run tests/date.test.ts`
Expected: PASS — 3 tests.

- [ ] **Step 9: Commit**

```bash
git add src/lib/seo.ts src/lib/date.ts tests/seo.test.ts tests/date.test.ts
git commit -m "feat: add canonical URL and date helpers"
```

---

### Task 3: Content frontmatter schemas

**Files:**
- Create: `src/lib/content-schemas.ts`
- Test: `tests/content-schemas.test.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks
- Produces:
  ```ts
  type ImageFn = () => z.ZodTypeAny
  export function blogSchema(image: ImageFn): z.ZodTypeAny
  export function projectSchema(): z.ZodTypeAny
  export function experienceSchema(): z.ZodTypeAny
  ```
  Each is a factory rather than a bare schema so `image()` can be injected — real by Astro at build time, stubbed in tests. Task 4 wires these into `defineCollection`.

- [ ] **Step 1: Write the failing tests for the blog schema**

Create `tests/content-schemas.test.ts`. These tests encode the SEO bounds; they are the reason invalid content cannot reach production.

```ts
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { blogSchema, experienceSchema, projectSchema } from '../src/lib/content-schemas';

const image = () => z.string();
const blog = blogSchema(image);

const validPost = {
  title: 'Handling Retries in Go Without Melting Your Database',
  description:
    'A practical look at exponential backoff, jitter, and why naive retry loops turn a brief outage into a sustained one.',
  pubDate: '2026-08-01',
};

describe('blogSchema', () => {
  it('accepts a valid post', () => {
    expect(blog.safeParse(validPost).success).toBe(true);
  });

  // Boundary pairs. Each bound needs BOTH sides: a reject-past-limit test
  // alone would still pass against `.max(59)`, because a 61-character title
  // is rejected either way. The accept-at-limit case is what pins the number.

  it('accepts a title of exactly 60 characters', () => {
    expect(blog.safeParse({ ...validPost, title: 'x'.repeat(60) }).success).toBe(true);
  });

  it('rejects a title of 61 characters', () => {
    expect(blog.safeParse({ ...validPost, title: 'x'.repeat(61) }).success).toBe(false);
  });

  it('accepts a description of exactly 50 characters', () => {
    expect(blog.safeParse({ ...validPost, description: 'x'.repeat(50) }).success).toBe(true);
  });

  it('rejects a description of 49 characters', () => {
    expect(blog.safeParse({ ...validPost, description: 'x'.repeat(49) }).success).toBe(false);
  });

  it('accepts a description of exactly 160 characters', () => {
    expect(blog.safeParse({ ...validPost, description: 'x'.repeat(160) }).success).toBe(true);
  });

  it('rejects a description of 161 characters', () => {
    expect(blog.safeParse({ ...validPost, description: 'x'.repeat(161) }).success).toBe(false);
  });

  it('requires pubDate', () => {
    const { pubDate, ...withoutDate } = validPost;
    expect(blog.safeParse(withoutDate).success).toBe(false);
  });

  it('coerces pubDate to a Date', () => {
    const result = blog.safeParse(validPost);
    expect(result.success && result.data.pubDate instanceof Date).toBe(true);
  });

  it('defaults draft to false and tags to an empty array', () => {
    const result = blog.safeParse(validPost);
    expect(result.success && result.data.draft).toBe(false);
    expect(result.success && result.data.tags).toEqual([]);
  });

  it('rejects heroImage without heroImageAlt', () => {
    const result = blog.safeParse({ ...validPost, heroImage: './cover.png' });
    expect(result.success).toBe(false);
  });

  it('rejects heroImage with an empty heroImageAlt', () => {
    const result = blog.safeParse({ ...validPost, heroImage: './cover.png', heroImageAlt: '' });
    expect(result.success).toBe(false);
  });

  // Without this case the `.trim()` in the refine is untested — deleting it
  // would let whitespace-only alt text ship and no test would notice.
  it('rejects heroImage with a whitespace-only heroImageAlt', () => {
    const result = blog.safeParse({ ...validPost, heroImage: './cover.png', heroImageAlt: '   ' });
    expect(result.success).toBe(false);
  });

  it('accepts heroImage with heroImageAlt', () => {
    const result = blog.safeParse({
      ...validPost,
      heroImage: './cover.png',
      heroImageAlt: 'A latency graph flattening after backoff is added',
    });
    expect(result.success).toBe(true);
  });
});

describe('projectSchema', () => {
  const project = projectSchema();
  const validProject = {
    title: 'Rate-Limited Payment Gateway',
    description:
      'A payment gateway that survives traffic spikes by shedding load predictably instead of failing in unpredictable ways.',
    stack: ['Go', 'PostgreSQL'],
    role: 'Backend engineer',
  };

  it('accepts a valid project', () => {
    expect(project.safeParse(validProject).success).toBe(true);
  });

  it('requires at least one stack entry', () => {
    expect(project.safeParse({ ...validProject, stack: [] }).success).toBe(false);
  });

  it('rejects a non-url repoUrl', () => {
    expect(project.safeParse({ ...validProject, repoUrl: 'not-a-url' }).success).toBe(false);
  });

  it('defaults featured to false and order to 0', () => {
    const result = project.safeParse(validProject);
    expect(result.success && result.data.featured).toBe(false);
    expect(result.success && result.data.order).toBe(0);
  });
});

describe('experienceSchema', () => {
  const experience = experienceSchema();
  const validRole = {
    company: 'Example Company',
    role: 'Backend Engineer',
    startDate: '2024-01-01',
    location: 'Jakarta, Indonesia',
    order: 1,
  };

  it('accepts a role with no endDate as current', () => {
    const result = experience.safeParse(validRole);
    expect(result.success && result.data.endDate).toBeUndefined();
  });

  it('requires order', () => {
    const { order, ...withoutOrder } = validRole;
    expect(experience.safeParse(withoutOrder).success).toBe(false);
  });

  it('defaults tech to an empty array', () => {
    const result = experience.safeParse(validRole);
    expect(result.success && result.data.tech).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/content-schemas.test.ts`
Expected: FAIL — cannot resolve `../src/lib/content-schemas`.

- [ ] **Step 3: Implement the schemas**

Create `src/lib/content-schemas.ts`:

```ts
import { z } from 'zod';

type ImageFn = () => z.ZodTypeAny;

/**
 * Blog frontmatter.
 *
 * The title and description bounds are SEO limits, not style preferences:
 * a title over 60 characters is truncated in search results, and a
 * description outside 50-160 characters is truncated or replaced by text
 * Google chooses. Encoding them here means bad search results fail the
 * build instead of shipping silently.
 */
export function blogSchema(image: ImageFn) {
  return z
    .object({
      title: z.string().max(60),
      description: z.string().min(50).max(160),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      tags: z.array(z.string()).default([]),
      draft: z.boolean().default(false),
      heroImage: image().optional(),
      heroImageAlt: z.string().optional(),
    })
    .refine((data) => !data.heroImage || (data.heroImageAlt?.trim().length ?? 0) > 0, {
      message: 'heroImageAlt is required and must be non-empty when heroImage is set',
      path: ['heroImageAlt'],
    });
}

export function projectSchema() {
  return z.object({
    title: z.string().max(60),
    description: z.string().min(50).max(160),
    stack: z.array(z.string()).min(1),
    role: z.string(),
    repoUrl: z.string().url().optional(),
    liveUrl: z.string().url().optional(),
    featured: z.boolean().default(false),
    order: z.number().default(0),
  });
}

export function experienceSchema() {
  return z.object({
    company: z.string(),
    role: z.string(),
    startDate: z.coerce.date(),
    endDate: z.coerce.date().optional(),
    location: z.string(),
    tech: z.array(z.string()).default([]),
    order: z.number(),
  });
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/content-schemas.test.ts`
Expected: PASS — 17 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/content-schemas.ts tests/content-schemas.test.ts
git commit -m "feat: add content frontmatter schemas enforcing SEO bounds"
```

---

### Task 4: Wire content collections and add worked-example content

**Files:**
- Create: `src/content.config.ts`
- Create: `src/content/blog/handling-retries-in-go.md`
- Create: `src/content/blog/draft-example.md`
- Create: `src/content/projects/rate-limited-payment-gateway.md`
- Create: `src/content/experience/01-example-company.md`
- Create: `src/data/skills.ts`

**Interfaces:**
- Consumes: `blogSchema`, `projectSchema`, `experienceSchema` from Task 3
- Produces: collections named `blog`, `projects`, `experience`, queryable via `getCollection('blog')`. Entry `id` is the filename without extension and is the URL slug. Also `skillGroups` from `src/data/skills.ts`:
  ```ts
  export const skillGroups: readonly { name: string; items: readonly string[] }[]
  ```

- [ ] **Step 1: Wire the collections**

Create `src/content.config.ts`:

```ts
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { blogSchema, experienceSchema, projectSchema } from './lib/content-schemas';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: ({ image }) => blogSchema(image),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: projectSchema(),
});

const experience = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/experience' }),
  schema: experienceSchema(),
});

export const collections = { blog, projects, experience };
```

- [ ] **Step 2: Add the worked blog post**

Create `src/content/blog/handling-retries-in-go.md`. This is a complete, schema-valid example the owner can copy — the description is 118 characters, inside the 50–160 bound:

```markdown
---
title: Handling Retries in Go Without Melting Your Database
description: A practical look at exponential backoff, jitter, and why naive retry loops turn a brief outage into a sustained one.
pubDate: 2026-08-01
tags: ['go', 'reliability']
draft: false
---

<!-- TODO(owner): replace this entire file with your first real post. It is
     here as a worked example of valid frontmatter. Keep the field shape. -->

A retry loop without backoff is a load generator pointed at your own
database. When a dependency slows down, every caller retries at once, and
the retries arrive faster than the original traffic did.

## What goes wrong

Fixed-interval retries synchronise. Every client that failed at the same
moment retries at the same moment.

## Adding jitter

Randomising the delay spreads the retries out, which is the entire point.

## What to measure

Track retry count as a first-class metric. If it climbs while latency is
flat, something is retrying that should be failing fast.
```

- [ ] **Step 3: Add a draft example**

Create `src/content/blog/draft-example.md`. It demonstrates that drafts render in `astro dev` and vanish from production builds:

```markdown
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
```

- [ ] **Step 4: Add the worked project**

Create `src/content/projects/rate-limited-payment-gateway.md`:

```markdown
---
title: Rate-Limited Payment Gateway
description: A payment gateway that survives traffic spikes by shedding load predictably instead of failing in unpredictable ways.
stack: ['Go', 'PostgreSQL', 'Redis']
role: Backend engineer
repoUrl: https://github.com/arisfathur/example
featured: true
order: 1
---

<!-- TODO(owner): replace with a real project. Keep the three-part shape
     below — it is what makes a project page persuasive rather than a
     feature list. -->

## Problem

Traffic arrived in bursts far above the sustained average, and the gateway
failed in whichever way the bottleneck happened to surface first.

## Approach

A token-bucket limiter at the edge, with per-merchant buckets so one
merchant's burst could not consume another's capacity.

## Outcome

Load shedding became predictable and observable, which made capacity
planning a calculation rather than a guess.
```

- [ ] **Step 5: Add the worked experience entry**

Create `src/content/experience/01-example-company.md`. Omitting `endDate` marks the role as current:

```markdown
---
company: Example Company
role: Backend Engineer
startDate: 2024-01-01
location: Jakarta, Indonesia
tech: ['Go', 'PostgreSQL', 'Docker']
order: 1
---

<!-- TODO(owner): replace with your real roles, one file per role. Use
     `order` to control display sequence (1 = most recent). Omit endDate
     for your current role. -->

- Built and maintained backend services handling production traffic.
- Reduced p99 latency on the checkout path by profiling and removing a
  redundant database round trip.
- Introduced structured logging, which cut median incident diagnosis time.
```

- [ ] **Step 6: Add skills data**

Create `src/data/skills.ts`:

```ts
export const skillGroups = [
  // TODO(owner): replace all of these with your real skills.
  { name: 'Languages', items: ['Go', 'TypeScript', 'SQL'] },
  { name: 'Data', items: ['PostgreSQL', 'Redis'] },
  { name: 'Infrastructure', items: ['Docker', 'Kubernetes', 'GitHub Actions'] },
  { name: 'Practices', items: ['REST API design', 'Testing', 'Observability'] },
] as const satisfies readonly { name: string; items: readonly string[] }[];
```

- [ ] **Step 7: Verify the collections load and validate**

Run: `npm run build`
Expected: build succeeds with no content errors. Astro reports the synced collections.

- [ ] **Step 8: Verify the schema actually rejects bad content**

This proves the guarantee rather than assuming it. The content files are not
committed until Step 9, so restore from a copy rather than from git:

```bash
cp src/content/blog/handling-retries-in-go.md /tmp/post-backup.md
sed -i '' 's/^description: A practical look.*/description: Too short./' src/content/blog/handling-retries-in-go.md
npm run build
```

Expected: build FAILS, naming `handling-retries-in-go.md` and the `description` field.

Now restore and confirm the failure was caused only by the edit:

```bash
cp /tmp/post-backup.md src/content/blog/handling-retries-in-go.md
rm /tmp/post-backup.md
npm run build
```

Expected: build succeeds. Do not continue until it does.

- [ ] **Step 9: Commit**

```bash
git add src/content.config.ts src/content src/data/skills.ts
git commit -m "feat: wire content collections with worked example content"
```

---

### Task 5: Post query helpers

**Files:**
- Create: `src/lib/posts.ts`
- Test: `tests/posts.test.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks (deliberately decoupled from `astro:content` types so it stays pure)
- Produces:
  ```ts
  export type PostLike = { id: string; data: { pubDate: Date; draft: boolean } }
  export function getPublishedPosts<T extends PostLike>(
    entries: T[],
    options: { includeDrafts: boolean },
  ): T[]
  ```
  Callers pass `includeDrafts: import.meta.env.DEV`. The environment is read at the call site, in one place, which is what keeps this function testable in both modes.

- [ ] **Step 1: Write the failing tests**

Create `tests/posts.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { getPublishedPosts, type PostLike } from '../src/lib/posts';

const post = (id: string, pubDate: string, draft = false): PostLike => ({
  id,
  data: { pubDate: new Date(pubDate), draft },
});

const entries = [
  post('older', '2026-01-01'),
  post('newest', '2026-08-01'),
  post('a-draft', '2026-12-01', true),
  post('middle', '2026-05-01'),
];

describe('getPublishedPosts', () => {
  it('excludes drafts when includeDrafts is false', () => {
    const result = getPublishedPosts(entries, { includeDrafts: false });
    expect(result.map((p) => p.id)).toEqual(['newest', 'middle', 'older']);
  });

  it('includes drafts when includeDrafts is true', () => {
    const result = getPublishedPosts(entries, { includeDrafts: true });
    expect(result.map((p) => p.id)).toEqual(['a-draft', 'newest', 'middle', 'older']);
  });

  it('sorts newest first', () => {
    const result = getPublishedPosts(entries, { includeDrafts: false });
    const dates = result.map((p) => p.data.pubDate.getTime());
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
  });

  it('does not mutate the input array', () => {
    const input = [...entries];
    getPublishedPosts(input, { includeDrafts: false });
    expect(input.map((p) => p.id)).toEqual(['older', 'newest', 'a-draft', 'middle']);
  });

  it('returns an empty array for no entries', () => {
    expect(getPublishedPosts([], { includeDrafts: false })).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/posts.test.ts`
Expected: FAIL — cannot resolve `../src/lib/posts`.

- [ ] **Step 3: Implement the helper**

Create `src/lib/posts.ts`:

```ts
export type PostLike = {
  id: string;
  data: { pubDate: Date; draft: boolean };
};

/**
 * Filter and sort posts for display.
 *
 * `includeDrafts` is a parameter rather than an environment read so this
 * stays a pure function. Callers pass `import.meta.env.DEV`.
 */
export function getPublishedPosts<T extends PostLike>(
  entries: T[],
  options: { includeDrafts: boolean },
): T[] {
  return entries
    .filter((entry) => options.includeDrafts || !entry.data.draft)
    .slice()
    .sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/posts.test.ts`
Expected: PASS — 5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/posts.ts tests/posts.test.ts
git commit -m "feat: add post filtering and sorting helper"
```

---

### Task 6: JSON-LD structured data builders

**Files:**
- Create: `src/lib/jsonld.ts`
- Test: `tests/jsonld.test.ts`

**Interfaces:**
- Consumes: `site` (Task 1), `canonicalUrl` (Task 2), `toISODate` (Task 2)
- Produces:
  ```ts
  export function personSchema(): Record<string, unknown>
  export function blogPostingSchema(input: {
    title: string; description: string; slug: string;
    pubDate: Date; updatedDate?: Date;
  }): Record<string, unknown>
  export function breadcrumbSchema(
    items: { name: string; path: string }[],
  ): Record<string, unknown>
  ```

These are unit-tested because malformed structured data **fails silently** — the page looks perfect, and the rich result simply never appears. There is no error to notice.

- [ ] **Step 1: Write the failing tests**

Create `tests/jsonld.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { blogPostingSchema, breadcrumbSchema, personSchema } from '../src/lib/jsonld';
import { site } from '../src/data/site';

describe('personSchema', () => {
  const person = personSchema();

  it('declares the schema.org context and Person type', () => {
    expect(person['@context']).toBe('https://schema.org');
    expect(person['@type']).toBe('Person');
  });

  it('carries the owner name and job title', () => {
    expect(person.name).toBe(site.name);
    expect(person.jobTitle).toBe(site.jobTitle);
  });

  it('uses an absolute url', () => {
    expect(person.url).toBe('https://arisfathur.my.id/');
  });

  it('links both profiles via sameAs', () => {
    expect(person.sameAs).toEqual([site.social.github, site.social.linkedin]);
  });

  it('includes knowsAbout entries', () => {
    expect(Array.isArray(person.knowsAbout)).toBe(true);
    expect((person.knowsAbout as string[]).length).toBeGreaterThan(0);
  });
});

describe('blogPostingSchema', () => {
  const input = {
    title: 'Handling Retries in Go',
    description: 'Backoff, jitter, and why naive retries make outages worse.',
    slug: 'handling-retries-in-go',
    pubDate: new Date('2026-08-01T00:00:00Z'),
  };

  it('declares the BlogPosting type', () => {
    expect(blogPostingSchema(input)['@type']).toBe('BlogPosting');
  });

  it('uses the absolute canonical post url', () => {
    expect(blogPostingSchema(input).url).toBe('https://arisfathur.my.id/blog/handling-retries-in-go');
  });

  it('sets datePublished from pubDate', () => {
    expect(blogPostingSchema(input).datePublished).toBe('2026-08-01');
  });

  it('falls back to pubDate for dateModified when updatedDate is absent', () => {
    expect(blogPostingSchema(input).dateModified).toBe('2026-08-01');
  });

  it('prefers updatedDate for dateModified when present', () => {
    const result = blogPostingSchema({ ...input, updatedDate: new Date('2026-09-15T00:00:00Z') });
    expect(result.dateModified).toBe('2026-09-15');
  });

  it('references the author by name', () => {
    const author = blogPostingSchema(input).author as Record<string, unknown>;
    expect(author['@type']).toBe('Person');
    expect(author.name).toBe(site.name);
  });

  it('sets mainEntityOfPage to the post url', () => {
    const main = blogPostingSchema(input).mainEntityOfPage as Record<string, unknown>;
    expect(main['@id']).toBe('https://arisfathur.my.id/blog/handling-retries-in-go');
  });
});

describe('breadcrumbSchema', () => {
  const crumbs = breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Blog', path: '/blog' },
    { name: 'Handling Retries in Go', path: '/blog/handling-retries-in-go' },
  ]);

  it('declares the BreadcrumbList type', () => {
    expect(crumbs['@type']).toBe('BreadcrumbList');
  });

  it('numbers positions from 1', () => {
    const items = crumbs.itemListElement as Record<string, unknown>[];
    expect(items.map((i) => i.position)).toEqual([1, 2, 3]);
  });

  it('uses absolute urls for every item', () => {
    const items = crumbs.itemListElement as Record<string, unknown>[];
    for (const item of items) {
      expect(String(item.item)).toMatch(/^https:\/\/arisfathur\.my\.id/);
    }
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/jsonld.test.ts`
Expected: FAIL — cannot resolve `../src/lib/jsonld`.

- [ ] **Step 3: Implement the builders**

Create `src/lib/jsonld.ts`:

```ts
import { site } from '../data/site';
import { canonicalUrl } from './seo';
import { toISODate } from './date';

/**
 * Person schema for the homepage.
 *
 * This is the mechanism by which a search for the owner's name resolves to
 * this site: sameAs tells Google that the scattered profiles are one
 * identity, with this site as the canonical home.
 */
export function personSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.name,
    jobTitle: site.jobTitle,
    description: site.tagline,
    url: canonicalUrl('/'),
    email: `mailto:${site.email}`,
    sameAs: [site.social.github, site.social.linkedin],
    knowsAbout: [...site.knowsAbout],
  };
}

export function blogPostingSchema(input: {
  title: string;
  description: string;
  slug: string;
  pubDate: Date;
  updatedDate?: Date;
}): Record<string, unknown> {
  const url = canonicalUrl(`/blog/${input.slug}`);

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: input.title,
    description: input.description,
    url,
    datePublished: toISODate(input.pubDate),
    dateModified: toISODate(input.updatedDate ?? input.pubDate),
    author: {
      '@type': 'Person',
      name: site.name,
      url: canonicalUrl('/'),
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
  };
}

export function breadcrumbSchema(
  items: { name: string; path: string }[],
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/jsonld.test.ts`
Expected: PASS — 15 tests.

- [ ] **Step 5: Run the whole suite**

Run: `npm test`
Expected: PASS — 55 tests across 6 files.

- [ ] **Step 6: Commit**

```bash
git add src/lib/jsonld.ts tests/jsonld.test.ts
git commit -m "feat: add Person, BlogPosting and BreadcrumbList builders"
```

---

### Task 7: Design tokens, self-hosted font, and base styles

**Files:**
- Create: `src/styles/global.css`
- Create: `public/fonts/inter-latin-wght-normal.woff2` (copied from node_modules)

**Interfaces:**
- Consumes: nothing
- Produces: CSS custom properties consumed by every component, and the font file path `/fonts/inter-latin-wght-normal.woff2` that Task 9 preloads.

- [ ] **Step 1: Copy the Inter variable font into public/**

`@fontsource-variable/inter` was installed in Task 1 purely as the asset source. Copy the Latin variable file so it can be preloaded from a stable, unhashed path:

```bash
mkdir -p public/fonts
ls node_modules/@fontsource-variable/inter/files/ | grep 'latin-wght-normal'
```

Expected output: `inter-latin-wght-normal.woff2`

```bash
cp node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2 public/fonts/
```

- [ ] **Step 2: Verify the font file landed and is a reasonable size**

Run: `ls -lh public/fonts/inter-latin-wght-normal.woff2`
Expected: the file exists, roughly 48 KB. A file of 0 bytes means the copy failed.

- [ ] **Step 3: Write the global stylesheet**

Create `src/styles/global.css`. Token values are copied verbatim from the spec — do not adjust them:

```css
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url('/fonts/inter-latin-wght-normal.woff2') format('woff2-variations');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA,
    U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193,
    U+2212, U+2215, U+FEFF, U+FFFD;
}

:root {
  /* Color — light theme only */
  --color-bg: #fcfcfc;
  --color-surface: #ffffff;
  --color-text: #18181b;
  --color-text-muted: #52525b;
  --color-border: #e4e4e7;
  --color-accent: #2563eb;
  --color-accent-hover: #1d4ed8;

  /* Type */
  --font-sans: 'Inter', system-ui, -apple-system, sans-serif;
  --fs-sm: 0.875rem;
  --fs-base: 1.0625rem;
  --fs-lg: 1.3125rem;
  --fs-xl: 1.625rem;
  --fs-2xl: 2rem;
  --fs-3xl: 2.5rem;
  --lh-body: 1.65;
  --lh-heading: 1.25;

  /* Spacing */
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-6: 1.5rem;
  --space-8: 2rem;
  --space-12: 3rem;
  --space-16: 4rem;
  --space-24: 6rem;

  /* Layout */
  --width-prose: 68ch;
  --width-container: 1080px;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-sans);
  font-size: var(--fs-base);
  line-height: var(--lh-body);
  -webkit-font-smoothing: antialiased;
}

h1,
h2,
h3 {
  line-height: var(--lh-heading);
  margin: 0 0 var(--space-4);
  font-weight: 650;
  letter-spacing: -0.015em;
}

h1 { font-size: var(--fs-3xl); }
h2 { font-size: var(--fs-2xl); }
h3 { font-size: var(--fs-lg); }

p { margin: 0 0 var(--space-4); }

a {
  color: var(--color-accent);
  text-decoration-thickness: 1px;
  text-underline-offset: 2px;
}

a:hover { color: var(--color-accent-hover); }

a:focus-visible,
:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
  border-radius: 2px;
}

img { max-width: 100%; height: auto; }

.container {
  width: 100%;
  max-width: var(--width-container);
  margin-inline: auto;
  padding-inline: var(--space-4);
}

.prose { max-width: var(--width-prose); }

.skip-link {
  position: absolute;
  left: var(--space-4);
  top: var(--space-2);
  padding: var(--space-2) var(--space-3);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  transform: translateY(-200%);
}

.skip-link:focus {
  transform: translateY(0);
}

.muted {
  color: var(--color-text-muted);
  font-size: var(--fs-sm);
}

@media (min-width: 640px) {
  .container { padding-inline: var(--space-6); }
}
```

- [ ] **Step 4: Commit**

```bash
git add src/styles/global.css public/fonts
git commit -m "feat: add design tokens, base styles and self-hosted Inter"
```

---

### Task 8: robots.txt, favicon, and default OG image

**Files:**
- Create: `public/robots.txt`, `public/favicon.svg`
- Create: `scripts/make-og.mjs`, generating `public/og-default.png`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: `sharp` (already a transitive Astro dependency; installed explicitly here)
- Produces: `/robots.txt`, `/favicon.svg`, `/og-default.png`. This task runs before the layout deliberately: Task 9 references `/favicon.svg` and `/og-default.png`, so creating them first means no intermediate build ever points at a missing file.

- [ ] **Step 1: Write robots.txt**

Create `public/robots.txt`, with the sitemap URL exactly as the spec specifies:

```
User-agent: *
Allow: /

Sitemap: https://arisfathur.my.id/sitemap-index.xml
```

- [ ] **Step 2: Write the favicon**

Create `public/favicon.svg` — the owner's initials on the accent color, no external assets:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="AFR">
  <rect width="64" height="64" rx="12" fill="#2563eb"/>
  <text x="32" y="42" font-family="system-ui, sans-serif" font-size="26"
        font-weight="650" fill="#ffffff" text-anchor="middle">AFR</text>
</svg>
```

- [ ] **Step 3: Install sharp explicitly**

```bash
npm install -D sharp
```

- [ ] **Step 4: Write the OG image generator**

Create `scripts/make-og.mjs`. It draws shapes only — no text — because SVG text rendering depends on the fonts available to the rasteriser, which varies by machine and would make the output non-reproducible:

```js
#!/usr/bin/env node
import sharp from 'sharp';

const WIDTH = 1200;
const HEIGHT = 630;

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#fcfcfc"/>
  <rect x="0" y="0" width="${WIDTH}" height="14" fill="#2563eb"/>
  <rect x="96" y="240" width="420" height="26" rx="13" fill="#18181b"/>
  <rect x="96" y="300" width="620" height="16" rx="8" fill="#52525b"/>
  <rect x="96" y="336" width="500" height="16" rx="8" fill="#e4e4e7"/>
  <circle cx="1010" cy="300" r="120" fill="none" stroke="#2563eb" stroke-width="14"/>
</svg>`;

await sharp(Buffer.from(svg)).png().toFile('public/og-default.png');
console.log(`make-og: wrote public/og-default.png (${WIDTH}x${HEIGHT})`);
```

- [ ] **Step 5: Generate the image and verify its dimensions**

```bash
npm run og
node -e "import('sharp').then(async ({default:s})=>{const m=await s('public/og-default.png').metadata();console.log(m.width+'x'+m.height)})"
```

Expected: `make-og: wrote public/og-default.png (1200x630)` then `1200x630`. Facebook, LinkedIn, and Slack all expect 1200×630.

- [ ] **Step 6: Commit the generated image**

The image is committed rather than generated at build time so Cloudflare Pages does not need `sharp` available for a non-essential step. Confirm `.gitignore` does not exclude it:

```bash
git check-ignore public/og-default.png && echo "PROBLEM: ignored" || echo "OK: tracked"
```

Expected: `OK: tracked`

- [ ] **Step 7: Build and verify the OG image is served**

Run: `npm run build && ls dist/og-default.png dist/robots.txt dist/favicon.svg`
Expected: all three exist in `dist/`.

- [ ] **Step 8: Commit**

```bash
git add public/robots.txt public/favicon.svg public/og-default.png scripts/make-og.mjs package.json package-lock.json
git commit -m "feat: add robots.txt, favicon and default OG image"
```

---

### Task 9: Base layout, SEO component, header, footer, and HTML verification

**Files:**
- Create: `src/components/Seo.astro`, `src/components/Header.astro`, `src/components/Footer.astro`
- Create: `src/layouts/BaseLayout.astro`
- Create: `src/pages/index.astro` (temporary smoke page, replaced in Task 10)
- Create: `scripts/verify-html.mjs`

**Interfaces:**
- Consumes: `site` (Task 1), `canonicalUrl` (Task 2), `personSchema` (Task 6), `global.css` (Task 7), `/favicon.svg` and `/og-default.png` (Task 8)
- Produces:
  ```astro
  <!-- BaseLayout props -->
  {
    title: string;          // used verbatim as <title>
    description: string;
    pathname: string;       // e.g. '/blog/my-post'
    jsonLd?: Record<string, unknown>[];
    ogType?: 'website' | 'article';   // default 'website'
  }
  ```
  Later tasks pass `title` already assembled per the Global Constraints title rules — `BaseLayout` never appends the site name, because posts must not receive a suffix.

- [ ] **Step 1: Write the SEO component**

Create `src/components/Seo.astro`:

```astro
---
import { site } from '../data/site';
import { canonicalUrl } from '../lib/seo';

interface Props {
  title: string;
  description: string;
  pathname: string;
  jsonLd?: Record<string, unknown>[];
  ogType?: 'website' | 'article';
}

const { title, description, pathname, jsonLd = [], ogType = 'website' } = Astro.props;
const canonical = canonicalUrl(pathname);
const ogImage = canonicalUrl('/og-default.png');
---

<title>{title}</title>
<meta name="description" content={description} />
<link rel="canonical" href={canonical} />

<meta property="og:title" content={title} />
<meta property="og:description" content={description} />
<meta property="og:type" content={ogType} />
<meta property="og:url" content={canonical} />
<meta property="og:image" content={ogImage} />
<meta property="og:site_name" content={site.name} />

<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content={title} />
<meta name="twitter:description" content={description} />
<meta name="twitter:image" content={ogImage} />

{jsonLd.map((data) => (
  <script type="application/ld+json" set:html={JSON.stringify(data)} />
))}
```

- [ ] **Step 2: Write the header and footer**

Create `src/components/Header.astro`:

```astro
---
import { site } from '../data/site';

const links = [
  { href: '/projects', label: 'Projects' },
  { href: '/blog', label: 'Blog' },
  { href: '/contact', label: 'Contact' },
];
---

<header class="site-header">
  <nav class="container nav" aria-label="Main">
    <a class="brand" href="/">{site.name}</a>
    <ul class="links">
      {links.map((link) => (
        <li><a href={link.href}>{link.label}</a></li>
      ))}
    </ul>
  </nav>
</header>

<style>
  .site-header {
    border-bottom: 1px solid var(--color-border);
    padding-block: var(--space-4);
  }
  .nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    flex-wrap: wrap;
  }
  .brand {
    font-weight: 650;
    color: var(--color-text);
    text-decoration: none;
  }
  .links {
    display: flex;
    gap: var(--space-4);
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .links a {
    color: var(--color-text-muted);
    text-decoration: none;
  }
  .links a:hover {
    color: var(--color-accent);
  }
</style>
```

Create `src/components/Footer.astro`:

```astro
---
import { site } from '../data/site';

const year = new Date().getFullYear();
---

<footer class="site-footer">
  <div class="container footer-inner">
    <p class="muted">© {year} {site.name}</p>
    <ul class="social">
      <li><a href={site.social.github} rel="me noopener">GitHub</a></li>
      <li><a href={site.social.linkedin} rel="me noopener">LinkedIn</a></li>
      <li><a href={`mailto:${site.email}`}>Email</a></li>
    </ul>
  </div>
</footer>

<style>
  .site-footer {
    border-top: 1px solid var(--color-border);
    margin-top: var(--space-24);
    padding-block: var(--space-8);
  }
  .footer-inner {
    display: flex;
    justify-content: space-between;
    gap: var(--space-4);
    flex-wrap: wrap;
  }
  .footer-inner p { margin: 0; }
  .social {
    display: flex;
    gap: var(--space-4);
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: var(--fs-sm);
  }
</style>
```

- [ ] **Step 3: Write the base layout**

Create `src/layouts/BaseLayout.astro`. The font preload is why Task 7 copied the file to a stable path:

```astro
---
import '../styles/global.css';
import Seo from '../components/Seo.astro';
import Header from '../components/Header.astro';
import Footer from '../components/Footer.astro';

interface Props {
  title: string;
  description: string;
  pathname: string;
  jsonLd?: Record<string, unknown>[];
  ogType?: 'website' | 'article';
}

const { title, description, pathname, jsonLd, ogType } = Astro.props;
---

<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link
      rel="preload"
      href="/fonts/inter-latin-wght-normal.woff2"
      as="font"
      type="font/woff2"
      crossorigin
    />
    <link rel="alternate" type="application/rss+xml" title="Blog" href="/rss.xml" />
    <Seo title={title} description={description} pathname={pathname} jsonLd={jsonLd} ogType={ogType} />
  </head>
  <body>
    <a class="skip-link" href="#main">Skip to content</a>
    <Header />
    <main id="main" class="container">
      <slot />
    </main>
    <Footer />
  </body>
</html>
```

- [ ] **Step 4: Add a temporary smoke page**

Replace `src/pages/index.astro` with a minimal page so the verification script has something to check. Task 10 replaces this entirely:

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
import { site } from '../data/site';
import { personSchema } from '../lib/jsonld';
---

<BaseLayout
  title={`${site.name} — ${site.jobTitle}`}
  description={site.tagline}
  pathname="/"
  jsonLd={[personSchema()]}
>
  <h1>{site.tagline}</h1>
</BaseLayout>
```

- [ ] **Step 5: Write the HTML verification script**

Create `scripts/verify-html.mjs`. This is the enforcement mechanism for the zero-JavaScript constraint and for head completeness — both invisible in a browser when broken:

```js
#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const failures = [];

function check(condition, message) {
  if (!condition) failures.push(message);
}

async function verify(relPath, expectations) {
  const path = `dist/${relPath}`;
  if (!existsSync(path)) {
    failures.push(`${relPath}: file not found in dist/ — did the build run?`);
    return;
  }
  const html = await readFile(path, 'utf8');

  // Zero client-side JavaScript: the only permitted script tags are JSON-LD.
  const scripts = html.match(/<script\b[^>]*>/gi) ?? [];
  for (const tag of scripts) {
    check(
      /type=["']application\/ld\+json["']/i.test(tag),
      `${relPath}: unexpected <script> tag (violates zero-JS constraint): ${tag}`,
    );
  }

  const h1Count = (html.match(/<h1\b/gi) ?? []).length;
  check(h1Count === 1, `${relPath}: expected exactly 1 <h1>, found ${h1Count}`);

  check(/<link\s+rel=["']canonical["']/i.test(html), `${relPath}: missing canonical link`);
  check(/property=["']og:title["']/i.test(html), `${relPath}: missing og:title`);
  check(/property=["']og:description["']/i.test(html), `${relPath}: missing og:description`);
  check(/property=["']og:url["']/i.test(html), `${relPath}: missing og:url`);
  check(/property=["']og:image["']/i.test(html), `${relPath}: missing og:image`);
  check(/name=["']twitter:card["']/i.test(html), `${relPath}: missing twitter:card`);
  check(/<html[^>]+lang=["']en["']/i.test(html), `${relPath}: missing lang="en"`);
  check(/rel=["']preload["'][^>]+woff2/i.test(html), `${relPath}: missing font preload`);

  for (const type of expectations.jsonLdTypes) {
    check(
      html.includes(`"@type":"${type}"`),
      `${relPath}: missing JSON-LD @type ${type}`,
    );
  }
}

await verify('index.html', { jsonLdTypes: ['Person'] });

if (failures.length > 0) {
  console.error(`verify-html: ${failures.length} failure(s)\n`);
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  process.exit(1);
}

console.log('verify-html: all checks passed');
```

- [ ] **Step 6: Build and run the verification**

Run: `npm run build && npm run verify:html`
Expected: `verify-html: all checks passed`

- [ ] **Step 7: Prove the zero-JS check actually catches a violation**

A guard that has never failed is a guard you cannot trust:

```bash
printf '<script src="/x.js"></script>' >> dist/index.html
npm run verify:html
```

Expected: FAILS with `unexpected <script> tag (violates zero-JS constraint)`.

Then restore: `npm run build && npm run verify:html` → passes.

- [ ] **Step 8: Commit**

```bash
git add src/components src/layouts src/pages/index.astro scripts/verify-html.mjs
git commit -m "feat: add base layout, SEO head, header, footer and HTML verification"
```

---

### Task 10: Homepage

**Files:**
- Create: `src/components/SkillGroup.astro`, `src/components/ExperienceItem.astro`, `src/components/ProjectCard.astro`
- Modify: `src/pages/index.astro` (replaces the Task 9 smoke page)
- Modify: `scripts/verify-html.mjs`

**Interfaces:**
- Consumes: `BaseLayout` (Task 9), `skillGroups` (Task 4), collections `experience`/`projects` (Task 4), `personSchema` (Task 6), `formatDate` (Task 2)
- Produces:
  ```astro
  SkillGroup      props: { name: string; items: readonly string[] }
  ExperienceItem  props: { company, role, location: string; startDate: Date;
                           endDate?: Date; tech: readonly string[] }  (body via <slot />)
  ProjectCard     props: { title, description, href: string;
                           stack: readonly string[]; repoUrl?, liveUrl?: string }
  ```

Per the spec, the homepage carries intro, skills, experience, featured projects, and a **brief** contact call to action. The full contact detail lives on `/contact` (Task 13) — the homepage section must stay short so the two are not near-duplicate pages.

- [ ] **Step 1: Write the SkillGroup component**

Create `src/components/SkillGroup.astro`:

```astro
---
interface Props {
  name: string;
  items: readonly string[];
}
const { name, items } = Astro.props;
---

<div class="group">
  <h3>{name}</h3>
  <ul>
    {items.map((item) => <li>{item}</li>)}
  </ul>
</div>

<style>
  h3 { font-size: var(--fs-base); margin-bottom: var(--space-2); }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    border: 1px solid var(--color-border);
    border-radius: 999px;
    padding: var(--space-1) var(--space-3);
    font-size: var(--fs-sm);
    color: var(--color-text-muted);
  }
</style>
```

- [ ] **Step 2: Write the ExperienceItem component**

Create `src/components/ExperienceItem.astro`:

```astro
---
import { formatDate, toISODate } from '../lib/date';

interface Props {
  company: string;
  role: string;
  location: string;
  startDate: Date;
  endDate?: Date;
  tech: readonly string[];
}

const { company, role, location, startDate, endDate, tech } = Astro.props;
---

<article class="role">
  <header>
    <h3>{role} · {company}</h3>
    <p class="muted">
      <time datetime={toISODate(startDate)}>{formatDate(startDate)}</time>
      {' – '}
      {endDate
        ? <time datetime={toISODate(endDate)}>{formatDate(endDate)}</time>
        : <span>Present</span>}
      {' · '}{location}
    </p>
  </header>

  <div class="body"><slot /></div>

  {tech.length > 0 && <p class="muted tech">{tech.join(' · ')}</p>}
</article>

<style>
  .role { margin-bottom: var(--space-8); }
  h3 { margin-bottom: var(--space-1); }
  .body :global(ul) { padding-left: var(--space-6); }
  .tech { margin-top: var(--space-2); }
</style>
```

- [ ] **Step 3: Write the ProjectCard component**

Create `src/components/ProjectCard.astro`:

```astro
---
interface Props {
  title: string;
  description: string;
  href: string;
  stack: readonly string[];
  repoUrl?: string;
  liveUrl?: string;
}

const { title, description, href, stack, repoUrl, liveUrl } = Astro.props;
---

<article class="card">
  <h3><a href={href}>{title}</a></h3>
  <p>{description}</p>
  <p class="muted">{stack.join(' · ')}</p>
  {(repoUrl || liveUrl) && (
    <p class="links">
      {repoUrl && <a href={repoUrl} rel="noopener">Repository</a>}
      {liveUrl && <a href={liveUrl} rel="noopener">Live</a>}
    </p>
  )}
</article>

<style>
  .card {
    border: 1px solid var(--color-border);
    border-radius: 8px;
    padding: var(--space-6);
    background: var(--color-surface);
    transition: border-color 150ms ease;
  }
  .card:hover { border-color: var(--color-accent); }
  h3 { margin-bottom: var(--space-2); }
  h3 a { text-decoration: none; }
  p { margin-bottom: var(--space-2); }
  .links { display: flex; gap: var(--space-4); font-size: var(--fs-sm); margin-bottom: 0; }
</style>
```

- [ ] **Step 4: Write the homepage**

Replace `src/pages/index.astro`:

```astro
---
import { getCollection } from 'astro:content';
import BaseLayout from '../layouts/BaseLayout.astro';
import ExperienceItem from '../components/ExperienceItem.astro';
import ProjectCard from '../components/ProjectCard.astro';
import SkillGroup from '../components/SkillGroup.astro';
import { site } from '../data/site';
import { skillGroups } from '../data/skills';
import { personSchema } from '../lib/jsonld';
import { render } from 'astro:content';

const experience = (await getCollection('experience')).sort(
  (a, b) => a.data.order - b.data.order,
);

const rendered = await Promise.all(
  experience.map(async (entry) => ({ entry, Content: (await render(entry)).Content })),
);

const featured = (await getCollection('projects'))
  .filter((project) => project.data.featured)
  .sort((a, b) => a.data.order - b.data.order);
---

<BaseLayout
  title={`${site.name} — ${site.jobTitle}`}
  description={site.tagline}
  pathname="/"
  jsonLd={[personSchema()]}
>
  <section class="intro prose">
    <h1>{site.tagline}</h1>
    <p>
      I'm {site.name}, a {site.jobTitle.toLowerCase()} based in Indonesia.
      {/* TODO(owner): replace this paragraph with two or three sentences in
          your own voice — what you build, what you care about, what you're
          looking for. */}
    </p>
  </section>

  <section aria-labelledby="skills">
    <h2 id="skills">Skills</h2>
    <div class="skills">
      {skillGroups.map((group) => <SkillGroup name={group.name} items={group.items} />)}
    </div>
  </section>

  <section aria-labelledby="experience">
    <h2 id="experience">Experience</h2>
    {rendered.map(({ entry, Content }) => (
      <ExperienceItem
        company={entry.data.company}
        role={entry.data.role}
        location={entry.data.location}
        startDate={entry.data.startDate}
        endDate={entry.data.endDate}
        tech={entry.data.tech}
      >
        <Content />
      </ExperienceItem>
    ))}
  </section>

  {featured.length > 0 && (
    <section aria-labelledby="projects">
      <h2 id="projects">Selected projects</h2>
      <div class="cards">
        {featured.map((project) => (
          <ProjectCard
            title={project.data.title}
            description={project.data.description}
            href={`/projects/${project.id}`}
            stack={project.data.stack}
            repoUrl={project.data.repoUrl}
            liveUrl={project.data.liveUrl}
          />
        ))}
      </div>
      <p><a href="/projects">All projects</a></p>
    </section>
  )}

  <section aria-labelledby="contact">
    <h2 id="contact">Get in touch</h2>
    <p>
      The fastest way to reach me is <a href={`mailto:${site.email}`}>email</a>.
      More ways to get in touch are on the <a href="/contact">contact page</a>.
    </p>
  </section>
</BaseLayout>

<style>
  section { margin-block: var(--space-16); }
  .intro { margin-top: var(--space-12); }
  .skills {
    display: grid;
    gap: var(--space-6);
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  }
  .cards {
    display: grid;
    gap: var(--space-4);
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  }
</style>
```

- [ ] **Step 5: Build and verify**

Run: `npm run build && npm run verify:html`
Expected: build succeeds; verification passes with exactly one `<h1>`.

- [ ] **Step 6: Check the page renders correctly in dev**

Run: `npm run dev`, open `http://localhost:4321/`
Expected: intro, skills, experience, one featured project card, and a short contact section. Confirm the draft post is **not** linked anywhere yet (the blog does not exist until Task 11).

Stop the dev server before continuing.

- [ ] **Step 7: Commit**

```bash
git add src/components src/pages/index.astro
git commit -m "feat: add homepage with intro, skills, experience and featured projects"
```

---

### Task 11: Blog index, post pages, and RSS feed

**Files:**
- Create: `src/components/PostCard.astro`
- Create: `src/layouts/PostLayout.astro`
- Create: `src/pages/blog/index.astro`, `src/pages/blog/[...slug].astro`
- Create: `src/pages/rss.xml.ts`
- Modify: `scripts/verify-html.mjs`

**Interfaces:**
- Consumes: `BaseLayout` (Task 9), `getPublishedPosts` (Task 5), `blogPostingSchema`/`breadcrumbSchema` (Task 6), `formatDate`/`toISODate` (Task 2)
- Produces: routes `/blog`, `/blog/<slug>`, `/rss.xml`. Post `<title>` is the frontmatter title verbatim, with no site-name suffix.

- [ ] **Step 1: Write the PostCard component**

Create `src/components/PostCard.astro`. A list, not a card grid — lists scan faster for text:

```astro
---
import { formatDate, toISODate } from '../lib/date';

interface Props {
  title: string;
  description: string;
  href: string;
  pubDate: Date;
  draft?: boolean;
}

const { title, description, href, pubDate, draft = false } = Astro.props;
---

<article class="entry">
  <p class="muted">
    <time datetime={toISODate(pubDate)}>{formatDate(pubDate)}</time>
    {draft && <span class="draft">Draft</span>}
  </p>
  <h3><a href={href}>{title}</a></h3>
  <p>{description}</p>
</article>

<style>
  .entry {
    padding-block: var(--space-6);
    border-bottom: 1px solid var(--color-border);
  }
  .entry p:first-child { margin-bottom: var(--space-1); }
  h3 { margin-bottom: var(--space-2); }
  h3 a { text-decoration: none; }
  h3 a:hover { text-decoration: underline; }
  .draft {
    margin-left: var(--space-2);
    border: 1px solid var(--color-accent);
    border-radius: 999px;
    padding: 0 var(--space-2);
    color: var(--color-accent);
  }
</style>
```

- [ ] **Step 2: Write the blog index**

Create `src/pages/blog/index.astro`:

```astro
---
import { getCollection } from 'astro:content';
import BaseLayout from '../../layouts/BaseLayout.astro';
import PostCard from '../../components/PostCard.astro';
import { site } from '../../data/site';
import { getPublishedPosts } from '../../lib/posts';

const posts = getPublishedPosts(await getCollection('blog'), {
  includeDrafts: import.meta.env.DEV,
});
---

<BaseLayout
  title={`Blog — ${site.name}`}
  description="Articles on backend engineering, reliability, and lessons from building and running production services."
  pathname="/blog"
>
  <h1>Blog</h1>

  {posts.length === 0 ? (
    <p>No posts yet.</p>
  ) : (
    posts.map((post) => (
      <PostCard
        title={post.data.title}
        description={post.data.description}
        href={`/blog/${post.id}`}
        pubDate={post.data.pubDate}
        draft={post.data.draft}
      />
    ))
  )}
</BaseLayout>
```

- [ ] **Step 3: Write the post layout**

Create `src/layouts/PostLayout.astro`:

```astro
---
import BaseLayout from './BaseLayout.astro';
import { formatDate, toISODate } from '../lib/date';
import { blogPostingSchema, breadcrumbSchema } from '../lib/jsonld';

interface Props {
  title: string;
  description: string;
  slug: string;
  pubDate: Date;
  updatedDate?: Date;
  tags: readonly string[];
}

const { title, description, slug, pubDate, updatedDate, tags } = Astro.props;

const jsonLd = [
  blogPostingSchema({ title, description, slug, pubDate, updatedDate }),
  breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Blog', path: '/blog' },
    { name: title, path: `/blog/${slug}` },
  ]),
];
---

<BaseLayout
  title={title}
  description={description}
  pathname={`/blog/${slug}`}
  ogType="article"
  jsonLd={jsonLd}
>
  <article class="prose">
    <h1>{title}</h1>
    <p class="muted">
      <time datetime={toISODate(pubDate)}>{formatDate(pubDate)}</time>
      {updatedDate && (
        <span>
          {' · Updated '}
          <time datetime={toISODate(updatedDate)}>{formatDate(updatedDate)}</time>
        </span>
      )}
    </p>

    <slot />

    {tags.length > 0 && <p class="muted tags">{tags.join(' · ')}</p>}
  </article>

  <p><a href="/blog">← All posts</a></p>
</BaseLayout>

<style>
  article { margin-top: var(--space-12); }
  .tags {
    margin-top: var(--space-12);
    padding-top: var(--space-4);
    border-top: 1px solid var(--color-border);
  }
</style>
```

Note: tags render as plain text, not links — tag index pages are out of scope.

- [ ] **Step 4: Write the post route**

Create `src/pages/blog/[...slug].astro`. Draft filtering happens in `getStaticPaths`, so no page is generated for a draft in a production build — it cannot be indexed and cannot enter the sitemap:

```astro
---
import type { GetStaticPaths, InferGetStaticPropsType } from 'astro';
import { getCollection, render } from 'astro:content';
import PostLayout from '../../layouts/PostLayout.astro';
import { getPublishedPosts } from '../../lib/posts';

export const getStaticPaths = (async () => {
  const posts = getPublishedPosts(await getCollection('blog'), {
    includeDrafts: import.meta.env.DEV,
  });

  return posts.map((post) => ({
    params: { slug: post.id },
    props: { post },
  }));
}) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

const { post } = Astro.props as Props;
const { Content } = await render(post);
---

<PostLayout
  title={post.data.title}
  description={post.data.description}
  slug={post.id}
  pubDate={post.data.pubDate}
  updatedDate={post.data.updatedDate}
  tags={post.data.tags}
>
  <Content />
</PostLayout>
```

- [ ] **Step 5: Write the RSS feed**

Create `src/pages/rss.xml.ts`:

```ts
import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { site } from '../data/site';
import { getPublishedPosts } from '../lib/posts';

export async function GET() {
  const posts = getPublishedPosts(await getCollection('blog'), {
    includeDrafts: false,
  });

  return rss({
    title: `${site.name} — Blog`,
    description: 'Articles on backend engineering and reliability.',
    site: site.url,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.pubDate,
      link: `/blog/${post.id}`,
    })),
  });
}
```

Note `includeDrafts: false` unconditionally — a feed reader must never receive a draft, even from a dev build.

- [ ] **Step 6: Extend the verification script to cover a post**

In `scripts/verify-html.mjs`, replace the single `verify` call with:

```js
await verify('index.html', { jsonLdTypes: ['Person'] });
await verify('blog/index.html', { jsonLdTypes: [] });
await verify('blog/handling-retries-in-go/index.html', {
  jsonLdTypes: ['BlogPosting', 'BreadcrumbList'],
});
```

- [ ] **Step 7: Build and verify**

Run: `npm run build && npm run verify:html`
Expected: build succeeds; verification passes on all three pages.

- [ ] **Step 8: Confirm the draft is excluded from the production build**

```bash
test ! -e dist/blog/draft-example/index.html && echo "draft correctly excluded"
grep -c 'draft-example' dist/sitemap-0.xml || echo "draft correctly absent from sitemap"
```

Expected: `draft correctly excluded`, and no sitemap match.

- [ ] **Step 9: Confirm the draft IS visible in dev**

Run `npm run dev` and open `http://localhost:4321/blog`.
Expected: `draft-example` appears with a "Draft" label. Stop the server.

- [ ] **Step 10: Commit**

```bash
git add src/components/PostCard.astro src/layouts/PostLayout.astro src/pages/blog src/pages/rss.xml.ts scripts/verify-html.mjs
git commit -m "feat: add blog index, post pages and RSS feed"
```

---

### Task 12: Projects index and detail pages

**Files:**
- Create: `src/layouts/ProjectLayout.astro`
- Create: `src/pages/projects/index.astro`, `src/pages/projects/[...slug].astro`
- Modify: `scripts/verify-html.mjs`

**Interfaces:**
- Consumes: `BaseLayout` (Task 9), `ProjectCard` (Task 10), `breadcrumbSchema` (Task 6)
- Produces: routes `/projects`, `/projects/<slug>`. Project `<title>` is the frontmatter title verbatim, with no site-name suffix.

- [ ] **Step 1: Write the projects index**

Create `src/pages/projects/index.astro`:

```astro
---
import { getCollection } from 'astro:content';
import BaseLayout from '../../layouts/BaseLayout.astro';
import ProjectCard from '../../components/ProjectCard.astro';
import { site } from '../../data/site';

const projects = (await getCollection('projects')).sort(
  (a, b) => a.data.order - b.data.order,
);
---

<BaseLayout
  title={`Projects — ${site.name}`}
  description="Selected engineering projects, with the problem each one solved, the approach taken, and what came out of it."
  pathname="/projects"
>
  <h1>Projects</h1>

  {projects.length === 0 ? (
    <p>No projects yet.</p>
  ) : (
    <div class="cards">
      {projects.map((project) => (
        <ProjectCard
          title={project.data.title}
          description={project.data.description}
          href={`/projects/${project.id}`}
          stack={project.data.stack}
          repoUrl={project.data.repoUrl}
          liveUrl={project.data.liveUrl}
        />
      ))}
    </div>
  )}
</BaseLayout>

<style>
  .cards {
    display: grid;
    gap: var(--space-4);
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    margin-top: var(--space-8);
  }
</style>
```

- [ ] **Step 2: Write the project layout**

Create `src/layouts/ProjectLayout.astro`:

```astro
---
import BaseLayout from './BaseLayout.astro';
import { breadcrumbSchema } from '../lib/jsonld';

interface Props {
  title: string;
  description: string;
  slug: string;
  role: string;
  stack: readonly string[];
  repoUrl?: string;
  liveUrl?: string;
}

const { title, description, slug, role, stack, repoUrl, liveUrl } = Astro.props;

const jsonLd = [
  breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Projects', path: '/projects' },
    { name: title, path: `/projects/${slug}` },
  ]),
];
---

<BaseLayout
  title={title}
  description={description}
  pathname={`/projects/${slug}`}
  jsonLd={jsonLd}
>
  <article class="prose">
    <h1>{title}</h1>
    <p class="muted">{role} · {stack.join(' · ')}</p>

    {(repoUrl || liveUrl) && (
      <p class="links">
        {repoUrl && <a href={repoUrl} rel="noopener">Repository</a>}
        {liveUrl && <a href={liveUrl} rel="noopener">Live site</a>}
      </p>
    )}

    <slot />
  </article>

  <p><a href="/projects">← All projects</a></p>
</BaseLayout>

<style>
  article { margin-top: var(--space-12); }
  .links { display: flex; gap: var(--space-4); }
</style>
```

- [ ] **Step 3: Write the project route**

Create `src/pages/projects/[...slug].astro`:

```astro
---
import type { GetStaticPaths, InferGetStaticPropsType } from 'astro';
import { getCollection, render } from 'astro:content';
import ProjectLayout from '../../layouts/ProjectLayout.astro';

export const getStaticPaths = (async () => {
  const projects = await getCollection('projects');
  return projects.map((project) => ({
    params: { slug: project.id },
    props: { project },
  }));
}) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

const { project } = Astro.props as Props;
const { Content } = await render(project);
---

<ProjectLayout
  title={project.data.title}
  description={project.data.description}
  slug={project.id}
  role={project.data.role}
  stack={project.data.stack}
  repoUrl={project.data.repoUrl}
  liveUrl={project.data.liveUrl}
>
  <Content />
</ProjectLayout>
```

- [ ] **Step 4: Extend verification to a project page**

Add to `scripts/verify-html.mjs`, after the existing `verify` calls:

```js
await verify('projects/index.html', { jsonLdTypes: [] });
await verify('projects/rate-limited-payment-gateway/index.html', {
  jsonLdTypes: ['BreadcrumbList'],
});
```

- [ ] **Step 5: Build and verify**

Run: `npm run build && npm run verify:html`
Expected: build succeeds; all five pages pass.

- [ ] **Step 6: Commit**

```bash
git add src/layouts/ProjectLayout.astro src/pages/projects scripts/verify-html.mjs
git commit -m "feat: add projects index and detail pages"
```

---

### Task 13: Contact and 404 pages

**Files:**
- Create: `src/pages/contact.astro`, `src/pages/404.astro`
- Modify: `scripts/verify-html.mjs`

**Interfaces:**
- Consumes: `BaseLayout` (Task 9), `site` (Task 1)
- Produces: routes `/contact` and `/404`. Cloudflare Pages serves `404.html` automatically for unmatched paths — no configuration needed.

`/contact` holds the full detail; the homepage keeps only a short call to action (Task 10). This division is deliberate: two pages with the same contact content would be near-duplicate thin pages.

- [ ] **Step 1: Write the contact page**

Create `src/pages/contact.astro`:

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
import { site } from '../data/site';
---

<BaseLayout
  title={`Contact — ${site.name}`}
  description="How to reach me: email, GitHub, and LinkedIn, plus what to expect on response time and the kind of work I'm open to."
  pathname="/contact"
>
  <div class="prose">
    <h1>Contact</h1>

    <p>
      {/* TODO(owner): replace with your own framing — what you'd like to be
          contacted about, and what you'd rather not be contacted about. */}
      I'm open to backend engineering roles and interesting problems. Email is
      the most reliable way to reach me.
    </p>

    <ul class="methods">
      <li><strong>Email</strong> — <a href={`mailto:${site.email}`}>{site.email}</a></li>
      <li><strong>GitHub</strong> — <a href={site.social.github} rel="me noopener">{site.social.github}</a></li>
      <li><strong>LinkedIn</strong> — <a href={site.social.linkedin} rel="me noopener">{site.social.linkedin}</a></li>
    </ul>

    <p class="muted">
      {/* TODO(owner): adjust or delete. */}
      I usually reply within a few days.
    </p>
  </div>
</BaseLayout>

<style>
  div { margin-top: var(--space-12); }
  .methods { padding-left: var(--space-6); }
  .methods li { margin-bottom: var(--space-2); }
</style>
```

Note there is no contact form: a form needs a server or a third-party endpoint, and neither is in scope for a static site.

- [ ] **Step 2: Write the 404 page**

Create `src/pages/404.astro`:

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
import { site } from '../data/site';
---

<BaseLayout
  title={`Page not found — ${site.name}`}
  description="That page doesn't exist. Links back to the homepage, the blog, and the projects index."
  pathname="/404"
>
  <div class="prose">
    <h1>Page not found</h1>
    <p>That page doesn't exist — it may have moved or never existed.</p>
    <ul>
      <li><a href="/">Homepage</a></li>
      <li><a href="/blog">Blog</a></li>
      <li><a href="/projects">Projects</a></li>
    </ul>
  </div>
</BaseLayout>

<style>
  div { margin-top: var(--space-12); }
  ul { padding-left: var(--space-6); }
</style>
```

- [ ] **Step 3: Extend verification**

Add to `scripts/verify-html.mjs`:

```js
await verify('contact/index.html', { jsonLdTypes: [] });
await verify('404.html', { jsonLdTypes: [] });
```

- [ ] **Step 4: Build and verify**

Run: `npm run build && npm run verify:html`
Expected: build succeeds; all seven pages pass.

- [ ] **Step 5: Confirm 404.html is at the dist root**

Run: `ls dist/404.html`
Expected: the file exists. Cloudflare Pages requires it at the root to serve it for unmatched paths.

- [ ] **Step 6: Commit**

```bash
git add src/pages/contact.astro src/pages/404.astro scripts/verify-html.mjs
git commit -m "feat: add contact and 404 pages"
```

---

### Task 14: CI pipeline with Lighthouse budgets and link checking

**Files:**
- Create: `lighthouserc.json`, `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: npm scripts from Task 1, `scripts/verify-html.mjs` from Tasks 9–13
- Produces: a CI pipeline that fails on type errors, failing tests, build errors, missing head tags, shipped JavaScript, broken internal links, or a Lighthouse score below budget.

- [ ] **Step 1: Write the Lighthouse configuration**

Create `lighthouserc.json`. `staticDistDir` makes LHCI serve `dist/` itself, so no separate server is needed:

```json
{
  "ci": {
    "collect": {
      "staticDistDir": "./dist",
      "url": [
        "/",
        "/blog/",
        "/blog/handling-retries-in-go/",
        "/projects/",
        "/projects/rate-limited-payment-gateway/",
        "/contact/"
      ],
      "numberOfRuns": 3
    },
    "assert": {
      "assertions": {
        "categories:performance": ["error", { "minScore": 0.95 }],
        "categories:seo": ["error", { "minScore": 1 }],
        "categories:accessibility": ["error", { "minScore": 0.95 }],
        "categories:best-practices": ["error", { "minScore": 0.95 }]
      }
    },
    "upload": { "target": "filesystem", "outputDir": ".lighthouseci" }
  }
}
```

`numberOfRuns: 3` is there because single-run performance scores are noisy enough to fail a passing build.

- [ ] **Step 2: Run Lighthouse locally before wiring CI**

Never introduce a CI gate you have not seen pass locally:

```bash
npm run build && npx lhci autorun
```

Expected: all assertions pass. If Performance falls below 0.95, stop and investigate before continuing — do not lower the budget to make it pass.

- [ ] **Step 3: Run the link checker locally**

```bash
npx linkinator dist --recurse --silent
```

Expected: no broken links. External links in the example content (the placeholder GitHub URLs) may report 404 — that is expected for placeholder values and is why the CI step below restricts checking to internal links.

- [ ] **Step 4: Write the CI workflow**

Create `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '24'
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Type check
        run: npm run check

      - name: Unit tests
        run: npm test

      - name: Build
        run: npm run build

      - name: Verify built HTML
        run: npm run verify:html

      - name: Check internal links
        run: npx linkinator dist --recurse --silent --skip "^https?://(?!(127\.0\.0\.1|localhost)(:|/|$))"

      - name: Lighthouse
        run: npx lhci autorun
```

The `--skip` regex limits link checking to internal links, while the negative
lookahead deliberately spares localhost. A bare `--skip "^https?://"` looks
right and is a no-op: linkinator serves `dist/` on localhost, so that pattern
matches its own crawl root, and it scans **0 links** while reporting success —
a check that can never fail. External links are the owner's placeholder URLs
until real content lands, and a third-party outage should not fail an unrelated
pull request.

Explicit `url` entries in `lighthouserc.json` matter for the same reason:
`staticDistDir` auto-discovery picked up only `404.html`, so the budgets
reported green while every page that matters went unmeasured.

- [ ] **Step 5: Run the full pipeline locally in sequence**

```bash
npm ci && npm run check && npm test && npm run build && npm run verify:html \
  && npx linkinator dist --recurse --silent --skip "^https?://(?!(127\.0\.0\.1|localhost)(:|/|$))" \
  && npx lhci autorun
```

Expected: every step passes. This is exactly what CI runs.

- [ ] **Step 6: Commit**

```bash
git add lighthouserc.json .github/workflows/ci.yml
git commit -m "ci: add type check, tests, build verification, link check and Lighthouse budgets"
```

---

### Task 15: README with owner prerequisites and authoring guide

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: everything built above
- Produces: the handoff document. The site cannot rank without the Search Console step, so this task is load-bearing, not documentation garnish.

- [ ] **Step 1: Write the README**

Create `README.md` with exactly this content (the outer fence is four
backticks so the nested code blocks below are part of the file):

````markdown
# arisfathur.my.id

Personal portfolio and blog for Aris Fathur Rahman. Static site built with
Astro, deployed on Cloudflare Pages.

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
- `src/content/experience/` — one file per role, `order: 1` is most recent,
  omit `endDate` for your current role
- `src/content/projects/` — one file per project
- `src/content/blog/` — delete both example posts once you have your own
- `src/pages/index.astro` — the intro paragraph
- `src/pages/contact.astro` — contact framing

The tagline in `site.ts` is the single highest-leverage piece of text on the
site: it becomes the homepage `<h1>`, the default meta description, and the
`Person` structured-data description. Maximum 90 characters.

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
````

- [ ] **Step 2: Verify every documented command works**

Run each command in the README's "Local development" section and confirm it behaves as documented. Fix the README if any does not.

- [ ] **Step 3: Verify the TODO grep finds every placeholder**

Run: `grep -rn "TODO(owner)" src/ | wc -l`
Expected: at least 8 matches, spanning `site.ts`, `skills.ts`, all three content directories, `index.astro`, and `contact.astro`. If a file listed in the README has no marker, add one.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: add README with deployment prerequisites and authoring guide"
```

---

## Plan self-review

**Spec coverage** — every spec section mapped to a task:

| Spec section | Implemented by |
|---|---|
| §1 Success criteria | Task 14 (Lighthouse budgets, verify-html), Task 15 (Search Console) |
| §2 Domain / `site.ts` indirection | Task 1 |
| §3 Decisions | Global Constraints; enforced across all tasks |
| §4 Architecture | Tasks 1, 4 (build-time only, no runtime) |
| §5 Repo structure | File Structure table; Tasks 1–15 |
| §6 Content model, drafts, tags | Tasks 3, 4, 5, 11 |
| §7 Routes, trailing slash, robots | Tasks 8–13 |
| §8 SEO layer, JSON-LD, titles | Tasks 6, 9, 11, 12 |
| §9 Error handling | Task 3 (schemas), 4 Step 8 (proven), 9 (verify-html), 14 (link check) |
| §10 Testing | Tasks 1, 2, 3, 5, 6 (unit); 14 (static, Lighthouse, links) |
| §11 Deployment and CI | Tasks 14, 15 |
| §12 Owner prerequisites | Task 15 |
| §13 Out of scope | Documented in Task 15; nothing implemented |
| §14 Design tokens | Task 7 (verbatim) |
| §15 Visual design | Tasks 7, 9, 10, 11, 12 |

**Gaps found and closed during review:**

1. `og:image` and `/favicon.svg` were referenced by the layout several tasks before the assets were created, so every intermediate build pointed at missing files. The asset task was promoted to run before the layout, which removes the forward reference entirely.
2. The spec's §5 named `src/lib/schema.ts` for JSON-LD while §6 described content schemas — two things named "schema". Resolved by splitting into `content-schemas.ts` and `jsonld.ts`, documented at the top of this plan.
3. `sharp` was assumed present as an Astro transitive dependency; Task 8 now installs it explicitly rather than relying on hoisting.
4. Task 4 originally only built successfully. Added Step 8, which deliberately breaks a description to prove the schema rejects it — an untested guard is not a guard.
5. Task 9 similarly gained Step 7, proving the zero-JS check fails on an injected `<script>`.

**Placeholder scan:** no `TBD`, `TODO` (in plan prose), "implement later", "add appropriate error handling", or "similar to Task N" instances. Every code step contains complete code. The `TODO(owner)` markers inside generated content files are intentional deliverables — content the owner must supply — not plan gaps.

**Type consistency verified across tasks:**

- `canonicalUrl(pathname: string): string` — defined Task 2, used Tasks 6, 9
- `formatDate` / `toISODate` — defined Task 2, used Tasks 6, 10, 11
- `getPublishedPosts(entries, { includeDrafts })` — defined Task 5, used Task 11 (index, route, RSS)
- `personSchema()` / `blogPostingSchema()` / `breadcrumbSchema()` — defined Task 6, used Tasks 9, 10, 11, 12
- `BaseLayout` props `{ title, description, pathname, jsonLd?, ogType? }` — defined Task 9, used identically in Tasks 10, 11, 12, 13
- `blogSchema(image)` / `projectSchema()` / `experienceSchema()` — defined Task 3, consumed Task 4
- Entry `id` (not `slug`) used consistently for URL segments in Tasks 10, 11, 12 — matching Astro's content-layer property name
- Font path `/fonts/inter-latin-wght-normal.woff2` identical in Task 7 (`@font-face`) and Task 9 (preload)
