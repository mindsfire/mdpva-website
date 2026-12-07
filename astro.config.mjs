// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://mdpva.org',
  output: 'static',
  integrations: [
    // The pre-launch teaser and stage pages are only served through the
    // launch gate (worker/index.js); keep them out of the sitemap.
    sitemap({
      filter: (page) => !/\/(coming-soon|launch-stage)\/?$/.test(page),
    }),
  ],

  // Emit images as plain static assets (no /_image runtime endpoint), so they
  // render on static Cloudflare hosting even if the build runs in Worker mode.
  image: {
    service: { entrypoint: 'astro/assets/services/noop' },
  },

  vite: {
    plugins: [tailwindcss()]
  }
});