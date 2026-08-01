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
