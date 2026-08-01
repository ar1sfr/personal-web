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

  it('tagline is long enough to serve as the homepage meta description', () => {
    // The tagline becomes the homepage <meta name="description">, so it is
    // subject to the same 50-character floor the content schema enforces on
    // Markdown descriptions. Below it, Google replaces the description with
    // text of its own choosing.
    expect(site.tagline.length).toBeGreaterThanOrEqual(50);
  });

  it('social links are absolute urls', () => {
    expect(site.social.github).toMatch(/^https:\/\//);
    expect(site.social.linkedin).toMatch(/^https:\/\//);
  });
});
