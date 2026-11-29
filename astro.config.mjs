import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import icon from 'astro-icon';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';

const site = 'https://revanite.io';

// Pages marked noindex (alias redirects, src/pages/[...alias].astro, and unreleased Advent days)
// are built before the sitemap is written; leave them out of it by reading the built file.
const isNoindex = (page) => {
  const path = new URL(page).pathname;
  try {
    return readFileSync(`dist${path === '/' ? '/index' : path}.html`, 'utf8').includes('<meta name="robots" content="noindex"');
  } catch {
    return false;
  }
};

export default defineConfig({
  site,
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [icon(), react(), sitemap({ filter: (page) => !isNoindex(page) })],
  vite: { plugins: [tailwindcss()] },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport',
  },
});
