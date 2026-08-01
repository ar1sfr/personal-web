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
