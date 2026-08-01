#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const failures = [];

function check(condition, message) {
  if (!condition) failures.push(message);
}

async function verify(relPath, expectations) {
  const path = `dist/${relPath}`;
  if (!existsSync(path)) {
    failures.push(`${relPath}: file not found in dist/ — did the build run?`);
    return;
  }
  const html = await readFile(path, 'utf8');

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

  check(/<link\s+rel=["']canonical["']/i.test(html), `${relPath}: missing canonical link`);
  check(/property=["']og:title["']/i.test(html), `${relPath}: missing og:title`);
  check(/property=["']og:description["']/i.test(html), `${relPath}: missing og:description`);
  check(/property=["']og:url["']/i.test(html), `${relPath}: missing og:url`);
  check(/property=["']og:image["']/i.test(html), `${relPath}: missing og:image`);
  check(/name=["']twitter:card["']/i.test(html), `${relPath}: missing twitter:card`);
  check(/<html[^>]+lang=["']en["']/i.test(html), `${relPath}: missing lang="en"`);
  check(/rel=["']preload["'][^>]+woff2/i.test(html), `${relPath}: missing font preload`);

  for (const type of expectations.jsonLdTypes) {
    check(
      html.includes(`"@type":"${type}"`),
      `${relPath}: missing JSON-LD @type ${type}`,
    );
  }
}

await verify('index.html', { jsonLdTypes: ['Person'] });
await verify('blog/index.html', { jsonLdTypes: [] });
await verify('blog/handling-retries-in-go/index.html', {
  jsonLdTypes: ['BlogPosting', 'BreadcrumbList'],
});
await verify('projects/index.html', { jsonLdTypes: [] });
await verify('projects/rate-limited-payment-gateway/index.html', {
  jsonLdTypes: ['BreadcrumbList'],
});
await verify('contact/index.html', { jsonLdTypes: [] });
await verify('404.html', { jsonLdTypes: [] });

if (failures.length > 0) {
  console.error(`verify-html: ${failures.length} failure(s)\n`);
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  process.exit(1);
}

console.log('verify-html: all checks passed');
