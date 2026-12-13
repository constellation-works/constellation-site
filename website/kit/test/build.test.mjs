import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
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

// Runs a page's inline theme provider as the browser does before first paint, with the
// OS preferring dark, and returns the theme it sets. `stored` is the saved choice, or
// 'blocked' for a browser that refuses site data.
function firstTheme(output, file, stored) {
  const script = elements(output, file).find((node) => node.tagName === 'script' &&
    node.childNodes[0]?.value?.includes('StarlightThemeProvider ='));
  assert.ok(script, `${file} has the inline theme provider`);
  let head = script;
  while (head && head.tagName !== 'head') head = head.parentNode;
  assert.ok(head, `${file} runs the theme provider in <head>, before first paint`);
  const root = { dataset: {} };
  const context = {
    window: {},
    document: { documentElement: root, querySelectorAll: () => [], querySelector: () => null },
    matchMedia: (query) => ({ matches: /prefers-color-scheme:\s*dark/.test(query) }),
  };
  Object.defineProperty(context, 'localStorage', {
    get() {
      if (stored === 'blocked') throw new Error('SecurityError: site data is blocked');
      return { getItem: (key) => (key === 'cw-theme-choice' ? stored : null) };
    },
  });
  vm.runInNewContext(script.childNodes[0].value, context);
  return root.dataset.theme;
}

test('builds the fixture home, ordered docs, pinned repository links and release disclosures', (t) => {
  const output = path.join(sandbox(t), 'output');
  const buildResult = build(fixture, output);
  assert.equal(buildResult.status, 0, buildResult.stderr);
  const home = elements(output);
  assert.match(plain(byClass(home, 'cw-hero-headline')[0]), /^Versioned engineering rules/);
  assert.match(plain(byClass(home, 'cw-hero-lede')[0]), /Canon keeps engineering rules in Git/);
  assert.match(plain(byClass(home, 'cw-hero-status')[0]), /Pre-1\.0/);
  const quick = byClass(home, 'cw-home-section')[0];
  const blocks = [...walk(quick)].filter((node) => node.tagName === 'pre');
  assert.equal(blocks.length, 1);
  assert.deepEqual(byClass([...walk(blocks[0])], 'ec-line').map((line) => plain(line).trim()),
    ['npm install -g @orbit-tools/canon', 'canon setup']);
  assert.doesNotMatch(plain(quick), /toolchain|canon init|cargo install/);
  const index = byClass(home, 'cw-index')[0];
  assert.deepEqual([...walk(index)].filter((node) => node.tagName === 'a').map((node) => attr(node, 'href')),
    ['/usage/', '/format/']);
  assert.ok(home.some((node) => node.tagName === 'link' && attr(node, 'rel')?.split(' ').includes('icon') && attr(node, 'href') === '/favicon.svg'));
  assert.deepEqual(readFileSync(path.join(output, 'favicon.svg')), readFileSync(path.join(fixture, 'docs/assets/logo.svg')));

  const usage = elements(output, 'usage/index.html');
  const story = elements(output, 'story/index.html');
  assert.equal(story.filter((node) => node.tagName === 'h1').length, 1);
  assert.ok(byClass(story, 'cw-story').length);
  assert.ok(story.some((node) => attr(node, 'href') === '/#quick-start'));
  assert.ok(story.some((node) => attr(node, 'href') === '/usage/'));
  for (const page of [home, usage, story]) {
    const top = byClass(page, 'cw-topnav')[0];
    const link = [...walk(top)].find((node) => attr(node, 'href') === '/story/');
    assert.equal(plain(link).trim(), 'Story');
    assert.equal(attr(link, 'aria-current'), page === story ? 'true' : undefined);
    const mobile = byClass(page, page === usage ? 'sidebar-content' : 'cw-home-menu-nav')[0];
    assert.ok([...walk(mobile)].some((node) => attr(node, 'href') === '/story/'));
    assert.equal(attr(page.find((node) => node.tagName === 'html'), 'data-theme'), 'light');
  }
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

  // Light on a first visit, even when the OS prefers dark; a saved dark choice is kept.
  for (const file of ['index.html', 'usage/index.html', 'story/index.html']) {
    assert.equal(firstTheme(output, file, null), 'light', `${file}: clean storage`);
    assert.equal(firstTheme(output, file, 'blocked'), 'light', `${file}: blocked storage`);
    assert.equal(firstTheme(output, file, 'dark'), 'dark', `${file}: saved dark`);
    assert.equal(firstTheme(output, file, 'light'), 'light', `${file}: saved light`);
  }
  const css = readdirSync(path.join(output, '_astro')).filter((file) => file.endsWith('.css'))
    .map((file) => readFileSync(path.join(output, '_astro', file), 'utf8')).join('');
  // Without the script the light palette still applies: it is keyed on the absence of dark.
  assert.match(css, /:root:not\(\[data-theme=['"]?dark['"]?\]\)\{[^}]*color-scheme:\s*light/);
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
  ['a page shadowing the story', 'site.toml', (text) => text + '\n[[page]]\nsource = "docs/story.md"\n',
    /site\.toml:\d+: duplicate or reserved page route "\/story\/"/],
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
