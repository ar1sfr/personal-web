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
**Corrected 2026-08-01, after reading the actual DNS table.** The first draft
of this section was written from `dig` output, which shows Cloudflare's
*flattened* view of proxied records rather than what the zone contains. It
described `A` records to a cPanel host and no live site. Both were wrong. What
is actually true:

- **The site is already live.** The apex returns 200 and serves the real Astro
  build. The custom domain is attached to a Worker named **`personal-web`**,
  visible in DNS as a locked `Worker` record.
- **Deployment is Cloudflare's Git integration.** `origin/main` contains no
  Cloudflare config of any kind, so the build settings exist only in the
  dashboard — unreviewable, and outside version control.
- **`www` is broken.** It is a proxied `CNAME` to the apex with no origin
  behind it, and returns `522`.
- **Mail is broken.** The `MX` record targets the apex, which is proxied and
  serves a Worker, so nothing there answers SMTP. Cloudflare flags it in the
  dashboard. `mail` and `ftp` are proxied CNAMEs to the apex and are equally
  inert. Out of scope, but "untouched" does not mean "working."
- **Unrelated infrastructure:** `ai`, `pve`, `ssh`, and `irgsh` are Cloudflare
  Tunnels to a homelab. Never touched.
- **Stale records:** two `NS` entries pointing at `bromo`/`rinjani.cloudhost.id`,
  left over from the previous DNS host. Inert; cleanup is out of scope.

The nameserver work and the domain attach are therefore already done. What
remains is putting the deploy behind the CI gate, moving its config into the
repository, and fixing `www`.

## 3. Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Platform | Cloudflare Workers Static Assets | Cloudflare's recommended target for new projects; Pages receives no new features. Choosing it now avoids a migration later. |
| Worker name | `personal-web` | Fixed by reality, not chosen: the custom domain is already attached to a Worker of that name. Deploying under any other name creates a second Worker and leaves the live site on the first. |
| Cloudflare Git integration | Disconnected | It runs the build command and nothing else, so it has no view of the tests, HTML verification, link check, or Lighthouse budgets — the exact gap this design exists to close. Left connected alongside Actions, two builds race on every push and the loser can overwrite the winner. |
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

## 5. DNS work

Reduced to a single change by the corrected starting state in §2. The apex is
already attached; there is nothing to cut over.

**Add one Redirect Rule:** hostname equals `www.arisfathur.my.id` → 301 to
`https://arisfathur.my.id`, preserving path and query.

**No records are created or deleted.** An earlier draft called for deleting the
`www` `CNAME` and replacing it with a proxied `AAAA` to `100::`. That pattern
exists for hostnames with no record at all — a Redirect Rule fires on any
proxied hostname in the zone, and the existing `CNAME` already provides one.
Deleting and recreating it would be churn with no effect on the outcome.

This also fixes the `522` on `www`: the rule answers at the edge, so Cloudflare
stops looking for the origin that isn't there.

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
