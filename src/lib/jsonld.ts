import { site } from '../data/site';
import { canonicalUrl } from './seo';
import { toISODate } from './date';

/**
 * Person schema for the homepage.
 *
 * This is the mechanism by which a search for the owner's name resolves to
 * this site: sameAs tells Google that the scattered profiles are one
 * identity, with this site as the canonical home.
 */
export function personSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.name,
    jobTitle: site.jobTitle,
    description: site.metaDescription,
    url: canonicalUrl('/'),
    email: `mailto:${site.email}`,
    homeLocation: { '@type': 'Place', name: site.basedIn },
    workLocation: { '@type': 'Place', name: site.workingIn },
    sameAs: [site.social.github, site.social.linkedin],
    knowsAbout: [...site.knowsAbout],
  };
}

export function blogPostingSchema(input: {
  title: string;
  description: string;
  slug: string;
  pubDate: Date;
  updatedDate?: Date;
}): Record<string, unknown> {
  const url = canonicalUrl(`/blog/${input.slug}`);

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: input.title,
    description: input.description,
    url,
    datePublished: toISODate(input.pubDate),
    dateModified: toISODate(input.updatedDate ?? input.pubDate),
    author: {
      '@type': 'Person',
      name: site.name,
      url: canonicalUrl('/'),
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
  };
}

export function breadcrumbSchema(
  items: { name: string; path: string }[],
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  };
}
