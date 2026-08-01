#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const distDir = path.join(root, 'dist');

const failures = [];

function check(condition, message) {
  if (!condition) failures.push(message);
}

/**
 * The base URL is the single source of truth in src/data/site.ts. This script
 * is plain Node ESM and site.ts is TypeScript, so it cannot be imported; the
 * value is read out with a regex instead. Keeping it derived rather than
 * hard-coded means a domain change stays a one-line change in site.ts.
 */
async function readSiteUrl() {
  const source = await readFile(path.join(root, 'src/data/site.ts'), 'utf8');
  const match = source.match(/^\s*url:\s*['"]([^'"]+)['"]/m);
  if (!match) {
    console.error('verify-html: could not read `url` from src/data/site.ts');
    process.exit(1);
  }
  return match[1].replace(/\/+$/, '');
}

/** Every .html file in dist/, as forward-slash paths relative to dist/. */
function findHtmlFiles() {
  return readdirSync(distDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .map((entry) =>
      path.relative(distDir, path.join(entry.parentPath ?? entry.path, entry.name)).split(path.sep).join('/'),
    )
    .sort();
}

/**
 * The canonical URL a page at this dist/ path must declare.
 * dist/index.html                  -> <base>/
 * dist/blog/index.html             -> <base>/blog
 * dist/blog/<slug>/index.html      -> <base>/blog/<slug>
 * Root keeps its trailing slash, nothing else has one — matching canonicalUrl().
 */
function expectedCanonical(baseUrl, relPath) {
  const withoutIndex = relPath.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
  const trimmed = withoutIndex.replace(/\/+$/, '');
  return trimmed === '' ? `${baseUrl}/` : `${baseUrl}/${trimmed}`;
}

/**
 * JSON-LD expectations, keyed by dist/ path. Patterns rather than literal
 * slugs so that deleting the example content cannot make this table stale.
 * A page matching no entry gets the generic checks only — being unlisted is
 * never a failure.
 */
const jsonLdExpectations = [
  { key: 'index.html', matches: (p) => p === 'index.html', types: ['Person'] },
  {
    key: 'blog/<slug>/index.html',
    matches: (p) => /^blog\/[^/]+\/index\.html$/.test(p),
    types: ['BlogPosting', 'BreadcrumbList'],
  },
  {
    key: 'projects/<slug>/index.html',
    matches: (p) => /^projects\/[^/]+\/index\.html$/.test(p),
    types: ['BreadcrumbList'],
  },
];

function expectedJsonLdTypes(relPath) {
  return jsonLdExpectations.find((rule) => rule.matches(relPath))?.types ?? [];
}

function decodeEntities(value) {
  return value
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function attr(tag, name) {
  // The quote style must be captured and back-referenced: attribute values
  // legitimately contain the *other* quote character (e.g. "doesn't").
  const match = tag.match(new RegExp(`\\b${name}=(["'])([\\s\\S]*?)\\1`, 'i'));
  return match ? decodeEntities(match[2]) : null;
}

function findTag(html, pattern) {
  return html.match(pattern)?.[0] ?? null;
}

async function verify(baseUrl, relPath) {
  const html = await readFile(path.join(distDir, relPath), 'utf8');

  // Zero client-side JavaScript: the only permitted script tags are JSON-LD.
  const scripts = html.match(/<script\b[^>]*>/gi) ?? [];
  for (const tag of scripts) {
    check(
      /type=["']application\/ld\+json["']/i.test(tag),
      `${relPath}: unexpected <script> tag (violates zero-JS constraint): ${tag}`,
    );
  }

  const h1Count = (html.match(/<h1\b/gi) ?? []).length;
  check(h1Count === 1, `${relPath}: expected exactly 1 <h1>, found ${h1Count}`);

  const canonicalTag = findTag(html, /<link\b[^>]*\brel=["']canonical["'][^>]*>/i);
  check(canonicalTag !== null, `${relPath}: missing canonical link`);
  check(/property=["']og:title["']/i.test(html), `${relPath}: missing og:title`);
  check(/property=["']og:description["']/i.test(html), `${relPath}: missing og:description`);
  check(/property=["']og:url["']/i.test(html), `${relPath}: missing og:url`);
  check(/property=["']og:image["']/i.test(html), `${relPath}: missing og:image`);
  check(/name=["']twitter:card["']/i.test(html), `${relPath}: missing twitter:card`);
  check(/<html[^>]+lang=["']en["']/i.test(html), `${relPath}: missing lang="en"`);
  check(/rel=["']preload["'][^>]+woff2/i.test(html), `${relPath}: missing font preload`);

  // The canonical tag must be the *correct* one. A copy-pasted pathname would
  // deindex the page in favour of another with every other check still green.
  // 404.html is skipped: it is served for arbitrary paths.
  if (canonicalTag !== null && relPath !== '404.html') {
    const href = attr(canonicalTag, 'href');
    const expected = expectedCanonical(baseUrl, relPath);
    check(
      href === expected,
      `${relPath}: canonical is "${href}", expected "${expected}"`,
    );
  }

  // Search-result truncation limits, applied to every page regardless of
  // whether the text came from Markdown frontmatter, an .astro file, or
  // site.ts. The content schema only ever saw the Markdown.
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1];
  check(title !== undefined, `${relPath}: missing <title>`);
  if (title !== undefined) {
    const length = decodeEntities(title).length;
    check(
      length >= 1 && length <= 60,
      `${relPath}: <title> is ${length} characters, expected 1-60`,
    );
  }

  const descriptionTag = findTag(html, /<meta\b[^>]*\bname=["']description["'][^>]*>/i);
  check(descriptionTag !== null, `${relPath}: missing meta description`);
  if (descriptionTag !== null) {
    const length = (attr(descriptionTag, 'content') ?? '').length;
    check(
      length >= 50 && length <= 160,
      `${relPath}: meta description is ${length} characters, expected 50-160`,
    );
  }

  for (const type of expectedJsonLdTypes(relPath)) {
    check(
      html.includes(`"@type":"${type}"`),
      `${relPath}: missing JSON-LD @type ${type}`,
    );
  }
}

if (!existsSync(distDir)) {
  console.error('verify-html: dist/ not found — did the build run?');
  process.exit(1);
}

const baseUrl = await readSiteUrl();
const pages = findHtmlFiles();

if (pages.length === 0) {
  console.error('verify-html: no .html files found in dist/ — did the build run?');
  process.exit(1);
}

for (const page of pages) {
  await verify(baseUrl, page);
}

console.log(`verify-html: checked ${pages.length} page(s) against ${baseUrl}`);
for (const page of pages) console.log(`  · dist/${page}`);

if (failures.length > 0) {
  console.error(`\nverify-html: ${failures.length} failure(s)\n`);
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  process.exit(1);
}

console.log('verify-html: all checks passed');
