# Cloudflare Deployment — Design Spec

- **Date:** 2026-08-01
- **Owner:** Aris Fathur Rahman
- **Domain:** `arisfathur.my.id`
- **Status:** Approved, ready for implementation planning
- **Supersedes:** the `Hosting | Cloudflare Pages` row in §3 of
  `2026-08-01-personal-portfolio-website-design.md`, and every mention of
  Cloudflare Pages in `README.md`

## 1. Goal

Put the existing Astro site live at `https://arisfathur.my.id`, served from
Cloudflare, deployed automatically on every push to `main` — but only when the
full CI gate passes.

### Success criteria

Verified by the checklist in §7, not by eyeballing the homepage:

1. `https://arisfathur.my.id` returns the real site with HTTP 200.
2. `https://www.arisfathur.my.id` returns HTTP 301 to the apex.
3. `/experience` returns 200; `/experience/` redirects to `/experience`.
4. A nonexistent path returns the site's 404 page **with a 404 status**.
5. `/sitemap-index.xml` and `/robots.txt` are reachable.
6. A push to `main` that fails any CI step does not deploy.
7. Mail delivery for the domain is unchanged.
8. The `workers.dev` URL no longer serves the site once the domain is live.

### Non-goals

Preview deployments per pull request, custom response headers, moving the
registrar, and any change to mail routing. Each is justified in §8.

## 2. Starting state

Established by inspection on 2026-08-01, not assumed:

- **Repo:** `git@github.com:ar1sfr/personal-web.git`, branch `main`. Astro 7,
  static output to `dist/`, `site.url` already `https://arisfathur.my.id`,
  `trailingSlash: 'never'`, `build.format: 'directory'`.
- **CI:** `.github/workflows/ci.yml` runs type check, unit tests, production
  build, HTML verification, internal link check, and Lighthouse budgets. It
  does not deploy.
- **DNS:** the zone is already delegated to Cloudflare nameservers
  (`dorthy`/`kip.ns.cloudflare.com`).
- **Current web records:** apex and `www` are proxied `A` records pointing at a
  cPanel host that serves only cPanel's `defaultwebpage.cgi` placeholder. There
  is no live site to preserve.
- **Mail:** an `MX` record exists for cPanel-managed mail. Out of scope and not
  to be touched.

The nameserver work is therefore already done. What remains is a deploy
pipeline and a records cutover.

## 3. Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Platform | Cloudflare Workers Static Assets | Cloudflare's recommended target for new projects; Pages receives no new features. Choosing it now avoids a migration later. |
| Worker script | None (`main` omitted) | The site is fully static. A script would run JavaScript per request to serve files Cloudflare can serve directly. |
| Build location | GitHub Actions | Cloudflare's Git integration runs only the build command, so a commit failing tests or Lighthouse budgets would still go live. Deploying from Actions makes the existing CI gate real. |
| Deployed artifact | The `dist/` uploaded by the `verify` job | Deploying the exact bytes CI validated removes build drift between the gate and production, and avoids a second build. |
| `html_handling` | `drop-trailing-slash` | Matches Astro's `trailingSlash: 'never'`. The default `auto-trailing-slash` would redirect `/experience` → `/experience/` against directory output, contradicting the canonical tags CI enforces. |
| `not_found_handling` | `404-page` | Serves `src/pages/404.astro` with a real 404 status instead of Cloudflare's generic error. |
| Apex vs `www` | Apex canonical, `www` 301s to it | Two hostnames serving identical HTML split ranking signals. Consistent with the portfolio spec. |
| `www` mechanism | Proxied `AAAA` → `100::` plus a Redirect Rule | A record must exist for Cloudflare to terminate the request and fire the rule. `100::` is Cloudflare's documented discard address; no origin is involved. |
| API token scope | `Edit Cloudflare Workers`, account-scoped | Least privilege. The custom domain is attached once by hand, so the token never needs DNS or zone write access. |
| `workers.dev` URL | Enabled for the first deploy, disabled after cutover | The throwaway URL lets the Worker be smoke-tested before any DNS change, so a config mistake never lands on the live domain. Left enabled afterwards it is a second indexable origin serving identical HTML — the same duplicate-content split the `www` redirect exists to prevent. |
| Rollback | Built-in Worker versions | Every deploy is versioned. Recovery is `wrangler rollback` or one dashboard click, with nothing to set up in advance. |

## 4. Deploy pipeline

**`wrangler.jsonc`** at the repo root:

```jsonc
{
  "name": "personal-website",
  "compatibility_date": "2026-08-01",
  "assets": {
    "directory": "./dist",
    "html_handling": "drop-trailing-slash",
    "not_found_handling": "404-page"
  }
}
```

No `main` field, so no Worker code runs at request time.

**`.github/workflows/ci.yml`** gains one job:

- The existing `verify` job uploads `dist/` as a build artifact after its
  Lighthouse step.
- A new `deploy` job declares `needs: verify`, is conditional on
  `github.ref == 'refs/heads/main'` and `github.event_name == 'push'`,
  downloads the artifact, and runs `npx wrangler deploy`.

The deploy step calls `wrangler` directly rather than through
`cloudflare/wrangler-action`. The action resolves its own Wrangler version,
which would drift from the one pinned in `devDependencies`; calling the pinned
binary means CI and local `wrangler rollback` are always the same version, and
keeps the deploy path free of an extra dependency.

Pull requests run `verify` and stop there. `needs: verify` means any failing
step — types, tests, build, HTML verification, links, or a Lighthouse
budget — blocks the deploy.

**Repository secrets:** `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

**Dependency:** `wrangler` pinned in `devDependencies` so local and CI runs
use the same version.

## 5. DNS cutover

Order matters — step 3 fails while step 1's records exist.

1. Delete the proxied `A` records for the apex and for `www`. Both point at the
   empty cPanel host.
2. Confirm the `MX` record and all mail-related records are untouched.
3. Worker → Settings → Domains & Routes → add custom domain
   `arisfathur.my.id`. Cloudflare creates and manages the record itself.
4. Add a proxied `AAAA` record: `www` → `100::`.
5. Add a Redirect Rule: hostname equals `www.arisfathur.my.id` → 301 to
   `https://arisfathur.my.id` preserving path and query.

**Consequence to state plainly:** after step 3 the cPanel hosting no longer
serves the website. If mail runs through that account, it continues to.

## 6. Failure handling

All build-time failures are already handled by CI and are unchanged by this
work. What this design adds:

- **Bad deploy reaching production:** roll back to the previous Worker version.
- **Deploy step fails after `verify` passed** (expired token, Cloudflare
  outage): production keeps serving the previous version. The site does not go
  down; the change simply does not land.
- **Custom domain conflict during cutover:** Cloudflare refuses to add the
  domain rather than silently overwriting DNS. Resolve by completing step 1.

## 7. Verification checklist

Run after the cutover and record the actual output:

| Check | Expected |
|---|---|
| `curl -sI https://arisfathur.my.id` | `200` |
| `curl -s https://arisfathur.my.id \| head` | the real site's HTML, not `defaultwebpage.cgi` |
| `curl -sI https://www.arisfathur.my.id` | `301` with `location: https://arisfathur.my.id/` |
| `curl -sI https://arisfathur.my.id/experience` | `200` |
| `curl -sI https://arisfathur.my.id/experience/` | redirect to `/experience` |
| `curl -sI https://arisfathur.my.id/no-such-page` | `404` |
| `curl -s https://arisfathur.my.id/sitemap-index.xml` | valid sitemap XML |
| `curl -s https://arisfathur.my.id/robots.txt` | expected robots content |
| `dig MX arisfathur.my.id` | unchanged from §2 |

Then submit `https://arisfathur.my.id/sitemap-index.xml` to Google Search
Console, per the portfolio spec's success criteria.

## 8. Out of scope

- **Per-PR preview deployments.** `npm run dev` covers a solo workflow. Worth
  adding if the repo starts taking outside contributions.
- **Custom response headers (`_headers`).** Lighthouse runs against `dist`
  locally, so Best Practices is not gated on them. A reasonable follow-up.
- **Registrar transfer.** Cloudflare Registrar does not support `.my.id`, and
  the nameservers are already delegated. Nothing to gain.
- **Mail.** Not touched, and verified unchanged in §7.

## 9. Documentation to update

`README.md` §"Deployment setup (one-time)" and the publishing note that says
"Cloudflare Pages deploys on push to `main`" both become wrong when this lands.
Both are corrected as part of the implementation, not afterwards.
