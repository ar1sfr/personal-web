import { z } from 'zod';

type ImageFn = () => z.ZodTypeAny;

/**
 * Blog frontmatter.
 *
 * The title and description bounds are SEO limits, not style preferences:
 * a title over 60 characters is truncated in search results, and a
 * description outside 50-160 characters is truncated or replaced by text
 * Google chooses. Encoding them here means bad search results fail the
 * build instead of shipping silently.
 */
export function blogSchema(image: ImageFn) {
  return z
    .object({
      title: z.string().max(60),
      description: z.string().min(50).max(160),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      tags: z.array(z.string()).default([]),
      draft: z.boolean().default(false),
      heroImage: image().optional(),
      heroImageAlt: z.string().optional(),
    })
    .refine((data) => !data.heroImage || (data.heroImageAlt?.trim().length ?? 0) > 0, {
      message: 'heroImageAlt is required and must be non-empty when heroImage is set',
      path: ['heroImageAlt'],
    });
}

export function projectSchema() {
  return z.object({
    title: z.string().max(60),
    description: z.string().min(50).max(160),
    stack: z.array(z.string()).min(1),
    role: z.string(),
    repoUrl: z.string().url().optional(),
    liveUrl: z.string().url().optional(),
    featured: z.boolean().default(false),
    order: z.number().default(0),
  });
}

export function experienceSchema() {
  return z.object({
    company: z.string(),
    role: z.string(),
    // One line for the homepage, where the full bullet list would bury the
    // page. The body carries the detail and renders on /experience.
    // Required rather than optional so a new role cannot silently render
    // as a bare heading on the homepage.
    summary: z.string().min(40).max(160),
    startDate: z.coerce.date(),
    endDate: z.coerce.date().optional(),
    location: z.string(),
    tech: z.array(z.string()).default([]),
    order: z.number(),
  });
}
