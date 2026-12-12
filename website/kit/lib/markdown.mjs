import { parseFragment } from 'parse5';
import { unified } from 'unified';
import parse from 'remark-parse';
import gfm from 'remark-gfm';
import stringify from 'remark-stringify';
import { parse as yaml } from 'yaml';

const markdown = unified().use(parse).use(gfm).use(stringify, { fences: true });
const release = /^v?(\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?)(?:\s+[–—-]\s+(\d{4}-\d{2}-\d{2}))?$/;
const statusLabel = /^(?:\*\*)?status(?:\*\*)?:/i;
const statusLanguage = /\b(?:pre[- ](?:1\.0|release)|experimental|beta|alpha|not (?:yet )?supported)\b/i;

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function fail(file, line, message) {
  throw new Error(`${file}:${line}: ${message}`);
}

export function tree(text) {
  return markdown.parse(text);
}

export function renderMarkdown(children) {
  return markdown.stringify({ type: 'root', children }).trim();
}

export function* walk(node) {
  yield node;
  for (const child of node.children ?? node.childNodes ?? []) yield* walk(child);
  if (node.content) yield* walk(node.content);
}

export const attr = (node, name) => node.attrs?.find((attribute) => attribute.name === name)?.value;
export const plain = (node) => node.alt ?? node.value ?? [...(node.children ?? node.childNodes ?? [])]
  .map(plain).join('');

export const lineOf = (node) => node.position?.start.line ?? 1;
export const heading = (node, name, depth = 2) => node.type === 'heading' &&
  node.depth === depth && plain(node).trim().toLowerCase() === name;

function splitFrontmatter(file, text) {
  const match = text.match(/^---[\t ]*\r?\n([\s\S]*?)^---[\t ]*(?:\r?\n|$)/m);
  if (!match || match.index !== 0) return { metadata: {}, source: text };
  // Rescue unquoted inline hashtags (e.g. `#scribe`) in single-line summary values
  // that standard YAML would otherwise strip as comments.
  const rawYaml = match[1].replace(/^(summary[\t ]*:[\t ]*)([^"'\r\n|>].*\s#[a-zA-Z0-9_-].*)$/gm, (_, prefix, val) =>
    `${prefix}${JSON.stringify(val.trim())}`);
  let metadata;
  try {
    metadata = yaml(rawYaml) ?? {};
  } catch (error) {
    fail(file, (error.linePos?.[0]?.line ?? 1) + 1, 'invalid YAML frontmatter');
  }
  // Preserve source offsets while omitting the original frontmatter.
  const source = match[0].replace(/[^\r\n]/g, ' ') + text.slice(match[0].length);
  return { metadata, source };
}

export function doc(file, text) {
  const { metadata, source } = splitFrontmatter(file, text);
  for (const key of ['summary', 'type']) {
    if (typeof metadata[key] !== 'string' || !metadata[key].trim()) {
      fail(file, 1, `missing frontmatter field "${key}"`);
    }
  }
  if (!['guide', 'reference'].includes(metadata.type)) {
    const line = text.split(/\r?\n/).findIndex((line) => /^type\s*:/.test(line));
    fail(file, Math.max(line + 1, 1), 'frontmatter "type" must be guide or reference');
  }
  const { children } = tree(source);
  const firstHeading = children.findIndex((node) => node.type === 'heading');
  const title = firstHeading < 0 ? '' : plain(children[firstHeading]).trim();
  if (!title) fail(file, 1, 'missing a heading for the page title');
  children.splice(firstHeading, 1);
  return { title, description: metadata.summary.trim(), type: metadata.type, children };
}

function section(children, first) {
  if (first < 0) return [];
  const depth = children[first].depth;
  const end = children.findIndex((node, index) => index > first && node.type === 'heading' && node.depth <= depth);
  return children.slice(first + 1, end < 0 ? undefined : end);
}

function headerInfo(children) {
  const h1 = children.find((node) => node.type === 'heading' && node.depth === 1);
  if (h1) {
    const tagline = children[children.indexOf(h1) + 1];
    return { name: plain(h1).trim(), tagline: tagline?.type === 'paragraph' ? plain(tagline).trim() : '',
      taglineNode: tagline, next: children.indexOf(h1) + 2 };
  }

  // The project-docs standard uses centered HTML blocks for the logo and badges.
  const elements = [];
  let next = 0;
  for (const node of children) {
    if (node.type !== 'html') break;
    const fragment = parseFragment(node.value, { sourceCodeLocationInfo: true });
    elements.push(...[...walk(fragment)].map((element) => ({ element, node })));
    next++;
  }
  const nameNode = elements.find(({ element }) => element.tagName === 'h1');
  const logo = elements.find(({ element }) => element.tagName === 'img' &&
    attr(element, 'alt') && !/shields\.io|badge/i.test(attr(element, 'src') ?? ''));
  const taglineNode = elements.find(({ element }) => element.tagName === 'p' && plain(element).trim());
  return {
    name: nameNode ? plain(nameNode.element).trim() : (attr(logo?.element ?? {}, 'alt') ?? '').replace(/\s+logo$/i, '').trim(),
    tagline: taglineNode ? plain(taglineNode.element).trim() : '',
    taglineNode: taglineNode && {
      position: { start: { line: lineOf(taglineNode.node) + taglineNode.element.sourceCodeLocation.startLine - 1 } },
    },
    next,
  };
}

function inferInstallLabel(command) {
  if (/\bnpm\s+install\b/.test(command)) return 'npm';
  if (/\bcargo\s+install\b/.test(command)) return 'cargo';
  if (/\bbrew\s+install\b/.test(command)) return 'Homebrew';
  if (/\binstall\.sh\b|\bcurl\b/.test(command)) return 'install.sh';
  return 'Shell';
}

function extractDetailsInstallMethods(nodes) {
  const methods = [];
  let current = null;
  for (const node of nodes) {
    if (node.type === 'html') {
      const openMatch = node.value.match(/<details\b[^>]*>[\s\S]*?<summary\b[^>]*>([\s\S]*?)<\/summary>/i);
      if (openMatch) {
        const label = openMatch[1].replace(/<[^>]+>/g, '').trim();
        current = { label, nodes: [] };
        const inlineAfterSummary = node.value.slice(openMatch.index + openMatch[0].length);
        const closeIdx = inlineAfterSummary.search(/<\/details>/i);
        const bodyText = (closeIdx >= 0 ? inlineAfterSummary.slice(0, closeIdx) : inlineAfterSummary).trim();
        if (bodyText) current.nodes.push(...tree(bodyText).children);
        if (closeIdx >= 0) {
          methods.push(current);
          current = null;
        }
        continue;
      }
      if (current && /<\/details>/i.test(node.value)) {
        methods.push(current);
        current = null;
        continue;
      }
    }
    if (current) current.nodes.push(node);
  }
  if (current) methods.push(current);

  const result = [];
  for (const item of methods) {
    const codeBlock = item.nodes.find((n) => n.type === 'code' && n.value?.trim());
    if (codeBlock) {
      result.push({
        label: item.label || inferInstallLabel(codeBlock.value),
        command: codeBlock.value.trim(),
        lang: codeBlock.lang || 'sh',
      });
      continue;
    }
    // Fallback: inline shell command inside a paragraph (e.g. "run `cargo install ...`").
    const inlineCodes = item.nodes.flatMap((n) => [...walk(n)])
      .filter((n) => n.type === 'inlineCode' && /\b(?:cargo|npm|sh|curl|brew|make|git)\b/.test(n.value));
    if (inlineCodes.length) {
      result.push({
        label: item.label || inferInstallLabel(inlineCodes[0].value),
        command: inlineCodes[0].value.trim(),
        lang: 'sh',
      });
    }
  }
  return result;
}

export function extractInstallMethods(quickNodes, latestRelease) {
  const methods = [];
  const primary = quickNodes.find((node) => node.type === 'code' && node.value?.trim());
  if (primary) {
    methods.push({
      label: inferInstallLabel(primary.value),
      command: primary.value.trim(),
      lang: primary.lang || 'sh',
    });
  }
  for (const alt of extractDetailsInstallMethods(quickNodes)) {
    if (!methods.some((existing) => existing.label.toLowerCase() === alt.label.toLowerCase())) {
      methods.push(alt);
    }
  }
  return methods.map((method) => {
    const pinned = latestRelease ? method.command.replace(/\bvX\.Y\.Z\b/g, `v${latestRelease}`) : method.command;
    return {
      ...method,
      command: pinned,
      versionPinned: pinned !== method.command,
    };
  });
}

export function readme(text) {
  const file = 'README.md';
  const { children } = tree(text);
  const { name, tagline, taglineNode, next } = headerInfo(children);
  if (!name) fail(file, 1, 'missing project name in the README header');
  if (!tagline) fail(file, lineOf(taglineNode), 'missing tagline in the README header');
  const quickHeading = children.findIndex((node) => heading(node, 'quick start') || heading(node, 'quickstart'));
  const quick = section(children, quickHeading);
  if (!quick.length) fail(file, lineOf(children[quickHeading] ?? {}), 'missing Quick start section or content');

  const descriptionHeading = children.findIndex((node) => heading(node, 'description'));
  const statusHeading = children.findIndex((node) => heading(node, 'status'));
  const introEnd = children.findIndex((node, index) => index >= next && node.type === 'heading');
  const intro = children.slice(next, introEnd < 0 ? undefined : introEnd);
  const firstProse = intro.find((node) => node.type === 'paragraph' && plain(node).trim());
  let description = descriptionHeading < 0 ? (firstProse ? [firstProse] : []) : section(children, descriptionHeading);
  let status = section(children, statusHeading);
  const statusParagraph = intro.find((node) => node.type === 'paragraph' && statusLabel.test(plain(node).trim())) ??
    intro.find((node) => node.type === 'paragraph' && node !== firstProse && statusLanguage.test(plain(node)));
  if (!status.length && statusParagraph) status = [statusParagraph];

  // Canon folds the pre-1.0 line into its opening paragraph. Keep its
  // links and source line numbers when making that status a separate block.
  if (!status.length && description.length === 1 && description[0].type === 'paragraph') {
    const paragraph = description[0];
    const lines = text.slice(paragraph.position.start.offset, paragraph.position.end.offset).split('\n');
    const statusIndex = lines.findIndex((line, index) => index > 0 && statusLanguage.test(line));
    if (statusIndex > 0) {
      const line = lineOf(paragraph);
      description = tree('\n'.repeat(line - 1) + lines.slice(0, statusIndex).join('\n')).children;
      status = tree('\n'.repeat(line + statusIndex - 1) + lines.slice(statusIndex).join('\n')).children;
    }
  }
  if (!description.length || description[0] === statusParagraph) fail(file, lineOf(children[next] ?? {}), 'missing description after the README header');
  if (!status.length) fail(file, lineOf(description.at(-1)), 'missing status line');

  const why = section(children, children.findIndex((node) => heading(node, 'why')));
  const howItWorks = section(children, children.findIndex((node) => heading(node, 'how it works')));
  const features = section(children, children.findIndex((node) => heading(node, 'features')));

  const licence = section(children, children.findIndex((node) => heading(node, 'licence') || heading(node, 'license')));
  const footerLink = licence.flatMap((node) => [...walk(node)]).find((node) => node.type === 'link' || node.type === 'linkReference');

  return { name, tagline, taglineNode, description, status, quick, quickHeading: children[quickHeading],
    why, howItWorks, features,
    footerLink, definitions: children.filter((node) => node.type === 'definition') };
}

export function releaseInfo(title) {
  const unbracketed = title.trim().replace(/^\[([^\]]+)\]/, '$1');
  const match = unbracketed.match(release);
  return match && { version: match[1], date: match[2] };
}

export function changelog(file, text) {
  const { source } = splitFrontmatter(file, text);
  const { children } = tree(source);
  const title = children.find((node) => node.type === 'heading' && node.depth === 1);
  const visible = [];
  let latestRelease = null;
  let latestReleaseDate = null;
  let releaseCount = 0;
  let inLatest = false;
  let latestExcerpt = '';
  let unreleased = false;
  for (const node of children) {
    if (node === title) continue;
    if (node.type === 'heading' && node.depth === 2) {
      unreleased = /^\[?unreleased\]?$/i.test(plain(node).trim());
      const info = releaseInfo(plain(node));
      if (info) {
        releaseCount++;
        if (!latestRelease) {
          latestRelease = info.version;
          latestReleaseDate = info.date ?? null;
          inLatest = true;
        } else {
          inLatest = false;
        }
      } else {
        inLatest = false;
      }
    } else if (inLatest && !latestExcerpt) {
      if (node.type === 'paragraph') {
        latestExcerpt = plain(node).replace(/\s+/g, ' ').trim();
      } else if (node.type === 'list' && node.children?.length) {
        latestExcerpt = plain(node.children[0]).replace(/\s+/g, ' ').trim();
      }
    }
    if (!unreleased) visible.push(node);
  }
  if (!latestRelease) fail(file, 1, 'missing a released version heading');
  if (latestExcerpt.length > 220) latestExcerpt = latestExcerpt.slice(0, 217).trimEnd() + '…';
  return { children: visible, titleNode: title, latestRelease, latestReleaseDate, releaseCount, latestExcerpt };
}
