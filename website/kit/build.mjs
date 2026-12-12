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
import {
  changelog, doc, escapeHtml, extractInstallMethods, fail, lineOf, plain, readme, renderMarkdown,
} from './lib/markdown.mjs';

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

function compactLicenceLabel(licence) {
  if (!licence?.label) return 'MIT';
  const text = licence.label.trim();
  if (/^mit\b/i.test(text)) return 'MIT';
  if (/^apache\b/i.test(text)) return 'Apache-2.0';
  return text.length > 16 ? text.slice(0, 15) + '…' : text;
}

function pageCategory(page) {
  const parts = page.id.split('/');
  if (parts.length > 1) return parts[0];
  return page.type === 'reference' ? 'reference' : 'overview';
}

function categoryLabel(key) {
  if (key === 'overview') return 'Overview';
  if (key === 'reference') return 'Command reference';
  if (key === 'guide') return 'Guides';
  return key.charAt(0).toUpperCase() + key.slice(1);
}

function compactTabLabel(label) {
  const clean = label.trim();
  if (/^install without npm$/i.test(clean)) return 'install.sh';
  if (/^build from (?:a )?(?:source|checkout)$/i.test(clean)) return 'Source';
  return clean;
}

function renderWorkbench(installMethods, meta) {
  if (!installMethods.length) return '';
  const tabs = installMethods.map((method, idx) =>
    `<button type="button" class="cw-wb-tab${idx === 0 ? ' is-active' : ''}" role="tab" aria-selected="${idx === 0 ? 'true' : 'false'}" data-cw-tab="${idx}" title="${escapeHtml(method.label)}">${escapeHtml(compactTabLabel(method.label))}</button>`,
  ).join('');
  const panels = installMethods.map((method, idx) => {
    const codeHtml = escapeHtml(method.command);
    const pinBadge = method.versionPinned && meta.latestRelease
      ? `<span class="cw-wb-pin">pinned to v${escapeHtml(meta.latestRelease)}</span>`
      : '';
    return `<div class="cw-wb-panel${idx === 0 ? ' is-active' : ''}" role="tabpanel" data-cw-panel="${idx}"${idx === 0 ? '' : ' hidden'}>${pinBadge}<pre class="cw-wb-pre"><code class="cw-wb-code">${codeHtml}</code></pre></div>`;
  }).join('');

  const pageCount = `${meta.pageCount} ${meta.pageCount === 1 ? 'page' : 'pages'}`;
  const releaseLabel = meta.latestRelease ? `v${meta.latestRelease}` : meta.ref;
  const licenceLabel = compactLicenceLabel(meta.licence);

  return [
    '<div class="cw-workbench" data-cw-workbench>',
    '  <div class="cw-wb-bar">',
    '    <div class="cw-wb-tabs" role="tablist" aria-label="Installation methods">',
    '      <span class="cw-wb-dot" aria-hidden="true"></span>',
    `      ${tabs}`,
    '    </div>',
    '    <button type="button" class="cw-wb-copy" data-cw-copy aria-label="Copy install command">',
    '      <svg class="cw-wb-icon-copy" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="1.5"></rect><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5"></path></svg>',
    '      <svg class="cw-wb-icon-check" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"></path></svg>',
    '      <span class="cw-wb-copy-text">Copy</span>',
    '    </button>',
    '  </div>',
    `  <div class="cw-wb-body">${panels}</div>`,
    '  <div class="cw-wb-ledger">',
    `    <div class="cw-wb-stat"><span class="cw-wb-stat-k">Release</span><a class="cw-wb-stat-v" href="/changelog/">${escapeHtml(releaseLabel)}</a></div>`,
    `    <div class="cw-wb-stat"><span class="cw-wb-stat-k">Docs</span><a class="cw-wb-stat-v" href="#documentation">${escapeHtml(pageCount)}</a></div>`,
    `    <div class="cw-wb-stat"><span class="cw-wb-stat-k">Licence</span><span class="cw-wb-stat-v">${escapeHtml(licenceLabel)}</span></div>`,
    '  </div>',
    '</div>',
  ].join('\n');
}

function renderListCards(listNode) {
  const items = listNode.children.map((item, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const firstPara = item.children?.[0];
    let lead = '';
    let bodyNodes = item.children ?? [];
    if (firstPara?.type === 'paragraph' && firstPara.children?.[0]?.type === 'strong') {
      lead = plain(firstPara.children[0]).trim().replace(/\.$/, '');
      const rest = firstPara.children.slice(1).map((child, i) => {
        if (i === 0 && child.type === 'text') {
          return { ...child, value: child.value.replace(/^\s*[.:—–-]\s*/, '').replace(/^\s+/, '') };
        }
        return child;
      });
      bodyNodes = [{ ...firstPara, children: rest }, ...item.children.slice(1)];
    }
    const bodyMd = renderMarkdown(bodyNodes);
    const titleHtml = lead ? `<h3 class="cw-card-title">${escapeHtml(lead)}</h3>` : '';
    return `<article class="cw-cap-card"><span class="cw-card-num" aria-hidden="true">${num}</span>${titleHtml}\n<div class="cw-card-body">\n\n${bodyMd}\n\n</div>\n</article>`;
  });
  return `<div class="cw-cap-grid">\n${items.join('\n')}\n</div>`;
}

function renderOverviewBand(home) {
  const blocks = [];
  if (home.howItWorks?.length) {
    const codeIndex = home.howItWorks.findIndex((node) => node.type === 'code');
    if (codeIndex >= 0) {
      const codeNode = home.howItWorks[codeIndex];
      const proseNodes = home.howItWorks.filter((_, idx) => idx !== codeIndex);
      const transcript = escapeHtml(codeNode.value.trim());
      blocks.push([
        '<div class="cw-how-split">',
        '  <div class="cw-how-prose">',
        '',
        renderMarkdown(proseNodes),
        '',
        '  </div>',
        '  <figure class="cw-transcript">',
        '    <figcaption class="cw-transcript-head"><span class="cw-wb-dot" aria-hidden="true"></span><span>Session flow</span></figcaption>',
        `    <pre class="cw-transcript-pre"><code>${transcript}</code></pre>`,
        '  </figure>',
        '</div>',
      ].join('\n'));
    } else {
      const paragraphs = home.howItWorks.filter((node) => node.type === 'paragraph');
      const others = home.howItWorks.filter((node) => node.type !== 'paragraph');
      if (paragraphs.length >= 2 && others.length === 0) {
        const cards = paragraphs.map((para, idx) =>
          `<div class="cw-flow-step"><span class="cw-card-num" aria-hidden="true">${String(idx + 1).padStart(2, '0')}</span>\n<div class="cw-flow-body">\n\n${renderMarkdown([para])}\n\n</div>\n</div>`,
        );
        blocks.push(`<div class="cw-flow-grid">\n${cards.join('\n')}\n</div>`);
      } else {
        blocks.push(`<div class="cw-overview-prose">\n\n${renderMarkdown(home.howItWorks)}\n\n</div>`);
      }
    }
  }

  for (const [label, nodes] of [['Why', home.why], ['Capabilities', home.features]]) {
    if (!nodes?.length) continue;
    const listIdx = nodes.findIndex((node) => node.type === 'list');
    if (listIdx >= 0) {
      const before = nodes.slice(0, listIdx);
      const after = nodes.slice(listIdx + 1);
      const parts = [];
      parts.push(`<div class="cw-subband-label">${escapeHtml(label)}</div>`);
      if (before.length) parts.push(`<div class="cw-overview-prose">\n\n${renderMarkdown(before)}\n\n</div>`);
      parts.push(renderListCards(nodes[listIdx]));
      if (after.length) parts.push(`<div class="cw-overview-note">\n\n${renderMarkdown(after)}\n\n</div>`);
      blocks.push(`<div class="cw-subband">\n${parts.join('\n')}\n</div>`);
    } else {
      blocks.push(`<div class="cw-subband"><div class="cw-subband-label">${escapeHtml(label)}</div>\n\n${renderMarkdown(nodes)}\n\n</div>`);
    }
  }

  if (!blocks.length) return '';
  return [
    '<section class="cw-overview-band" aria-labelledby="how-it-works-heading">',
    '<div class="cw-section-head">',
    '  <span class="cw-section-index">01 // OVERVIEW</span>',
    '  <h2 id="how-it-works-heading" class="cw-section-title">How it works</h2>',
    '</div>',
    blocks.join('\n'),
    '</section>',
  ].join('\n');
}

function renderDocFilter(pages) {
  if (pages.length <= 6) return '';
  const counts = new Map();
  for (const page of pages) {
    const cat = pageCategory(page);
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
  }
  if (counts.size <= 1) return '';
  const buttons = [
    `<button type="button" class="cw-filter-pill is-active" data-cw-filter="all" aria-pressed="true">All <span class="cw-filter-count">${pages.length}</span></button>`,
    ...[...counts.entries()].map(([key, count]) =>
      `<button type="button" class="cw-filter-pill" data-cw-filter="${escapeHtml(key)}" aria-pressed="false">${escapeHtml(categoryLabel(key))} <span class="cw-filter-count">${count}</span></button>`),
  ];
  return `<div class="cw-doc-filters" role="group" aria-label="Filter documentation pages">${buttons.join('')}</div>`;
}

function renderReleaseStrip(releases, sectionNum) {
  if (!releases.latestRelease) return '';
  const dateHtml = releases.latestReleaseDate
    ? `<time class="cw-rel-date" datetime="${escapeHtml(releases.latestReleaseDate)}">${escapeHtml(releases.latestReleaseDate)}</time>`
    : '';
  const countLabel = `${releases.releaseCount} ${releases.releaseCount === 1 ? 'release' : 'releases'} published`;
  const excerptHtml = releases.latestExcerpt
    ? `<p class="cw-rel-excerpt">${escapeHtml(releases.latestExcerpt)}</p>`
    : '';
  return [
    '<section class="cw-release-strip" aria-labelledby="latest-release-heading">',
    '<div class="cw-release-strip-inner">',
    '  <div class="cw-release-strip-copy">',
    `    <span class="cw-section-index">${sectionNum} // RELEASES</span>`,
    `    <div class="cw-rel-line"><h2 id="latest-release-heading" class="cw-rel-ver">v${escapeHtml(releases.latestRelease)}</h2>${dateHtml}<span class="cw-rel-count">${escapeHtml(countLabel)}</span></div>`,
    `    ${excerptHtml}`,
    '  </div>',
    '  <div class="cw-release-strip-action">',
    '    <a class="cw-button" href="/changelog/">View changelog <span class="cw-arrow" aria-hidden="true">→</span></a>',
    '  </div>',
    '</div>',
    '</section>',
  ].join('\n');
}

function homeBody(home, pages, meta) {
  const hasOverview = Boolean(home.howItWorks?.length || home.why?.length || home.features?.length);
  const quickNum = hasOverview ? '02' : '01';
  const docsNum = hasOverview ? '03' : '02';
  const relNum = hasOverview ? '04' : '03';
  const firstDoc = pages[0]?.link ?? '/changelog/';
  const installMethods = extractInstallMethods(home.quick, meta.latestRelease);
  const workbenchHtml = renderWorkbench(installMethods, { ...meta, pageCount: pages.length });
  const overviewHtml = renderOverviewBand(home);
  const filterHtml = renderDocFilter(pages);

  const items = pages.map((page) => {
    const cat = pageCategory(page);
    return `  <li data-cw-cat="${escapeHtml(cat)}"><a href="${page.link}"><span class="cw-index-meta"><span class="cw-index-route">${escapeHtml(page.link)}</span><span class="cw-index-badge">${escapeHtml(page.type)}</span></span><span class="cw-index-title">${escapeHtml(page.title)}</span><span class="cw-index-desc">${escapeHtml(page.description)}</span></a></li>`;
  });

  const versionPill = meta.latestRelease
    ? `<a class="cw-hero-pill" href="/changelog/">v${escapeHtml(meta.latestRelease)}</a>`
    : '';

  return `<div class="cw-landing">
<section class="cw-hero">
<div class="cw-hero-grid">
<div class="cw-hero-copy">
<div class="cw-hero-eyebrow"><span class="cw-hero-brand">Constellation Works</span><span class="cw-hero-sep" aria-hidden="true">/</span><span class="cw-hero-project">${escapeHtml(home.name)}</span>${versionPill}</div>
<h1 id="_top" class="cw-hero-headline">${escapeHtml(home.tagline)}</h1>
<div class="cw-hero-lede">

${renderMarkdown(home.description)}

</div>
<div class="cw-hero-actions"><a class="cw-button primary" href="${firstDoc}">Read the docs <span class="cw-arrow" aria-hidden="true">→</span></a><a class="cw-button" href="#quick-start">Quick start</a><a class="cw-button ghost" href="${escapeHtml(meta.repository)}">GitHub <span class="cw-arrow" aria-hidden="true">↗</span></a></div>
<div class="cw-hero-status">

${renderMarkdown(home.status)}

</div>
</div>
${workbenchHtml ? `<div class="cw-hero-aside">\n${workbenchHtml}\n</div>` : ''}
</div>
</section>

${overviewHtml}

<section class="cw-home-section cw-quickstart-section">
<div class="cw-section-eyebrow">${quickNum} // QUICK START</div>

## Quick start

<div class="cw-quickstart-body">

${renderMarkdown(home.quick)}

</div>
</section>

<section class="cw-home-section cw-docs-section">
<div class="cw-section-head-row">
<div>
<div class="cw-section-eyebrow">${docsNum} // DOCUMENTATION</div>

## Documentation

</div>
<span class="cw-section-meta">${pages.length} ${pages.length === 1 ? 'page' : 'pages'}</span>
</div>
${filterHtml}
<ul class="cw-index${pages.length <= 2 ? ' cw-index-compact' : ''}">
${items.join('\n')}
</ul>
</section>

${renderReleaseStrip(meta.releases, relNum)}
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

  checkText('README.md', home.name);
  checkText('README.md', home.tagline, lineOf(home.taglineNode));
  for (const section of ['description', 'status', 'quick', 'why', 'howItWorks', 'features']) {
    if (home[section]?.length) {
      home[section] = guard.rewrite('README.md', home[section], home.definitions);
    }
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
    domain: declaration.domain,
    repository,
    ref: checkout.ref,
    logo: logoPath,
    favicon: `/favicon${faviconExt}`,
    licence,
    latestRelease: releases.latestRelease,
    latestReleaseDate: releases.latestReleaseDate,
    releaseCount: releases.releaseCount,
    pages: pages.map(({ title, link, description, type }) => ({ title, link, description, type })),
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

  writeFileSync(
    path.join(docsDir, 'index.md'),
    content(home.name, home.tagline, homeBody(home, pages, {
      repository,
      ref: checkout.ref,
      licence,
      latestRelease: releases.latestRelease,
      releases,
    }), { template: 'splash' }),
  );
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
  return guard;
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
    const guard = stageProject(root, checkout);
    execFileSync(process.execPath, [path.join(kit, 'node_modules/astro/bin/astro.mjs'), 'build'], {
      cwd: root,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
      stdio: 'inherit',
    });
    const built = path.join(root, 'dist');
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
