import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import { sections } from './src/sections.mjs';

// CI supplies owner/repo, so the URL follows the repo. With a custom domain, set site and delete base.
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? 'example/GameDesign-Reference').split('/');

export default defineConfig({
  site: `https://${owner}.github.io`,
  base: `/${repo}`,
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: 'Game Design Reference',
      customCss: ['./src/styles/custom.css'],
      sidebar: sections.map(({ dir, label }) => ({
        label,
        collapsed: true,
        items: [{ autogenerate: { directory: dir } }],
      })),
    }),
  ],
});
