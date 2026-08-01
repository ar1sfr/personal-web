import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { blogSchema, experienceSchema, projectSchema } from '../src/lib/content-schemas';

const image = () => z.string();
const blog = blogSchema(image);

const validPost = {
  title: 'Handling Retries in Go Without Melting Your Database',
  description:
    'A practical look at exponential backoff, jitter, and why naive retry loops turn a brief outage into a sustained one.',
  pubDate: '2026-08-01',
};

describe('blogSchema', () => {
  it('accepts a valid post', () => {
    expect(blog.safeParse(validPost).success).toBe(true);
  });

  // Boundary pairs. Each bound needs BOTH sides: a reject-past-limit test
  // alone would still pass against `.max(59)`, because a 61-character title
  // is rejected either way. The accept-at-limit case is what pins the number.

  it('accepts a title of exactly 60 characters', () => {
    expect(blog.safeParse({ ...validPost, title: 'x'.repeat(60) }).success).toBe(true);
  });

  it('rejects a title of 61 characters', () => {
    expect(blog.safeParse({ ...validPost, title: 'x'.repeat(61) }).success).toBe(false);
  });

  it('accepts a description of exactly 50 characters', () => {
    expect(blog.safeParse({ ...validPost, description: 'x'.repeat(50) }).success).toBe(true);
  });

  it('rejects a description of 49 characters', () => {
    expect(blog.safeParse({ ...validPost, description: 'x'.repeat(49) }).success).toBe(false);
  });

  it('accepts a description of exactly 160 characters', () => {
    expect(blog.safeParse({ ...validPost, description: 'x'.repeat(160) }).success).toBe(true);
  });

  it('rejects a description of 161 characters', () => {
    expect(blog.safeParse({ ...validPost, description: 'x'.repeat(161) }).success).toBe(false);
  });

  it('requires pubDate', () => {
    const { pubDate, ...withoutDate } = validPost;
    expect(blog.safeParse(withoutDate).success).toBe(false);
  });

  it('coerces pubDate to a Date', () => {
    const result = blog.safeParse(validPost);
    expect(result.success && result.data.pubDate instanceof Date).toBe(true);
  });

  it('defaults draft to false and tags to an empty array', () => {
    const result = blog.safeParse(validPost);
    expect(result.success && result.data.draft).toBe(false);
    expect(result.success && result.data.tags).toEqual([]);
  });

  it('rejects heroImage without heroImageAlt', () => {
    const result = blog.safeParse({ ...validPost, heroImage: './cover.png' });
    expect(result.success).toBe(false);
  });

  it('rejects heroImage with an empty heroImageAlt', () => {
    const result = blog.safeParse({ ...validPost, heroImage: './cover.png', heroImageAlt: '' });
    expect(result.success).toBe(false);
  });

  // Without this case the `.trim()` in the refine is untested — deleting it
  // would let whitespace-only alt text ship and no test would notice.
  it('rejects heroImage with a whitespace-only heroImageAlt', () => {
    const result = blog.safeParse({ ...validPost, heroImage: './cover.png', heroImageAlt: '   ' });
    expect(result.success).toBe(false);
  });

  it('accepts heroImage with heroImageAlt', () => {
    const result = blog.safeParse({
      ...validPost,
      heroImage: './cover.png',
      heroImageAlt: 'A latency graph flattening after backoff is added',
    });
    expect(result.success).toBe(true);
  });
});

describe('projectSchema', () => {
  const project = projectSchema();
  const validProject = {
    title: 'Rate-Limited Payment Gateway',
    description:
      'A payment gateway that survives traffic spikes by shedding load predictably instead of failing in unpredictable ways.',
    stack: ['Go', 'PostgreSQL'],
    role: 'Backend engineer',
  };

  it('accepts a valid project', () => {
    expect(project.safeParse(validProject).success).toBe(true);
  });

  it('requires at least one stack entry', () => {
    expect(project.safeParse({ ...validProject, stack: [] }).success).toBe(false);
  });

  it('rejects a non-url repoUrl', () => {
    expect(project.safeParse({ ...validProject, repoUrl: 'not-a-url' }).success).toBe(false);
  });

  it('defaults featured to false and order to 0', () => {
    const result = project.safeParse(validProject);
    expect(result.success && result.data.featured).toBe(false);
    expect(result.success && result.data.order).toBe(0);
  });
});

describe('experienceSchema', () => {
  const experience = experienceSchema();
  const validRole = {
    company: 'Example Company',
    role: 'Backend Engineer',
    summary: 'Built and maintained backend services handling production traffic.',
    startDate: '2024-01-01',
    location: 'Jakarta, Indonesia',
    order: 1,
  };

  it('requires a summary', () => {
    const { summary, ...withoutSummary } = validRole;
    expect(experience.safeParse(withoutSummary).success).toBe(false);
  });

  it('rejects a summary of 39 characters', () => {
    expect(experience.safeParse({ ...validRole, summary: 'x'.repeat(39) }).success).toBe(false);
  });

  it('accepts a summary of exactly 40 characters', () => {
    expect(experience.safeParse({ ...validRole, summary: 'x'.repeat(40) }).success).toBe(true);
  });

  it('accepts a summary of exactly 160 characters', () => {
    expect(experience.safeParse({ ...validRole, summary: 'x'.repeat(160) }).success).toBe(true);
  });

  it('rejects a summary of 161 characters', () => {
    expect(experience.safeParse({ ...validRole, summary: 'x'.repeat(161) }).success).toBe(false);
  });

  it('accepts a role with no endDate as current', () => {
    const result = experience.safeParse(validRole);
    expect(result.success && result.data.endDate).toBeUndefined();
  });

  it('requires order', () => {
    const { order, ...withoutOrder } = validRole;
    expect(experience.safeParse(withoutOrder).success).toBe(false);
  });

  it('defaults tech to an empty array', () => {
    const result = experience.safeParse(validRole);
    expect(result.success && result.data.tech).toEqual([]);
  });
});
