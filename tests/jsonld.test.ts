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

  it('distinguishes home base from current work location', () => {
    // These differ, and conflating them is how a portfolio ends up telling
    // recruiters the wrong country.
    expect(person.homeLocation).toEqual({ '@type': 'Place', name: site.basedIn });
    expect(person.workLocation).toEqual({ '@type': 'Place', name: site.workingIn });
    expect(site.basedIn).not.toBe(site.workingIn);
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

  it('passes the title through as headline', () => {
    expect(blogPostingSchema(input).headline).toBe(input.title);
  });

  it('passes the description through unchanged', () => {
    expect(blogPostingSchema(input).description).toBe(input.description);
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
