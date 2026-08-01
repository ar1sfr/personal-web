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
