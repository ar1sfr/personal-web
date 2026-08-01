# Cloudflare Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the deploy of `https://arisfathur.my.id` behind the existing CI gate, move the deployment config into the repository, and fix `www`.

**Architecture:** The site is already live on a Worker named `personal-web`, deployed by Cloudflare's Git integration — which runs only the build command, so a commit that fails tests or a Lighthouse budget ships anyway. This plan replaces that with a GitHub Actions deploy: the `verify` job uploads the `dist/` it validated, a `deploy` job downloads that exact artifact and runs the pinned `wrangler`. The Cloudflare-side build is disconnected so exactly one thing deploys.

**Tech Stack:** Astro 7 (static), Cloudflare Workers Static Assets, Wrangler, GitHub Actions, Vitest.

**Spec:** `docs/superpowers/specs/2026-08-01-cloudflare-deployment-design.md`

## Observed starting state (verified 2026-08-01, not assumed)

This plan was first written against a guess that turned out wrong. What is actually true:

- **The apex is live and correct.** `https://arisfathur.my.id` returns 200 and serves the real Astro build.
- **The Worker is named `personal-web`**, not `personal-website`. It is named after the GitHub repo.
- **The apex custom domain is already attached** — it appears in DNS as a locked `Worker` record.
- **Deployment is Cloudflare's Git integration** (Workers Builds), configured entirely in the dashboard. `origin/main` contains no `wrangler.jsonc`, `wrangler.toml`, or any Cloudflare config. The deploy settings are invisible to the repository.
- **`www` is broken.** It is a proxied `CNAME` to the apex with no origin behind it; requests return `522`.
- **`gh` is not installed** on the working machine. Steps use plain `git` and the GitHub web UI.
- **Unrelated records that must not be touched:** the tunnels `ai`, `pve`, `ssh`, `irgsh`.
- **Known-broken, out of scope:** the `MX` record points at the apex, which is proxied and serves a Worker, so mail is undeliverable. `mail` and `ftp` are proxied CNAMEs to the apex and are equally meaningless. Two `NS` records point at `bromo`/`rinjani.cloudhost.id`, leftovers from the previous DNS host. None of these are fixed here.

## Global Constraints

- Node `>=22.12.0` per `package.json` engines; CI pins `node-version: '24'`.
- The site ships **zero client-side JavaScript**. `scripts/verify-html.mjs` enforces this and the Worker must not reintroduce it via a `main` script.
- Lighthouse budgets are gates, not targets: Performance ≥ 95, SEO = 100, Accessibility ≥ 95, Best Practices ≥ 95.
- `src/data/site.ts` is the single source of truth for the hostname. Never hard-code `arisfathur.my.id` in application code. Config files and docs may name it.
- The Worker name is **`personal-web`**. Deploying under any other name creates a second Worker and leaves the domain attached to the first.
- The apex is canonical; `www` 301s to it.
- **Mail records are never touched**, broken though they are.
- Astro config values this plan depends on, verbatim: `trailingSlash: 'never'`, `build: { format: 'directory' }`, `site: site.url`.
- Tasks 4, 5, 7 and 9 Step 5 are performed by the repository owner in a dashboard. An agent cannot complete them and must stop and hand off.

## File Structure

| File | Responsibility |
|---|---|
| `wrangler.jsonc` (create) | Declares the Worker: name, compatibility date, and how `dist/` is served. Moves deploy config out of the dashboard and into version control. |
| `tests/deploy.test.ts` (create) | Locks the coupling between Astro's URL generation and Cloudflare's asset routing, guards the no-script promise, and pins the Worker name. |
| `.github/workflows/ci.yml` (modify) | Gains an artifact upload on `verify` and a `deploy` job gated on it. |
| `package.json` (modify) | Pins `wrangler` in `devDependencies`. |
| `README.md` (modify) | Replaces the Cloudflare Pages instructions with what actually ships. |

## Ordering

The sequence avoids ever having two deployers or a broken live site:

1. Tasks 1–3 land on a branch. Pull requests do not deploy, so nothing changes in production.
2. Task 4 puts the secrets in place.
3. Task 5 disconnects the Cloudflare build. Auto-deploy pauses; the site keeps serving the last version.
4. Task 6 merges, and Actions takes over.

---

### Task 1: Wrangler configuration

**Files:**
- Create: `wrangler.jsonc`
- Create: `tests/deploy.test.ts`
- Modify: `package.json` (add `wrangler` to `devDependencies`)

**Interfaces:**
- Consumes: `astro.config.mjs`'s default export (`trailingSlash`, verified importable from a `.ts` test under `astro check`).
- Produces: `wrangler.jsonc` declaring Worker name `personal-web`. Task 2 deploys it.

- [ ] **Step 1: Write the failing test**

Create `tests/deploy.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import astroConfig from '../astro.config.mjs';

/**
 * wrangler.jsonc documents each non-obvious setting with a full-line comment.
 * No value in the file contains "//", so dropping lines whose first non-space
 * characters are "//" parses it as plain JSON without adding a JSONC parser.
 */
function readWranglerConfig() {
  const path = fileURLToPath(new URL('../wrangler.jsonc', import.meta.url));
  const source = readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('//'))
    .join('\n');
  return JSON.parse(source);
}

describe('wrangler config', () => {
  const config = readWranglerConfig();

  it('deploys to the Worker the domain is attached to', () => {
    // The custom domain arisfathur.my.id is bound to a Worker named
    // `personal-web`. Deploying under a different name silently creates a
    // second Worker and leaves the live site on the old one.
    expect(config.name).toBe('personal-web');
  });

  it('serves the Astro build output', () => {
    expect(config.assets.directory).toBe('./dist');
  });

  it('ships no Worker script', () => {
    // The site is fully static. A `main` entry would run JavaScript on every
    // request to serve files Cloudflare already serves directly, and would
    // quietly undo the zero-JS property verify-html.mjs enforces.
    expect(config.main).toBeUndefined();
  });

  it('serves the 404 page with a 404 status', () => {
    // dist/404.html is emitted by src/pages/404.astro. Without this, unknown
    // paths get Cloudflare's generic error and the wrong status code.
    expect(config.assets.not_found_handling).toBe('404-page');
  });

  it('handles trailing slashes the way Astro generates URLs', () => {
    // These are one decision spread across two files. Astro's
    // `trailingSlash: 'never'` makes every canonical URL slashless, so the
    // edge must redirect the same direction or it will fight the canonical
    // tags. Changing either file alone fails here rather than silently
    // shipping the contradiction.
    const astroToCloudflare = {
      never: 'drop-trailing-slash',
      always: 'force-trailing-slash',
      ignore: 'auto-trailing-slash',
    } as const;

    const expected =
      astroToCloudflare[astroConfig.trailingSlash as keyof typeof astroToCloudflare];

    expect(expected).toBeDefined();
    expect(config.assets.html_handling).toBe(expected);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/deploy.test.ts`
Expected: FAIL — `ENOENT: no such file or directory, open '.../wrangler.jsonc'`

- [ ] **Step 3: Create the Wrangler config**

Create `wrangler.jsonc`:

```jsonc
{
  // Must match the existing Worker the custom domain is attached to.
  "name": "personal-web",
  "compatibility_date": "2026-08-01",
  // No "main": the site is fully static, so no Worker code runs per request.
  "assets": {
    "directory": "./dist",
    // Matches Astro's `trailingSlash: 'never'`. The default
    // (auto-trailing-slash) would redirect /experience to /experience/ for
    // directory-format output, contradicting the canonical tags.
    "html_handling": "drop-trailing-slash",
    // Serves dist/404.html with a real 404 status.
    "not_found_handling": "404-page"
  }
}
```

- [ ] **Step 4: Install the pinned Wrangler**

Run: `npm install --save-dev wrangler`

This adds `wrangler` to `devDependencies` and updates `package-lock.json`. CI installs the same version via `npm ci`, and it gives you a local `npx wrangler rollback`.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run tests/deploy.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 6: Run the full gate**

Run: `npm run check && npm test && npm run build && npm run verify:html`
Expected: `astro check` reports 0 errors; all tests pass; build succeeds; HTML verification passes.

- [ ] **Step 7: Confirm the built 404 page exists**

Run: `ls dist/404.html`
Expected: the file is listed. `not_found_handling: "404-page"` depends on it.

- [ ] **Step 8: Commit**

```bash
git add wrangler.jsonc tests/deploy.test.ts package.json package-lock.json
git commit -m "feat: bring the Cloudflare deploy config into the repo

The Worker was deployed by Cloudflare's Git integration with its build
settings living only in the dashboard, invisible to this repository and
unreviewable. This puts them in version control.

Serves dist/ with drop-trailing-slash to match Astro's trailingSlash:
'never', and 404-page handling so unknown paths get the real 404 with a
404 status. No main script, so nothing runs at request time.

tests/deploy.test.ts derives the expected html_handling from the Astro
config rather than hard-coding it, and pins the Worker name, so the
mismatch that would deploy to a second Worker fails CI instead."
```

---

### Task 2: Deploy job in CI

**Files:**
- Modify: `.github/workflows/ci.yml:37-39` (append artifact upload to `verify`), then append a new `deploy` job.

**Interfaces:**
- Consumes: `wrangler.jsonc` from Task 1; repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` created in Task 4.
- Produces: an artifact named `dist`, and a deployed Worker named `personal-web`.

- [ ] **Step 1: Add the artifact upload to the `verify` job**

Append to the end of the `verify` job's `steps` in `.github/workflows/ci.yml`, after the `Lighthouse` step:

```yaml
      - name: Upload build output
        uses: actions/upload-artifact@v4
        with:
          name: dist
          path: dist
          retention-days: 1
          if-no-files-found: error
```

`if-no-files-found: error` matters — without it a build that silently produced nothing would upload an empty artifact and deploy an empty site.

- [ ] **Step 2: Add the `deploy` job**

Append to `.github/workflows/ci.yml`, at the same indentation as `verify:`:

```yaml
  deploy:
    needs: verify
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '24'
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Download the verified build output
        uses: actions/download-artifact@v4
        with:
          name: dist
          path: dist

      - name: Deploy to Cloudflare Workers
        run: npx wrangler deploy
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
```

The job downloads `dist` rather than rebuilding, so the bytes deployed are the bytes Lighthouse and the HTML verification passed. `needs: verify` means any failing check blocks the deploy. The `if` condition keeps pull requests from deploying.

- [ ] **Step 3: Validate the workflow structure**

Run:

```bash
node -e "
const s = require('fs').readFileSync('.github/workflows/ci.yml', 'utf8');
if (!/^  deploy:\$/m.test(s)) throw new Error('deploy job is not at job level');
if (!/^    needs: verify\$/m.test(s)) throw new Error('missing needs: verify');
if (!/github.ref == 'refs\/heads\/main'/.test(s)) throw new Error('missing main-branch guard');
if (!/name: dist/.test(s)) throw new Error('artifact name mismatch');
console.log('workflow structure OK');
"
```

Expected: `workflow structure OK`. This checks structure only — no YAML parser is available without adding a dependency, and the real proof is Task 6 Step 2, where a pull request must run `verify` without running `deploy`.

- [ ] **Step 4: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: deploy to Cloudflare Workers after the gate passes

The verify job uploads its dist/ as an artifact and deploy downloads it,
so production gets the exact bytes that passed HTML verification, link
checking, and the Lighthouse budgets rather than a second build.

Cloudflare's Git integration ran only the build command, so a commit
failing tests or a Lighthouse budget deployed anyway. needs: verify plus
a push-to-main condition closes that."
```

---

### Task 3: Correct the README

**Files:**
- Modify: `README.md` — the "Deployment setup (one-time)" section, and the Cloudflare Pages sentence in "Publishing a blog post".

- [ ] **Step 1: Fix the publishing note**

In the "Publishing a blog post" section, replace:

```
4. Remove `draft: true`, commit, push. Cloudflare Pages deploys on push
   to `main`.
```

with:

```
4. Remove `draft: true`, commit, push. CI deploys to Cloudflare Workers on
   push to `main`, but only if every check passes.
```

- [ ] **Step 2: Replace the deployment section**

Replace the whole "Deployment setup (one-time)" section with:

```markdown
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
```

- [ ] **Step 3: Verify no stale Pages references remain**

Run: `grep -rn -i "cloudflare pages" README.md`
Expected: no output.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: README describes the Workers deploy, not Pages"
```

---

### Task 4: [OWNER] Cloudflare token and GitHub secrets

An agent cannot do this. Stop and hand off; resume at Task 5 once both secrets exist.

- [ ] **Step 1: Copy the Account ID**

<https://dash.cloudflare.com> → your account → **Workers & Pages**. The **Account ID** is in the right-hand sidebar, a 32-character hex string. It is also the first path segment of the dashboard URL.

- [ ] **Step 2: Create the API token**

Profile icon (top right) → **My Profile** → **API Tokens** → **Create Token**.

- **Edit Cloudflare Workers** template → **Use template**.
- **Account Resources:** Include → your account (not "All accounts").
- **Zone Resources:** Include → Specific zone → `arisfathur.my.id`.
- Leave TTL and IP filtering empty.
- **Continue to summary** → **Create Token**.

The template grants Workers Scripts edit, Workers KV and R2 edit, Account Settings read, and Workers Routes edit on the selected zone. It does not grant DNS edit, which this plan never needs — the custom domain is already attached.

- [ ] **Step 3: Copy the token immediately**

Cloudflare shows it **once**. If you lose it, delete the token and create a new one; it cannot be retrieved.

- [ ] **Step 4: Add both secrets to GitHub**

<https://github.com/ar1sfr/personal-web> → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**. Exactly these names — the workflow references them verbatim, and a typo surfaces as an authentication error rather than "secret not found":

| Name | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | the token from Step 3 |
| `CLOUDFLARE_ACCOUNT_ID` | the ID from Step 1 |

- [ ] **Step 5: Confirm**

The Actions secrets page lists both names. Values show as hidden — that is correct.

---

### Task 5: [OWNER] Disconnect Cloudflare's Git integration

An agent cannot do this. Do it **after** Task 4 and **before** Task 6, so there is never a moment with two things deploying the same Worker.

Why: Cloudflare Workers Builds runs the build command and nothing else. It has no view of the tests, the HTML verification, the link check, or the Lighthouse budgets. Leaving it connected alongside GitHub Actions means two builds race on every push, and the loser's output can overwrite the winner's.

- [ ] **Step 1: Find the build settings**

<https://dash.cloudflare.com> → **Workers & Pages** → **personal-web** → **Settings** → **Build**.

- [ ] **Step 2: Disconnect the repository**

Choose **Disconnect** (or **Manage** → disconnect) for the connected GitHub repository.

This does **not** delete the Worker, its current deployment, or its custom domain. The site keeps serving. Only automatic building from Cloudflare's side stops.

- [ ] **Step 3: Confirm the site is still up**

Run: `curl -sI https://arisfathur.my.id | head -1`
Expected: `200`. Disconnecting a build pipeline does not touch what is deployed. If this is anything other than 200, stop and report before merging anything.

---

### Task 6: Merge and hand deploys to Actions

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces: a deploy performed by GitHub Actions.

`gh` is not installed, so these steps use plain `git` and the GitHub web UI. Installing it (`brew install gh`) is optional and changes nothing about the outcome.

- [ ] **Step 1: Push the branch**

```bash
git push -u origin deploy/cloudflare-workers
```

- [ ] **Step 2: Open a pull request and confirm it does NOT deploy**

Open the pull request from the link `git push` prints, then watch the checks at <https://github.com/ar1sfr/personal-web/actions>.

Expected: `verify` runs and passes. **`deploy` does not run.** If `deploy` runs on a pull request, the `if:` condition from Task 2 Step 2 is wrong — fix it before merging.

- [ ] **Step 3: Merge**

Squash-merge the pull request in the web UI, then locally:

```bash
git checkout main && git pull --ff-only
```

- [ ] **Step 4: Watch the deploy**

<https://github.com/ar1sfr/personal-web/actions> — the push to `main` runs `verify`, then `deploy`.

Expected: both succeed, and the `Deploy to Cloudflare Workers` step's log ends with Wrangler reporting the uploaded version.

- [ ] **Step 5: Confirm the deploy came from Actions**

Run: `npx wrangler deployments list`
Expected: the most recent deployment is minutes old. Cloudflare records the deploy source; the newest entry should no longer be attributed to a Cloudflare-side build.

---

### Task 7: [OWNER] Fix `www`

An agent cannot do this. It is independent of Tasks 1–6 and can be done at any point.

`www.arisfathur.my.id` currently returns `522`: it is a proxied `CNAME` to the apex, so Cloudflare accepts the request and then finds no origin behind it.

**Do not delete the CNAME, and do not add an `AAAA` record.** A Redirect Rule fires on any proxied hostname in the zone, and the CNAME already provides one. The `100::` discard-address pattern is for hostnames that have no record at all; this one does.

- [ ] **Step 1: Create the redirect rule**

<https://dash.cloudflare.com> → `arisfathur.my.id` → **Rules** → **Redirect Rules** → **Create rule**.

| Field | Value |
|---|---|
| Rule name | `www to apex` |
| When incoming requests match | Custom filter expression |
| Field / Operator / Value | `Hostname` / `equals` / `www.arisfathur.my.id` |
| Type | Dynamic |
| Expression | `concat("https://arisfathur.my.id", http.request.uri.path)` |
| Status code | `301` |
| Preserve query string | **checked** |

**Deploy**.

301 rather than 302: a permanent redirect passes ranking signals to the apex, which is the point. Preserving the path means `www.arisfathur.my.id/experience` lands on `/experience` rather than the homepage.

- [ ] **Step 2: Hand back for verification**

---

### Task 8: Verify the live domain

- [ ] **Step 1: Run the full checklist**

```bash
echo "--- apex status ---";      curl -sI https://arisfathur.my.id | head -1
echo "--- apex title ---";       curl -s https://arisfathur.my.id | grep -o '<title>[^<]*</title>'
echo "--- www redirect ---";     curl -sI https://www.arisfathur.my.id | grep -iE '^(HTTP|location)'
echo "--- www path kept ---";    curl -sI https://www.arisfathur.my.id/experience | grep -i '^location'
echo "--- /experience ---";      curl -sI https://arisfathur.my.id/experience | head -1
echo "--- /experience/ ---";     curl -sI https://arisfathur.my.id/experience/ | grep -iE '^(HTTP|location)'
echo "--- 404 status ---";       curl -sI https://arisfathur.my.id/no-such-page | head -1
echo "--- sitemap ---";          curl -s https://arisfathur.my.id/sitemap-index.xml | head -c 200
echo "--- robots ---";           curl -s https://arisfathur.my.id/robots.txt
echo "--- tunnels alive ---";    dig +short ai.arisfathur.my.id | head -2
echo "--- mail record ---";      dig +short MX arisfathur.my.id
```

Expected:

| Check | Expected |
|---|---|
| apex status | `200` |
| apex title | `<title>Aris Fathur Rahman — Software Engineer</title>` |
| www redirect | `301` with `location: https://arisfathur.my.id/` |
| www path kept | `location: https://arisfathur.my.id/experience` |
| `/experience` | `200` |
| `/experience/` | `3xx` with `location` ending `/experience` |
| 404 status | `404` |
| sitemap | valid sitemap XML |
| robots | the expected robots content |
| tunnels alive | resolves — confirms nothing collateral was broken |
| mail record | `0 _dc-mx.f524fa3fb996.arisfathur.my.id.` — unchanged, still broken, still out of scope |

- [ ] **Step 2: Report actual output, not a summary**

Paste the real command output. If any row disagrees, say which and stop rather than reporting success. Allow a few minutes for rule propagation before treating a `www` failure as real.

---

### Task 9: Close the duplicate origin and submit the sitemap

**Files:**
- Modify: `wrangler.jsonc` (add `"workers_dev": false`)

Do this only after Task 8 passes.

- [ ] **Step 1: Check whether a workers.dev URL is serving the site**

Run: `npx wrangler deployments list`

The Worker's `workers.dev` URL, if enabled, is `personal-web.<subdomain>.workers.dev`. Find `<subdomain>` under Workers & Pages → your account → the workers.dev subdomain shown in the sidebar, then:

```bash
curl -sI https://personal-web.<subdomain>.workers.dev/ | head -1
```

If it returns `200`, continue. If it does not resolve, workers.dev is already off — skip to Step 5.

- [ ] **Step 2: Disable the workers.dev route**

Add to `wrangler.jsonc`, as a sibling of `"name"`:

```jsonc
  // The custom domain is canonical. Leaving the workers.dev URL enabled
  // publishes a second, identical copy of every page on a hostname Google
  // can index, which is exactly the duplicate-content split the apex-vs-www
  // redirect exists to prevent.
  "workers_dev": false,
```

- [ ] **Step 3: Run the tests**

Run: `npm test`
Expected: PASS. `tests/deploy.test.ts` ignores full-line comments, so the added block does not break parsing.

- [ ] **Step 4: Commit, push, and confirm**

```bash
git add wrangler.jsonc
git commit -m "chore: disable the workers.dev URL

An identical copy of the site on workers.dev is a second indexable
origin, the same duplicate-content problem the www redirect solves."
git push
```

Then confirm at <https://github.com/ar1sfr/personal-web/actions> that the deploy succeeded, and:

```bash
curl -sI https://personal-web.<subdomain>.workers.dev/ | head -1
curl -sI https://arisfathur.my.id | head -1
```

Expected: workers.dev no longer serves the site; the apex still returns `200`.

- [ ] **Step 5: [OWNER] Submit to Google Search Console**

<https://search.google.com/search-console> → **Add property** → **Domain** → `arisfathur.my.id`.

Verification is a `TXT` record: Cloudflare → DNS → Records → Add record → type `TXT`, name `@`, content = the string Google provides. Then **Verify**.

Once verified: **Sitemaps** → submit `sitemap-index.xml`.

This is the step the portfolio spec calls "required, not optional". A correct site Google has not been told about stays invisible for weeks.

---

## Rollback

If a deploy breaks production:

```bash
npx wrangler rollback
```

Or Workers & Pages → `personal-web` → **Deployments** → last good version → **Rollback**. Every deploy is versioned automatically.

## Deliberately not fixed here

The broken `MX` record, the meaningless `mail` and `ftp` CNAMEs, and the stale `cloudhost.id` `NS` records. Each is a real problem and none of them is this deployment's problem. Mail in particular cannot work while the `MX` target is a proxied hostname — worth its own task.
