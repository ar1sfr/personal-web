import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { site } from '../data/site';
import { getPublishedPosts } from '../lib/posts';

export async function GET() {
  const posts = getPublishedPosts(await getCollection('blog'), {
    includeDrafts: false,
  });

  return rss({
    title: `${site.name} — Blog`,
    description: 'Articles on backend engineering and reliability.',
    site: site.url,
    // Match astro.config.mjs `trailingSlash: 'never'` and the canonical tag.
    // <guid isPermaLink="true"> is a permalink: a later change of URL shape
    // re-issues every item as new to existing subscribers.
    trailingSlash: false,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.pubDate,
      link: `/blog/${post.id}`,
    })),
  });
}
