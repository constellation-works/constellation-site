import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { satteri } from '@astrojs/markdown-satteri';
import { inlineCodeWrap } from './plugins/inline-code.mjs';
import { changelogReleases } from './plugins/changelog.mjs';
import { pagefindIgnoreFrameChrome } from './plugins/expressive-code-pagefind.mjs';

const project = JSON.parse(readFileSync(new URL('./src/project.json', import.meta.url), 'utf8'));

export default defineConfig({
  site: `https://${project.domain}`,
  trailingSlash: 'always',
  cacheDir: './.astro-cache',
  vite: { cacheDir: './.vite-cache' },
  markdown: {
    processor: satteri({
      // Keep CLI flags like --base intact in both heading text and anchor IDs.
      features: { smartPunctuation: false },
      hastPlugins: [inlineCodeWrap, changelogReleases()],
    }),
  },
  integrations: [
    starlight({
      title: project.name,
      description: project.tagline,
      disable404Route: true,
      logo: { src: project.logo, alt: '' },
      favicon: project.favicon,
      social: [{ icon: 'github', label: 'GitHub', href: project.repository }],
      sidebar: [...project.groups.map(({ label, pages }) => ({
        label, items: pages.map(({ title, link }) => ({ label: title, link })),
      })), { label: 'Changelog', link: '/changelog/' }],
      tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 2 },
      components: {
        Header: './src/component/Header.astro',
        Footer: './src/component/Footer.astro',
        SiteTitle: './src/component/SiteTitle.astro',
        ThemeProvider: './src/component/ThemeProvider.astro',
        ThemeSelect: './src/component/ThemeSelect.astro',
        PageTitle: './src/component/PageTitle.astro',
      },
      customCss: [
        '@fontsource-variable/geist',
        '@fontsource-variable/geist-mono',
        './src/styles/tokens.css',
        './src/styles/prose.css',
        './src/styles/components.css',
        './src/styles/home.css',
      ],
      expressiveCode: {
        themes: ['github-light', 'github-dark'],
        plugins: [pagefindIgnoreFrameChrome],
        defaultProps: { wrap: true },
        styleOverrides: {
          borderRadius: 'var(--cw-radius)',
          borderColor: 'var(--cw-line)',
          codeBackground: 'var(--cw-code-bg)',
          frames: {
            editorBackground: 'var(--cw-code-bg)',
            terminalBackground: 'var(--cw-code-bg)',
            editorTabBarBackground: 'var(--cw-surface-recessed)',
            terminalTitlebarBackground: 'var(--cw-surface-recessed)',
            frameBoxShadowCssValue: 'none',
          },
        },
      },
    }),
  ],
});
