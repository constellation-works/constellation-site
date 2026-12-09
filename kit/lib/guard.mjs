import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { parse, parseFragment } from 'parse5';
import { attr, escapeHtml, fail, lineOf, walk } from './markdown.mjs';

const TRACKER_PREFIXES = ['ORB'];
const trackerId = new RegExp(`\\b(?:${TRACKER_PREFIXES.join('|')})-\\d+\\b`, 'i');
const offsite = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;
const encodePath = (file) => file.split('/').map(encodeURIComponent).join('/');

export function checkText(file, text, line = 1) {
  const match = trackerId.exec(text);
  if (match) {
    const matchLine = line + text.slice(0, match.index).split('\n').length - 1;
    fail(file, matchLine, `private tracker ID ${match[0]}`);
  }
}

function decode(value, file, line) {
  try {
    return decodeURIComponent(value);
  } catch {
    fail(file, line, `invalid URL escape in "${value}"`);
  }
}

export function createGuard({ checkout, repository, routes, domain, copyAsset }) {
  const pending = [];
  const origin = new URL(`https://${domain}`).origin;
  const siteRoutes = new Set(routes.values());

  function resolve(url, file, line, kind = 'link') {
    checkText(file, url, line);
    const absolute = url.startsWith('//') ? `https:${url}` : url;
    if (offsite.test(url)) {
      if (/^https?:/i.test(absolute)) {
        let target;
        try {
          target = new URL(absolute);
        } catch {
          fail(file, line, `invalid link "${url}"`);
        }
        if (target.origin === origin) pending.push({ file, line, url, target });
      }
      return url;
    }

    const [, pathname, suffix] = url.match(/^([^?#]*)([\s\S]*)$/);
    const relative = decode(pathname, file, line);
    checkText(file, relative, line);
    const source = relative ? path.posix.normalize(path.posix.join(
      relative.startsWith('/') ? '' : path.posix.dirname(file), relative,
    )).replace(/^\/|\/$/g, '') || '.' : file;
    if (source === '..' || source.startsWith('../') || source.split('/').includes('.git')) {
      fail(file, line, `link escapes the checkout: "${url}"`);
    }

    const absoluteRoute = relative.endsWith('/') ? relative : relative + '/';
    const route = relative.startsWith('/') && siteRoutes.has(absoluteRoute) ? absoluteRoute : routes.get(source);
    if (route && kind === 'link') {
      const target = new URL(route + suffix, origin);
      pending.push({ file, line, url, target });
      return route + suffix;
    }

    const entry = checkout.kind(source);
    if (!entry || (kind === 'asset' && entry !== 'blob')) fail(file, line, `dead link "${url}" (no "${source}" at ${checkout.ref})`);
    if (kind === 'asset') return copyAsset(source) + suffix;
    const ref = encodeURIComponent(checkout.ref);
    const action = entry === 'tree' ? 'tree' : 'blob';
    return `${repository}/${action}/${ref}${source === '.' ? '' : '/' + encodePath(source)}${suffix}`;
  }

  function rewriteHtml(node, file) {
    const fragment = parseFragment(node.value, { sourceCodeLocationInfo: true });
    const edits = [];
    for (const element of walk(fragment)) {
      if (element.nodeName === '#text') {
        checkText(file, element.value, lineOf(node) + (element.sourceCodeLocation?.startLine ?? 1) - 1);
      }
      const locations = element.sourceCodeLocation?.attrs;
      for (const attribute of element.attrs ?? []) {
        const location = locations?.[attribute.name];
        if (!location) continue;
        const line = lineOf(node) + location.startLine - 1;
        checkText(file, attribute.value, line);
        if (!['href', 'src', 'poster', 'srcset'].includes(attribute.name)) continue;
        const resolveAsset = (url) => resolve(url, file, line, 'asset');
        const value = attribute.name === 'srcset' && !attribute.value.startsWith('data:')
          ? attribute.value.split(/,\s*/).map((candidate) => candidate.replace(/^\S+/, resolveAsset)).join(', ')
          : resolve(attribute.value, file, line, attribute.name === 'href' ? 'link' : 'asset');
        if (value !== attribute.value) {
          edits.push({ ...location, replacement: `${attribute.name}="${escapeHtml(value)}"` });
        }
      }
    }
    for (const { startOffset, endOffset, replacement } of edits.sort((a, b) => b.startOffset - a.startOffset)) {
      node.value = node.value.slice(0, startOffset) + replacement + node.value.slice(endOffset);
    }
  }

  function rewrite(file, children, definitions = children.filter((node) => node.type === 'definition')) {
    // Resolve reference links at the use site. Definitions can be shared by the
    // README's selected sections and its unpublished sections.
    const byId = new Map();
    for (const definition of definitions) {
      if (!byId.has(definition.identifier)) byId.set(definition.identifier, definition);
    }
    for (const node of walk({ children })) {
      const line = lineOf(node);
      if (node.type === 'definition') continue;
      for (const value of [node.value, node.alt, node.title]) {
        if (typeof value === 'string') checkText(file, value, line);
      }
      if (node.type === 'html') rewriteHtml(node, file);
      if (node.type === 'linkReference' || node.type === 'imageReference') {
        const definition = byId.get(node.identifier);
        if (!definition) fail(file, line, `missing link definition "${node.identifier}"`);
        node.type = node.type === 'linkReference' ? 'link' : 'image';
        node.url = definition.url;
        node.title = definition.title;
      }
      if (node.type === 'link' || node.type === 'image') {
        node.url = resolve(node.url, file, line, node.type === 'image' ? 'asset' : 'link');
      }
    }
    return children.filter((node) => node.type !== 'definition');
  }

  function verify(output) {
    const pageAnchors = new Map();
    for (const [source, route] of routes) {
      const builtFile = path.join(output, route, 'index.html');
      const ids = new Set();
      const html = parse(readFileSync(builtFile, 'utf8'), { sourceCodeLocationInfo: true });
      for (const element of walk(html)) {
        const line = element.sourceCodeLocation?.startLine ?? 1;
        if (element.nodeName === '#text') checkText(`${source} (rendered)`, element.value, line);
        for (const attribute of element.attrs ?? []) checkText(`${source} (rendered)`, attribute.value, line);
        for (const name of ['id', ...(element.tagName === 'a' ? ['name'] : [])]) {
          const value = attr(element, name);
          if (value) ids.add(value);
        }
      }
      pageAnchors.set(route, ids);
    }

    for (const { file, line, url, target } of pending) {
      const pathname = decode(target.pathname, file, line);
      const route = pathname.endsWith('/') ? pathname : pathname + '/';
      const ids = pageAnchors.get(route);
      if (ids) {
        const anchor = decode(target.hash.slice(1), file, line);
        if (anchor && !ids.has(anchor)) fail(file, line, `dead link "${url}" (no anchor "${anchor}" on ${route})`);
        continue;
      }
      const asset = path.join(output, pathname);
      if (!asset.startsWith(output + path.sep) || !existsSync(asset) || !statSync(asset).isFile()) {
        fail(file, line, `dead link "${url}" (no built page or asset at ${pathname})`);
      }
    }
  }

  return { rewrite, resolve, verify };
}
