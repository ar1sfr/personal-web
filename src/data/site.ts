export const site = {
  name: 'Aris Fathur Rahman',
  domain: 'arisfathur.my.id',
  url: 'https://arisfathur.my.id',

  // TODO(owner): your job title, e.g. 'Backend Engineer'
  jobTitle: 'Software Engineer',

  // The headline and the meta description are deliberately separate fields.
  // They pull in opposite directions: a description wants 50-160 characters
  // of keyword-bearing prose for a search result, while a headline wants to
  // land in one beat. Merging them produces an <h1> that reads like a SERP
  // snippet, which is what this site had before.

  // TODO(owner): the homepage <h1>. Short and human. No length floor.
  tagline: 'Software engineer. Backend by craft, full-stack by habit.',

  // TODO(owner): the meta description, 50-160 chars — enforced by
  // tests/site.test.ts and scripts/verify-html.mjs. This is where the
  // technology keywords belong, not in the headline.
  metaDescription:
    'Software engineer in Indonesia building reliable backend services in Go, Node.js, and Java, and the frontends that sit on top.',

  // TODO(owner): replace with your real contact address
  email: 'fathur.fathur7@gmail.com',

  social: {
    // TODO(owner): replace with your real profile URLs
    github: 'https://github.com/arisfathur',
    linkedin: 'https://www.linkedin.com/in/arisfathur',
  },

  // TODO(owner): technologies you want associated with your name in search.
  // Feeds the Person structured data's knowsAbout field.
  knowsAbout: [
    'Go',
    'Java',
    'TypeScript',
    'Node.js',
    'PostgreSQL',
    'Docker',
    'REST APIs',
  ],
} as const;
