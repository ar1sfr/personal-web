import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { blogSchema, experienceSchema, projectSchema } from './lib/content-schemas';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: ({ image }) => blogSchema(image),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: projectSchema(),
});

const experience = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/experience' }),
  schema: experienceSchema(),
});

export const collections = { blog, projects, experience };
