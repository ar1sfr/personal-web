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

  it('metaDescription fits the 50-160 SERP snippet window', () => {
    expect(site.metaDescription.length).toBeGreaterThanOrEqual(50);
    expect(site.metaDescription.length).toBeLessThanOrEqual(160);
  });

  it('tagline fits the 90-character cap', () => {
    expect(site.tagline.length).toBeGreaterThan(0);
    expect(site.tagline.length).toBeLessThanOrEqual(90);
  });

  it('tagline and metaDescription are not the same string', () => {
    // They were one field, which forced the <h1> to satisfy meta-description
    // rules and made it read like a search-result snippet. If they ever
    // converge again, that regression is back.
    expect(site.tagline).not.toBe(site.metaDescription);
  });

  it('social links are absolute urls', () => {
    expect(site.social.github).toMatch(/^https:\/\//);
    expect(site.social.linkedin).toMatch(/^https:\/\//);
  });
});
