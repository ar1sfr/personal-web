import { site } from '../data/site';

/**
 * Build the absolute canonical URL for a page.
 * Root is `<url>/`; every other path has no trailing slash, matching
 * astro.config.mjs `trailingSlash: 'never'`.
 */
export function canonicalUrl(pathname: string): string {
  if (pathname.startsWith(site.url)) {
    pathname = pathname.slice(site.url.length);
  }

  const collapsed = pathname.replace(/\/{2,}/g, '/');
  const withLeading = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  const trimmed = withLeading.replace(/\/+$/, '');

  return trimmed === '' ? `${site.url}/` : `${site.url}${trimmed}`;
}
