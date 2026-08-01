export const site = {
  name: 'Aris Fathur Rahman',
  domain: 'arisfathur.my.id',
  url: 'https://arisfathur.my.id',

  // TODO(owner): your job title, e.g. 'Backend Engineer'
  jobTitle: 'Backend Engineer',

  // TODO(owner): one line, 50-90 chars. Becomes the homepage <h1> and the
  // default meta description — the highest-leverage SEO text on the site.
  // The 50-character floor is enforced by tests/site.test.ts and by
  // scripts/verify-html.mjs; below it Google writes its own description.
  tagline: 'Backend engineer building reliable services in Go.',

  // TODO(owner): replace with your real contact address
  email: 'fathur.fathur7@gmail.com',

  social: {
    // TODO(owner): replace with your real profile URLs
    github: 'https://github.com/arisfathur',
    linkedin: 'https://www.linkedin.com/in/arisfathur',
  },

  // TODO(owner): technologies you want associated with your name in search.
  // Feeds the Person structured data's knowsAbout field.
  knowsAbout: ['Go', 'TypeScript', 'PostgreSQL', 'Docker', 'REST APIs'],
} as const;
