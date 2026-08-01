import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://arisfathur.my.id',
  trailingSlash: 'never',
  build: { format: 'directory' },
  integrations: [sitemap()],
});
