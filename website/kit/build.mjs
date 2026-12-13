import { execFileSync } from 'node:child_process';
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { parse as toml } from 'smol-toml';
import { slug } from 'github-slugger';
import { openCheckout } from './lib/checkout.mjs';
import { checkText, createGuard } from './lib/guard.mjs';
import { changelog, doc, escapeHtml, fail, lineOf, plain, readme, renderMarkdown } from './lib/markdown.mjs';

const kit = fileURLToPath(new URL('.', import.meta.url));
const groups = { guide: 'Guides', reference: 'Reference' };
const logoExtensions = new Set(['.svg', '.png', '.webp', '.jpg', '.jpeg', '.gif', '.avif']);
const hex = /^#[a-f\d]{6}$/i;

function requiredFile(checkout, file, source = file, line = 1) {
  if (checkout.kind(file) !== 'blob') fail(source, line, `missing file "${file}" at ${checkout.ref}`);
  return checkout.read(file);
}

function readDeclaration(checkout) {
  const file = 'site.toml';
  const text = requiredFile(checkout, file).toString('utf8');
  let data;
  try {
    data = toml(text);
  } catch (error) {
    fail(file, error.line ?? 1, error.message);
  }
  if (typeof data.domain !== 'string' || !/^[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(data.domain)) {
    fail(file, 1, 'domain must be a hostname');
  }
  for (const theme of ['dark', 'light']) {
    if (typeof data.accent?.[theme] !== 'string' || !hex.test(data.accent[theme])) {
      fail(file, 1, `accent.${theme} must be a six-digit hex colour`);
    }
  }
  for (const field of ['logo', ...(data.favicon === undefined ? [] : ['favicon'])]) {
    if (typeof data[field] !== 'string' || !data[field]) fail(file, 1, `missing asset path "${field}"`);
  }
  if (!Array.isArray(data.page) || data.page.length === 0) fail(file, 1, 'declare at least one [[page]]');
  const lines = text.split('\n').flatMap((line, index) => /^\s*\[\[\s*page\s*\]\]/.test(line) ? [index + 1] : []);
  const pages = data.page.map(({ source } = {}, index) => {
    const line = lines[index] ?? 1;
    if (typeof source !== 'string' || !source.endsWith('.md') ||
      source.split('/').includes('..') || source.startsWith('/') || source.includes('\\')) {
      fail(file, line, 'page source must be a repository-relative Markdown file');
    }
    return { source: path.posix.normalize(source), line };
  });
  return { ...data, pages };
}

function content(title, description, body, extra = {}) {
  const metadata = { title, description, ...extra };
  const fields = Object.entries(metadata).map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
  return `---\n${fields.join('\n')}\n---\n\n${body}\n`;
}

function quickStart(quick, project) {
  const first = quick.findIndex((node) => node.type === 'code');
  if (first < 0) return { intro: '', steps: renderMarkdown(quick) };
  const intro = renderMarkdown(quick.slice(0, first));
  const tag = 'v' + project.latestRelease;
  const code = quick[first];
  const command = code.value.replaceAll('vX.Y.Z', tag);
  const steps = renderMarkdown([{ ...code, value: command }, ...quick.slice(first + 1)]);
  return { intro, steps: steps.replace('Replace `vX.Y.Z` with a release tag. ', '') };
}

function homeBody(home, pages, project) {
  const items = pages.map(({ title, link, description }) =>
    `  <li><a href="${link}"><span class="cw-index-title">${escapeHtml(title)}</span><span class="cw-index-desc">${escapeHtml(description)}</span></a></li>`);
  const name = escapeHtml(home.name);
  const { intro, steps } = quickStart(home.quick, project);
  return `<div class="cw-landing">
<section class="cw-hero">
<div class="cw-hero-copy">
<a class="cw-publisher" href="https://constellation-works.com">Constellation Works</a>
<h1 id="_top" translate="no">${name}<span aria-hidden="true">.</span></h1>
<p class="cw-hero-headline">${escapeHtml(home.tagline)}</p>
<div class="cw-hero-actions">
<a class="cw-button" href="#quick-start">Get started <span aria-hidden="true">↓</span></a>
<a class="cw-doc-link" href="#documentation">Documentation <span aria-hidden="true">→</span></a>
</div>
</div>
<canvas class="cw-plate" width="1200" height="1000" data-project="${project.domain.split('.')[0]}" aria-hidden="true"></canvas>
</section>

<section class="cw-home-section">
<div class="cw-section-title">

## Quick start

${intro}

</div>
<div class="cw-instructions">

${steps}

</div>
</section>

<section class="cw-home-section">
<div class="cw-section-title">

## Documentation

<div class="cw-hero-lede">

${renderMarkdown(home.description)}

</div>
<div class="cw-hero-status">

${renderMarkdown(home.status)}

</div>
</div>
<ul class="cw-index">
${items.join('\n')}
</ul>
</section>
</div>`;
}

function storyBody(story, project, storyFile) {
  const [lead, ...body] = story.children;
  const sections = [];
  for (const node of body) {
    if (node.type === 'heading' && node.depth === 2) sections.push([]);
    if (!sections.length) fail(storyFile, lineOf(node), 'expected a section heading after the opening');
    sections.at(-1).push(node);
  }
  return `<div class="cw-landing cw-story">
<div class="cw-hero">
<div class="cw-hero-copy">
<p class="cw-publisher">${escapeHtml(project.name)} · A founder’s note</p>
<h1 id="_top">${escapeHtml(story.title)}</h1>

${renderMarkdown([lead])}

</div>
<canvas class="cw-plate" width="1200" height="1000" data-project="${project.domain.split('.')[0]}" aria-hidden="true"></canvas>
</div>
<article>

${sections.map((nodes) => `<section>\n\n${renderMarkdown(nodes)}\n\n</section>`).join('\n\n')}

</article>
</div>`;
}

function stageProject(root, checkout) {
  const declaration = readDeclaration(checkout);
  const name = declaration.domain.toLowerCase().split('.')[0];
  const projects = toml(readFileSync(path.join(kit, 'projects.toml'), 'utf8'));
  const repository = projects[name]?.repository;
  if (!repository) fail('site.toml', 1, `no repository registered in website/kit/projects.toml for "${name}"`);

  const readmeSource = requiredFile(checkout, 'README.md').toString('utf8');
  const home = readme(readmeSource);
  const releases = changelog('CHANGELOG.md', requiredFile(checkout, 'CHANGELOG.md').toString('utf8'));
  const routes = new Map([['README.md', '/'], ['CHANGELOG.md', '/changelog/']]);
  // Optional editorial content lives beside the main site's Story. The release
  // still owns the instructions and documentation linked from that story.
  const storyFile = `stories/${name}.md`;
  const storyPath = path.join(kit, '..', storyFile);
  const hasStory = existsSync(storyPath);
  if (hasStory) routes.set(storyFile, '/story/');
  const usedRoutes = new Set(routes.values());
  const pages = declaration.pages.map(({ source, line }) => {
    const segments = source.replace(/^docs\//, '').slice(0, -3).split('/').map((segment) =>
      segment.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
    const id = segments.length === 1 && segments[0] === 'index' ? 'docs' : segments.join('/');
    const link = `/${id.replace(/\/index$/, '')}/`;
    if (segments.includes('') || id === '404' || routes.has(source) || usedRoutes.has(link)) {
      fail('site.toml', line, `duplicate or reserved page route "${link}" from "${source}"`);
    }
    routes.set(source, link);
    usedRoutes.add(link);
    const sourceText = requiredFile(checkout, source, 'site.toml', line).toString('utf8');
    checkText(source, sourceText);
    return { source, id, link, ...doc(source, sourceText) };
  });

  const docsDir = path.join(root, 'src/content/docs');
  const publicDir = path.join(root, 'public');
  mkdirSync(docsDir, { recursive: true });
  mkdirSync(publicDir, { recursive: true });
  const copyAsset = (source) => {
    const destination = path.join(publicDir, 'project-assets', source);
    mkdirSync(path.dirname(destination), { recursive: true });
    writeFileSync(destination, requiredFile(checkout, source));
    return '/project-assets/' + source.split('/').map(encodeURIComponent).join('/');
  };
  const guard = createGuard({ checkout, repository, routes, domain: declaration.domain, copyAsset });

  const logoExt = path.extname(declaration.logo).toLowerCase();
  const favicon = declaration.favicon ?? declaration.logo;
  const faviconExt = path.extname(favicon).toLowerCase();
  if (!logoExtensions.has(logoExt) || !(logoExtensions.has(faviconExt) || faviconExt === '.ico')) {
    fail('site.toml', 1, 'logo and favicon must be supported image files');
  }
  const logoPath = `./src/assets/logo${logoExt}`;
  mkdirSync(path.join(root, 'src/assets'), { recursive: true });
  writeFileSync(path.join(root, logoPath), requiredFile(checkout, declaration.logo, 'site.toml'));
  writeFileSync(path.join(publicDir, `favicon${faviconExt}`), requiredFile(checkout, favicon, 'site.toml'));

  const commands = projects[name].quick_start;
  if (commands !== undefined) {
    if (!Array.isArray(commands) || !commands.length ||
      commands.some((line) => typeof line !== 'string' || !line.trim() || /[\r\n]/.test(line))) {
      fail('projects.toml', 1, `Invalid quick_start commands for ${name}`);
    }
    home.quick = [{ type: 'code', lang: 'sh', value: commands.join('\n') }];
  }
  checkText('README.md', home.name);
  checkText('README.md', home.tagline, lineOf(home.taglineNode));
  for (const section of ['description', 'status', 'quick']) {
    home[section] = guard.rewrite('README.md', home[section], home.definitions);
  }

  const licenceFile = ['LICENSE', 'LICENSE.md', 'LICENCE', 'LICENCE.md'].find((file) => checkout.kind(file) === 'blob');
  const footerLink = home.footerLink ?? (licenceFile && { type: 'link', url: licenceFile, value: 'Licence' });
  const licence = footerLink && {
    href: guard.rewrite('README.md', [footerLink], home.definitions)[0].url,
    label: plain(footerLink),
  };
  const project = {
    name: home.name,
    tagline: home.tagline,
    hasStory,
    domain: declaration.domain,
    repository,
    logo: logoPath,
    favicon: `/favicon${faviconExt}`,
    licence,
    latestRelease: releases.latestRelease,
    groups: Object.entries(groups).flatMap(([type, label]) => {
      const entries = pages.filter((page) => page.type === type).map(({ title, link }) => ({ title, link }));
      return entries.length ? [{ label, pages: entries }] : [];
    }),
  };
  writeFileSync(path.join(root, 'src/project.json'), JSON.stringify(project));
  // Keep project-specific CSS values in the staged copy of the token file.
  const tokens = path.join(root, 'src/styles/tokens.css');
  writeFileSync(tokens, `:root {\n  --cw-accent-dark: ${declaration.accent.dark};\n  --cw-accent-light: ${declaration.accent.light};\n}\n\n` +
    readFileSync(tokens, 'utf8'));

  writeFileSync(path.join(docsDir, 'index.md'), content(home.name, home.tagline, homeBody(home, pages, project), { template: 'splash' }));
  if (hasStory) {
    const source = readFileSync(storyPath, 'utf8');
    checkText(storyFile, source);
    const story = doc(storyFile, source);
    if (story.children[0]?.type !== 'paragraph') fail(storyFile, 1, 'missing opening paragraph');
    story.children = guard.rewrite(storyFile, story.children);
    writeFileSync(path.join(docsDir, 'story.md'), content(story.title, story.description,
      storyBody(story, project, storyFile), { template: 'splash' }));
  }
  for (const page of pages) {
    const anchor = slug(page.title.toLowerCase());
    const body = guard.rewrite(page.source, page.children);
    const destination = path.join(docsDir, `${page.id}.md`);
    mkdirSync(path.dirname(destination), { recursive: true });
    writeFileSync(destination, content(page.title, page.description,
      `<span id="${escapeHtml(anchor)}"></span>\n\n${renderMarkdown(body)}`));
  }
  const released = guard.rewrite('CHANGELOG.md', releases.children);
  const changelogAnchor = releases.titleNode ? slug(plain(releases.titleNode).trim()) : 'changelog';
  writeFileSync(path.join(docsDir, 'changelog.md'), content('Changelog', `Release notes for ${home.name}`,
    `<span id="${escapeHtml(changelogAnchor)}"></span>\n\n${renderMarkdown(released)}`, { tableOfContents: false }));
  return { guard, routes };
}

// Starlight hardcodes dark on the root element. Set the static fallback too,
// so blocked scripts and the inline theme picker agree on the initial palette.
function setLightDefault(directory, routes) {
  for (const route of routes.values()) {
    const file = path.join(directory, route, 'index.html');
    const html = readFileSync(file, 'utf8');
    writeFileSync(file, html.replace(/(<html\b[^>]*?)data-theme="dark"/, '$1data-theme="light"'));
  }
}

function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true, options: { ref: { type: 'string' } },
  });
  if (positionals.length !== 2) throw new Error('Usage: node website/kit/build.mjs <project-checkout> <output-directory> [--ref <git-ref>]');
  const project = realpathSync(positionals[0]);
  const output = path.resolve(positionals[1]);
  const assertEmptyOutput = () => {
    if (existsSync(output) && readdirSync(output).length) throw new Error(`Output directory must be empty: ${output}`);
  };
  assertEmptyOutput();
  const fixture = project === path.join(kit, 'fixture');
  if (fixture && values.ref) throw new Error('The bundled fixture represents v0.1.0 and has no Git refs');
  const checkout = openCheckout(project, values.ref ?? 'HEAD', fixture);
  const scratch = process.env.ORBIT_SCRATCH_DIR ?? path.join(kit, 'node_modules/.cache');
  mkdirSync(scratch, { recursive: true });
  const root = mkdtempSync(path.join(scratch, 'project-site-'));
  try {
    for (const item of ['astro.config.mjs', 'package.json', 'src', 'lib', 'plugins']) {
      cpSync(path.join(kit, item), path.join(root, item), { recursive: true });
    }
    symlinkSync(path.join(kit, 'node_modules'), path.join(root, 'node_modules'), 'junction');
    const { guard, routes } = stageProject(root, checkout);
    execFileSync(process.execPath, [path.join(kit, 'node_modules/astro/bin/astro.mjs'), 'build'], {
      cwd: root,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
      stdio: 'inherit',
    });
    const built = path.join(root, 'dist');
    setLightDefault(built, routes);
    guard.verify(built);
    assertEmptyOutput();
    cpSync(built, output, { recursive: true, errorOnExist: true, force: false });
    console.log(`Built ${checkout.ref} in ${output}`);
  } finally {
    rmSync(root, { recursive: true });
  }
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
