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
    'Indonesian software engineer currently working in Dubai, building reliable backend services in Go, Node.js, and Java.',

  // Home base and current work location. Kept as separate fields because
  // they differ, and location is one of the first filters a recruiter
  // applies — a stale one costs opportunities in both directions.
  basedIn: 'Indonesia',
  workingIn: 'Dubai',

  // Section toggles. Both are off while the content is still being written.
  // An empty section reads worse than no section, and a thin page in the
  // sitemap works against the site rather than for it.
  //
  // To turn PROJECTS back on:
  //   1. set `projects: true` below
  //   2. rename `src/pages/_projects/` back to `src/pages/projects/`
  //   3. add to lighthouserc.json's `url` list:
  //      "/projects/", "/projects/<your-first-project-slug>/"
  //
  // To turn the BLOG back on:
  //   1. set `blog: true` below
  //   2. rename `src/pages/_blog/` back to `src/pages/blog/`
  //   3. rename `src/pages/_rss.xml.ts` back to `src/pages/rss.xml.ts`
  //   4. add to lighthouserc.json's `url` list:
  //      "/blog/", "/blog/<your-first-post-slug>/"
  //
  // Nothing else needs touching. The nav, the homepage, the 404 recovery
  // links, and the RSS <link> in every page head all read these flags.
  features: {
    projects: false,
    blog: false,
  },

  // TODO(owner): replace with your real contact address
  email: 'fathur.fathur7@gmail.com',

  social: {
    // TODO(owner): replace with your real profile URLs
    github: 'https://github.com/ar1sfr',
    linkedin: 'https://www.linkedin.com/in/arisfathurrahman/',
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
