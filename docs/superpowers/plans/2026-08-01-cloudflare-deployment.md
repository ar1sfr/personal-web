# Cloudflare Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve the existing Astro site at `https://arisfathur.my.id` from Cloudflare Workers Static Assets, deployed automatically on every push to `main` that passes the full CI gate.

**Architecture:** A static-assets-only Worker with no script — `wrangler.jsonc` points Cloudflare at `dist/`, so no JavaScript runs at request time. The existing `verify` CI job uploads its validated `dist/` as an artifact; a new `deploy` job downloads that exact artifact and runs the pinned `wrangler` binary. The Worker is proven on its `workers.dev` URL *before* any DNS record changes, so the cutover is the last and smallest step.

**Tech Stack:** Astro 7 (static), Cloudflare Workers Static Assets, Wrangler, GitHub Actions, Vitest.

**Spec:** `docs/superpowers/specs/2026-08-01-cloudflare-deployment-design.md`

## Global Constraints

- Node `>=22.12.0` per `package.json` engines; CI pins `node-version: '24'`.
- The site ships **zero client-side JavaScript**. `scripts/verify-html.mjs` enforces this and the Worker must not reintroduce it via a `main` script.
- Lighthouse budgets are gates, not targets: Performance ≥ 95, SEO = 100, Accessibility ≥ 95, Best Practices ≥ 95.
- `src/data/site.ts` is the single source of truth for the hostname. Never hard-code `arisfathur.my.id` in application code. Config files and docs may name it.
- The apex is canonical; `www` 301s to it.
- **Mail records (`MX` and anything mail-related) are never touched.**
- Astro config values this plan depends on, verbatim: `trailingSlash: 'never'`, `build: { format: 'directory' }`, `site: site.url`.
- Tasks 4, 6 and 8 are performed by the repository owner in the Cloudflare and GitHub dashboards. An agent cannot complete them and must stop and hand off.

## File Structure

| File | Responsibility |
|---|---|
| `wrangler.jsonc` (create) | Declares the Worker: name, compatibility date, and how `dist/` is served. The only Cloudflare config in the repo. |
| `tests/deploy.test.ts` (create) | Locks the coupling between Astro's URL generation and Cloudflare's asset routing, and guards the no-script promise. |
| `.github/workflows/ci.yml` (modify) | Gains an artifact upload on `verify` and a `deploy` job gated on it. |
| `package.json` (modify) | Pins `wrangler` in `devDependencies`. |
| `README.md` (modify) | Replaces the Cloudflare Pages instructions with what actually ships. |

---

### Task 1: Wrangler configuration

**Files:**
- Create: `wrangler.jsonc`
- Create: `tests/deploy.test.ts`
- Modify: `package.json` (add `wrangler` to `devDependencies`)

**Interfaces:**
- Consumes: `astro.config.mjs`'s default export (`trailingSlash`, verified importable from a `.ts` test under `astro check`).
- Produces: `wrangler.jsonc` with Worker name `personal-website`. Task 2 deploys it; Task 6 attaches a domain to that exact name.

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
  "name": "personal-website",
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
Expected: PASS, 4 tests.

- [ ] **Step 6: Run the full gate**

Run: `npm run check && npm test && npm run build && npm run verify:html`
Expected: `astro check` reports 0 errors; all tests pass; build succeeds; HTML verification passes.

- [ ] **Step 7: Confirm the built 404 page exists**

Run: `ls dist/404.html`
Expected: the file is listed. `not_found_handling: "404-page"` depends on it.

- [ ] **Step 8: Commit**

```bash
git add wrangler.jsonc tests/deploy.test.ts package.json package-lock.json
git commit -m "feat: add Cloudflare Workers static assets config

Serves dist/ with drop-trailing-slash to match Astro's trailingSlash:
'never', and 404-page handling so unknown paths get the real 404 with a
404 status. No main script, so nothing runs at request time.

tests/deploy.test.ts derives the expected html_handling from the Astro
config rather than hard-coding it, so changing one file without the
other fails CI."
```

---

### Task 2: Deploy job in CI

**Files:**
- Modify: `.github/workflows/ci.yml:37-39` (append artifact upload to `verify`), then append a new `deploy` job.

**Interfaces:**
- Consumes: `wrangler.jsonc` from Task 1; repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` created in Task 4.
- Produces: an artifact named `dist`, and a deployed Worker named `personal-website`.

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

- [ ] **Step 3: Validate the workflow file parses**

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

Expected: `workflow structure OK`. This checks structure only — no YAML parser is available without adding a dependency, and the real proof is Step 2 of Task 5, where a pull request must run `verify` without running `deploy`.

- [ ] **Step 4: Confirm the deploy job cannot run before its gate**

Read the file back and check three things by eye:
1. `deploy` is a sibling of `verify` under `jobs:`, indented two spaces.
2. `needs: verify` is present.
3. The `if:` line names both `push` and `refs/heads/main`.

Expected: all three true. There is no way to test this locally — getting it wrong means either deploying from pull requests or deploying past a red build.

- [ ] **Step 5: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: deploy to Cloudflare Workers after the gate passes

The verify job uploads its dist/ as an artifact and deploy downloads it,
so production gets the exact bytes that passed HTML verification, link
checking, and the Lighthouse budgets rather than a second build.

needs: verify plus a push-to-main condition means a red build or a pull
request cannot reach production."
```

---

### Task 3: Correct the README

**Files:**
- Modify: `README.md` — the "Deployment setup (one-time)" section, and the Cloudflare Pages sentence in "Publishing a blog post".

**Interfaces:**
- Consumes: the final shape of Tasks 1 and 2.
- Produces: nothing code depends on.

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
## Deployment setup (one-time)

The site runs on Cloudflare Workers Static Assets. GitHub Actions builds it,
runs the full gate, and deploys only if everything passes — see
`docs/superpowers/plans/2026-08-01-cloudflare-deployment.md` for the
step-by-step with dashboard screenshots' worth of detail.

1. **Cloudflare API token:** My Profile → API Tokens → Create Token → the
   "Edit Cloudflare Workers" template, scoped to this account and the
   `arisfathur.my.id` zone.
2. **GitHub secrets:** repository Settings → Secrets and variables → Actions.
   Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
3. **First deploy:** push to `main`. The Worker is created and served at
   `personal-website.<subdomain>.workers.dev`. Check it there before touching
   DNS.
4. **Domain:** delete the apex and `www` `A` records, then Worker → Settings
   → Domains & Routes → add `arisfathur.my.id`. For `www`, add a proxied
   `AAAA` record to `100::` and a Redirect Rule 301'ing it to the apex. Leave
   every mail record alone.
5. **Google Search Console — required, not optional.** Verify the domain,
   then submit `https://arisfathur.my.id/sitemap-index.xml`. A technically
   sound site Google has not been told about still takes weeks to appear.
   Skipping this step is the single most common reason a new site does not
   show up.

Rollback is `npx wrangler rollback`, or one click in the dashboard.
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

### Task 4: **[OWNER]** Cloudflare token and GitHub secrets

An agent cannot do this. Stop here and hand off; resume at Task 5 once the owner confirms both secrets exist.

**Files:** none.

**Interfaces:**
- Produces: repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, consumed by Task 2's workflow.

- [ ] **Step 1: Copy the Account ID**

Go to <https://dash.cloudflare.com> → select your account → **Workers & Pages**. The **Account ID** is in the right-hand sidebar. It is a 32-character hex string. It is also the first path segment of the dashboard URL: `dash.cloudflare.com/<account-id>/...`

This value is not a secret in the cryptographic sense, but store it as one anyway so it is not printed in build logs.

- [ ] **Step 2: Create the API token**

<https://dash.cloudflare.com> → profile icon (top right) → **My Profile** → **API Tokens** → **Create Token**.

- Find **Edit Cloudflare Workers** in the template list → **Use template**.
- **Account Resources:** Include → your account (not "All accounts").
- **Zone Resources:** Include → Specific zone → `arisfathur.my.id` (not "All zones").
- Leave TTL and IP filtering empty.
- **Continue to summary** → **Create Token**.

The template grants Workers Scripts edit, Workers KV and R2 edit, Account Settings read, and Workers Routes edit on the selected zone. It does **not** grant DNS edit — the domain attach in Task 6 is done by hand precisely so the token never needs it.

- [ ] **Step 3: Copy the token immediately**

Cloudflare shows the token **once**. Copy it now. If you lose it, delete the token and create a new one — it cannot be retrieved.

- [ ] **Step 4: Add both secrets to GitHub**

<https://github.com/ar1sfr/personal-web> → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**. Add exactly these two names — the workflow references them verbatim and a typo produces a confusing "authentication error" rather than "secret not found":

| Name | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | the token from Step 3 |
| `CLOUDFLARE_ACCOUNT_ID` | the ID from Step 1 |

- [ ] **Step 5: Confirm**

The Actions secrets page should list both names. Values are write-only and will show as hidden — that is correct, not an error.

---

### Task 5: First deploy and smoke test on `workers.dev`

This deliberately happens **before** any DNS change. If something is wrong with the config, it is wrong on a throwaway URL rather than on the live domain.

**Files:** none — this task merges and observes.

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces: a live Worker at `personal-website.<subdomain>.workers.dev`, and the Worker name Task 6 attaches a domain to.

- [ ] **Step 1: Push the branch and open a pull request**

```bash
git push -u origin deploy/cloudflare-workers
gh pr create --title "Deploy to Cloudflare Workers" --body "Implements docs/superpowers/specs/2026-08-01-cloudflare-deployment-design.md"
```

- [ ] **Step 2: Confirm the pull request runs `verify` and does NOT deploy**

Run: `gh pr checks --watch`
Expected: `verify` runs and passes. **`deploy` does not appear or is skipped.** If `deploy` runs on a pull request, the `if:` condition from Task 2 Step 2 is wrong — fix it before merging.

- [ ] **Step 3: Merge to `main`**

```bash
gh pr merge --squash --delete-branch
```

- [ ] **Step 4: Watch the deploy**

Run: `gh run watch`
Expected: `verify` passes, then `deploy` runs and succeeds. The Wrangler output prints the deployed URL.

- [ ] **Step 5: Record the workers.dev URL**

From the deploy log, note the `https://personal-website.<subdomain>.workers.dev` URL.

- [ ] **Step 6: Smoke test the Worker before touching DNS**

Replace `<url>` with the workers.dev URL:

```bash
curl -sI <url>/ | head -1
curl -sI <url>/experience | head -1
curl -sI <url>/experience/ | head -1
curl -sI <url>/no-such-page | head -1
curl -s <url>/robots.txt | head -3
```

Expected, in order: `200`, `200`, a `3xx` redirect to `/experience`, `404`, and the robots content. If the trailing-slash redirect goes the wrong way, `html_handling` is wrong — fix it before the cutover, not after.

---

### Task 6: **[OWNER]** DNS cutover

An agent cannot do this. Order matters: step 2 fails while step 1's record exists.

**Files:** none.

**Interfaces:**
- Consumes: the Worker named `personal-website` from Task 5.
- Produces: `arisfathur.my.id` serving the site; `www` redirecting to it.

- [ ] **Step 1: Delete the two placeholder web records**

<https://dash.cloudflare.com> → `arisfathur.my.id` → **DNS** → **Records**.

Delete the record for `arisfathur.my.id` (shown as `@` or the bare domain) and the record for `www`. Both resolve to a cPanel host serving nothing but cPanel's default placeholder page.

**Read the Type column; do not assume `A`.** Confirmed on 2026-08-01: `www` is a proxied `CNAME`. Public `dig` output shows `A` records for both names because Cloudflare flattens proxied CNAMEs at the edge — the flattened view is not what the dashboard holds, and the apex may be a CNAME as well.

This matters beyond bookkeeping: a CNAME cannot coexist with any other record type for the same name, so leaving the `www` CNAME in place makes step 3 fail with *"A CNAME record with that host already exists."*

**Do not delete the `MX` record or anything else mail-related.** Before each delete, confirm the Type column does not read `MX`.

- [ ] **Step 2: Attach the custom domain**

**Workers & Pages** → **personal-website** → **Settings** → **Domains & Routes** → **Add** → **Custom domain**.

Enter `arisfathur.my.id` → **Add domain**.

Cloudflare creates and manages the DNS record itself. If it refuses with a conflict error, an `A` record from step 1 still exists.

Certificate issuance takes a minute or two. A brief 5xx or certificate warning in that window is expected, not a failure.

- [ ] **Step 3: Add the `www` placeholder record**

**DNS** → **Records** → **Add record**:

| Field | Value |
|---|---|
| Type | `AAAA` |
| Name | `www` |
| IPv6 address | `100::` |
| Proxy status | **Proxied** (orange cloud) |

`100::` is the IPv6 discard address from RFC 6666. Because the record is proxied, Cloudflare answers the request at the edge and nothing is ever sent to that address. The record exists only so there is something for the redirect rule in step 4 to attach to.

Proxied is not optional here. Grey-clouded, the request would be sent to a black hole and time out.

If Save stays greyed out, the IPv6 address field is empty — it is required. If Save is rejected with *"A CNAME record with that host already exists"*, the `www` CNAME from step 1 is still present; delete it and retry.

- [ ] **Step 4: Add the redirect rule**

**Rules** → **Redirect Rules** → **Create rule**.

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

301 rather than 302: a permanent redirect passes ranking signals to the apex, which is the entire point. Preserving the path means `www.arisfathur.my.id/experience` lands on `/experience`, not the homepage.

- [ ] **Step 5: Tell the agent to run the verification**

Hand back for Task 7.

---

### Task 7: Verify the live domain

**Files:** none.

**Interfaces:**
- Consumes: Tasks 5 and 6.
- Produces: a pass/fail record against the spec's §7 checklist.

- [ ] **Step 1: Run the full checklist**

```bash
echo "--- apex status ---";      curl -sI https://arisfathur.my.id | head -1
echo "--- apex body ---";        curl -s https://arisfathur.my.id | head -c 300
echo "--- www redirect ---";     curl -sI https://www.arisfathur.my.id | grep -iE '^(HTTP|location)'
echo "--- www path kept ---";    curl -sI https://www.arisfathur.my.id/experience | grep -i '^location'
echo "--- /experience ---";      curl -sI https://arisfathur.my.id/experience | head -1
echo "--- /experience/ ---";     curl -sI https://arisfathur.my.id/experience/ | grep -iE '^(HTTP|location)'
echo "--- 404 status ---";       curl -sI https://arisfathur.my.id/no-such-page | head -1
echo "--- sitemap ---";          curl -s https://arisfathur.my.id/sitemap-index.xml | head -c 200
echo "--- robots ---";           curl -s https://arisfathur.my.id/robots.txt
echo "--- mail unchanged ---";   dig +short MX arisfathur.my.id
```

Expected:

| Check | Expected |
|---|---|
| apex status | `200` |
| apex body | the real site's HTML — **not** `defaultwebpage.cgi` |
| www redirect | `301` with `location: https://arisfathur.my.id/` |
| www path kept | `location: https://arisfathur.my.id/experience` |
| `/experience` | `200` |
| `/experience/` | `3xx` with `location` ending `/experience` |
| 404 status | `404` |
| sitemap | valid sitemap XML |
| robots | the expected robots content |
| mail unchanged | `0 _dc-mx.f524fa3fb996.arisfathur.my.id.` — identical to before |

- [ ] **Step 2: Report actual output, not a summary**

Paste the real command output. If any row disagrees with the table, the task is not complete — say which one and stop rather than reporting success.

DNS and certificate propagation can take a few minutes. A failure within the first five minutes after Task 6 is worth one retry before treating it as real.

---

### Task 8: Close the duplicate origin and submit the sitemap

**Files:**
- Modify: `wrangler.jsonc` (add `"workers_dev": false`)

**Interfaces:**
- Consumes: a verified live domain from Task 7.
- Produces: the final deployed state.

Do this **only after Task 7 passes.** Disabling the workers.dev URL before the custom domain works removes your fallback.

- [ ] **Step 1: Disable the workers.dev route**

Add to `wrangler.jsonc`, as a sibling of `"name"`:

```jsonc
  // The custom domain is canonical. Leaving the workers.dev URL enabled
  // publishes a second, identical copy of every page on a hostname Google
  // can index, which is exactly the duplicate-content split the apex-vs-www
  // redirect exists to prevent.
  "workers_dev": false,
```

- [ ] **Step 2: Run the tests**

Run: `npm test`
Expected: PASS. `tests/deploy.test.ts` ignores full-line comments, so the added block does not break parsing.

- [ ] **Step 3: Commit and push**

```bash
git add wrangler.jsonc
git commit -m "chore: disable the workers.dev URL now the domain is live

An identical copy of the site on workers.dev is a second indexable
origin, which is the same duplicate-content problem the www redirect
solves."
git push
```

- [ ] **Step 4: Confirm the deploy and that workers.dev is gone**

```bash
gh run watch
curl -sI https://personal-website.<subdomain>.workers.dev/ | head -1
curl -sI https://arisfathur.my.id | head -1
```

Expected: the deploy succeeds, the workers.dev URL no longer serves the site, and the apex still returns `200`.

- [ ] **Step 5: [OWNER] Submit to Google Search Console**

<https://search.google.com/search-console> → **Add property** → **Domain** → `arisfathur.my.id`.

Verification is a `TXT` record: Cloudflare → `arisfathur.my.id` → DNS → Records → Add record → type `TXT`, name `@`, content = the string Google gives you. Then **Verify** in Search Console.

Once verified: **Sitemaps** → submit `sitemap-index.xml`.

This is the step the portfolio spec calls "required, not optional". A correct site Google has not been told about stays invisible for weeks.

---

## Rollback

If a deploy breaks production at any point after Task 5:

```bash
npx wrangler rollback
```

Or Workers & Pages → `personal-website` → **Deployments** → pick the last good version → **Rollback**. Every deploy is versioned automatically; there is nothing to enable.
