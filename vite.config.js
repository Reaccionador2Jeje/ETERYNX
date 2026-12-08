import { defineConfig } from 'vite';

// GitHub Pages serves the site from /ETERYNX/; Cloudflare Pages serves it at /.
const base = process.env.GITHUB_ACTIONS === 'true' ? '/ETERYNX/' : '/';

export default defineConfig({
  base,
  build: {
    target: 'es2022',
    sourcemap: true
  }
});
