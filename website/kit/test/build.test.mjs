import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';
import { attr, plain, walk } from '../lib/markdown.mjs';

const kit = fileURLToPath(new URL('../', import.meta.url));
const fixture = path.join(kit, 'fixture');
const scratch = process.env.ORBIT_SCRATCH_DIR ?? path.join(kit, 'node_modules/.cache');

function sandbox(t) {
  mkdirSync(scratch, { recursive: true });
  const root = mkdtempSync(path.join(scratch, 'kit-test-'));
  t.after(() => rmSync(root, { recursive: true }));
  return root;
}

function git(project, ...args) {
  return execFileSync('git', ['-C', project, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test',
    '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' }).trim();
}

function commit(project) {
  git(project, 'add', '.');
  git(project, 'commit', '-qm', 'Fixture');
}

function fixtureCheckout(t) {
  const root = sandbox(t);
  const project = path.join(root, 'checkout');
  cpSync(fixture, project, { recursive: true });
  git(project, 'init', '-q');
  return { project, output: path.join(root, 'output') };
}

function build(project, output, ref) {
  const args = [path.join(kit, 'build.mjs'), project, output];
  if (ref) args.push('--ref', ref);
  const result = spawnSync(process.execPath, args, { encoding: 'utf8' });
  if (result.error) throw result.error;
  return result;
}

function elements(output, file = 'index.html') {
  return [...walk(parse(readFileSync(path.join(output, file), 'utf8')))];
}

function byClass(nodes, name) {
  return nodes.filter((node) => attr(node, 'class')?.split(/\s+/).includes(name));
}

test('builds the fixture home, ordered docs, pinned repository links and release disclosures', (t) => {
  const output = path.join(sandbox(t), 'output');
  const buildResult = build(fixture, output);
  assert.equal(buildResult.status, 0, buildResult.stderr);
  const home = elements(output);
  assert.match(plain(byClass(home, 'cw-hero-headline')[0]), /^Versioned engineering rules/);
  assert.match(plain(byClass(home, 'cw-hero-lede')[0]), /Canon keeps engineering rules in Git/);
  assert.match(plain(byClass(home, 'cw-hero-status')[0]), /Pre-1\.0/);
  assert.match(plain(byClass(home, 'cw-home-section')[0]), /canon init my-rules/);
  const index = byClass(home, 'cw-index')[0];
  assert.deepEqual([...walk(index)].filter((node) => node.tagName === 'a').map((node) => attr(node, 'href')),
    ['/usage/', '/format/']);
  assert.ok(home.some((node) => node.tagName === 'link' && attr(node, 'rel')?.split(' ').includes('icon') && attr(node, 'href') === '/favicon.svg'));
  assert.deepEqual(readFileSync(path.join(output, 'favicon.svg')), readFileSync(path.join(fixture, 'docs/assets/logo.svg')));

  const usage = elements(output, 'usage/index.html');
  assert.equal(plain(usage.find((node) => node.tagName === 'h1')), 'Using canon');
  assert.match(attr(usage.find((node) => attr(node, 'name') === 'description'), 'content'), /^Create a canon/);
  assert.ok(usage.some((node) => attr(node, 'href') === '/format/#record-fields'));
  assert.ok(usage.some((node) => attr(node, 'href') === 'https://github.com/constellation-works/canon/blob/v0.1.0/LICENSE'));
  assert.ok(usage.some((node) => attr(node, 'aria-current') === 'page' && attr(node, 'href') === '/usage/'));
  for (const [label, link] of [['Guides', '/usage/'], ['Reference', '/format/']]) {
    assert.ok(usage.some((node) => node.tagName === 'details' &&
      plain(node.childNodes.find((child) => child.tagName === 'summary') ?? {}).trim() === label &&
      [...walk(node)].some((child) => attr(child, 'href') === link)));
  }

  const changelog = elements(output, 'changelog/index.html');
  const releases = byClass(changelog, 'cw-release');
  assert.equal(releases.length, 2);
  assert.ok(releases.every((node) => node.tagName === 'details'));
  assert.match(plain(releases[0]), /0\.1\.0.*Latest/s);
  assert.equal(byClass(releases.flatMap((node) => [...walk(node)]), 'cw-breaking').length, 1);
  assert.doesNotMatch(plain(releases[0]), /This entry is excluded/);
  assert.ok(existsSync(path.join(output, 'pagefind/pagefind.js')));
});

test('builds the chosen Git ref without reading working-tree docs and uses declaration assets', (t) => {
  const { project, output } = fixtureCheckout(t);
  const declaration = path.join(project, 'site.toml');
  writeFileSync(declaration, readFileSync(declaration, 'utf8')
    .replace('accent =', 'favicon = "docs/assets/icon.svg"\naccent =')
    .replace('#FCA311', '#4FD1C5').replace('#8F5600', '#0B6E66') +
    '\n[[page]]\nsource = "docs/advanced/format.md"\n');
  mkdirSync(path.join(project, 'docs/advanced'));
  writeFileSync(path.join(project, 'docs/advanced/format.md'),
    '---\ntype: reference\nsummary: The advanced rule format.\n---\n\n# Advanced format\n\nSee [the basic format](../format.md).\n');
  appendFileSync(path.join(project, 'docs/usage.md'), '\nSee [the advanced format](advanced/format.md) or [the base flag](#compare-with---base).\n\n## Compare with --base\n');
  const icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><circle r="4"/></svg>';
  writeFileSync(path.join(project, 'docs/assets/icon.svg'), icon);
  commit(project);
  git(project, 'tag', 'sample-build');
  writeFileSync(path.join(project, 'docs/usage.md'), 'Unpublished version');
  commit(project);
  appendFileSync(declaration, '\n invalid TOML');
  const result = build(project, output, 'sample-build');
  assert.equal(result.status, 0, result.stderr);
  const usage = elements(output, 'usage/index.html');
  assert.ok(usage.some((node) => attr(node, 'href')?.endsWith('/blob/sample-build/LICENSE')));
  assert.ok(usage.some((node) => attr(node, 'href') === '/advanced/format/'));
  assert.equal(plain(usage.find((node) => attr(node, 'id') === 'compare-with---base')), 'Compare with --base');
  assert.ok(elements(output, 'advanced/format/index.html').some((node) => attr(node, 'href') === '/format/'));
  assert.ok(usage.some((node) => node.tagName === 'img' && attr(node, 'src')?.startsWith('/_astro/logo.')));
  assert.doesNotMatch(plain(usage.find((node) => node.tagName === 'h1')), /Unpublished version/);
  assert.equal(readFileSync(path.join(output, 'favicon.svg'), 'utf8'), icon);
  const css = readdirSync(path.join(output, '_astro')).filter((file) => file.endsWith('.css'))
    .map((file) => readFileSync(path.join(output, '_astro', file), 'utf8')).join('');
  assert.match(css, /--cw-accent-dark:#4fd1c5/i);
  assert.match(css, /--cw-accent-light:#0b6e66/i);
});

const negativeFixtures = [
  ['private tracker ID', 'docs/usage.md', (text) => text + '\nTracked in ORB-12345.\n',
    /docs\/usage\.md:\d+: private tracker ID ORB-12345/, true],
  ['missing repo path', 'docs/usage.md', (text) => text + '\n[Missing file](missing.md)\n',
    /docs\/usage\.md:\d+: dead link "missing\.md"/, true],
  ['missing site anchor', 'docs/usage.md', (text) => text + '\n[Missing section](format.md#nothing-here)\n',
    /docs\/usage\.md:\d+: dead link "format\.md#nothing-here"/, true],
  ['missing summary', 'docs/usage.md', (text) => text.replace(/^summary:.*\n/m, ''),
    /docs\/usage\.md:1: missing frontmatter field "summary"/],
  ['missing type', 'docs/usage.md', (text) => text.replace(/^type:.*\n/m, ''),
    /docs\/usage\.md:1: missing frontmatter field "type"/],
  ['missing README status', 'README.md', (text) => text.replace(/^\*\*Status:.*\n/m, ''),
    /README\.md:\d+: missing status line/],
  ['missing README quick start', 'README.md', (text) => text.replace('## Quick start', '## Install'),
    /README\.md:\d+: missing Quick start section/],
];

for (const [name, file, mutate, error, lastLine] of negativeFixtures) {
  test(`guard reports ${name} with its source location`, (t) => {
    const { project, output } = fixtureCheckout(t);
    const target = path.join(project, file);
    const source = mutate(readFileSync(target, 'utf8'));
    writeFileSync(target, source);
    commit(project);
    const result = build(project, output);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, error);
    if (lastLine) {
      const lines = source.trimEnd().split('\n').length;
      assert.ok(result.stderr.startsWith(`${file}:${lines}:`), result.stderr);
    }
    assert.equal(existsSync(output), false);
    t.diagnostic(result.stderr.trim());
  });
}

test('renders Template 3 install workbench, overview sections, doc masthead and Breaking panels', (t) => {
  const { project, output } = fixtureCheckout(t);
  writeFileSync(path.join(project, 'README.md'), `<div align="center">
  <h1>canon</h1>
  <p>Versioned engineering rules for the repositories agents work in.</p>
</div>

Canon keeps engineering rules in Git.

**Status:** Pre-1.0.

## Why

- Rules stay next to the code.
- Checks run in CI.

## How it works

\`\`\`text
You:   canon check
canon: 0 violations
\`\`\`

Each adopting repository tracks a pinned version.

## Quick start

\`\`\`sh
curl -fsSL https://example.test/vX.Y.Z/install.sh
sh install.sh vX.Y.Z
\`\`\`

<details>
<summary>Build from source</summary>

Run \`cargo install --git https://github.com/constellation-works/canon --locked canon\`.
</details>

## Licence

[MIT](LICENSE).
`);
  writeFileSync(path.join(project, 'docs/usage.md'),
    '---\ntype: guide\nsummary: Mark a rule with #canon and run checks.\n---\n\n# Using canon\n\n## Start a canon\n\nBody text.\n');
  writeFileSync(path.join(project, 'CHANGELOG.md'),
    '# Changelog\n\n## 0.1.0 - 2026-12-08\n\n### Breaking\n\n- Schema migrated.\n');
  commit(project);

  const result = build(project, output);
  assert.equal(result.status, 0, result.stderr);

  const home = elements(output);
  const tabs = home.filter((node) => attr(node, 'data-cw-tab') !== undefined).map((node) => plain(node).trim());
  assert.deepEqual(tabs, ['install.sh', 'Source']);
  const firstPanel = home.find((node) => attr(node, 'data-cw-panel') === '0');
  assert.match(plain(firstPanel), /v0\.1\.0\/install\.sh/);
  assert.doesNotMatch(plain(firstPanel), /vX\.Y\.Z/);
  assert.equal(byClass(home, 'cw-transcript').length, 1);
  assert.equal(byClass(home, 'cw-cap-card').length, 2);
  assert.equal(byClass(home, 'cw-release-strip').length, 1);

  const usage = elements(output, 'usage/index.html');
  assert.equal(plain(byClass(usage, 'cw-doc-eyebrow')[0]).trim(), 'GUIDE // /usage/');
  assert.equal(plain(byClass(usage, 'cw-doc-lede')[0]).trim(), 'Mark a rule with #canon and run checks.');

  const changelog = elements(output, 'changelog/index.html');
  assert.equal(byClass(changelog, 'cw-breaking').length, 1);
});
