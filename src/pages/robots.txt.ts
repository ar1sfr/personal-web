import { site } from '../data/site';

/**
 * robots.txt is generated rather than served from public/ so that the
 * hostname stays in src/data/site.ts. It is the one file that would
 * otherwise hard-code the domain, which is what makes changing domains a
 * one-line change instead of a search-and-replace.
 */
export async function GET() {
  const body = `User-agent: *
Allow: /

Sitemap: ${site.url}/sitemap-index.xml
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
