import { existsSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { parseArgs } from 'node:util';

const SITES = [
  { id: 'canon', name: 'Canon', tag: 'v0.1.0', accent: '#8F5600', summary: 'Versioned engineering rules for the repositories agents work in.' },
  { id: 'scribe', name: 'Scribe', tag: 'v0.5.0', accent: '#0B6E66', summary: 'A local record of what you asked to remember.' },
  { id: 'formation', name: 'Formation', tag: 'v0.4.0', accent: '#6741D9', summary: 'Coordinate AI coding sessions across workspaces.' },
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
};

function parseCookies(header) {
  const result = {};
  for (const part of String(header || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) result[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return result;
}

function resolveSite(req, available) {
  const host = String(req.headers.host || '').split(':')[0].toLowerCase();
  for (const site of available) {
    if (host === `${site.id}.localhost` || host.startsWith(`${site.id}.`)) return site.id;
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.cw_preview_site && available.some((s) => s.id === cookies.cw_preview_site)) {
    return cookies.cw_preview_site;
  }
  return null;
}

function launcherHtml(port, available) {
  const cards = available.map((site) => `
    <article class="card" style="--accent:${site.accent}">
      <div class="meta"><span>${site.tag}</span><span>${site.id}.constellation-works.com</span></div>
      <h2>${site.name}</h2>
      <p>${site.summary}</p>
      <div class="actions">
        <a class="primary" href="http://${site.id}.localhost:${port}/">Open ${site.name} →</a>
        <a class="secondary" href="/__switch/${site.id}">Switch on 127.0.0.1</a>
      </div>
    </article>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Constellation Project Sites — Template 3 Preview</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: #f8f7f4; color: #15161a; padding: 3rem 1.5rem; }
  .wrap { max-width: 64rem; margin: 0 auto; }
  .eyebrow { font-family: ui-monospace, monospace; font-size: 0.75rem; letter-spacing: 0.1em; text-transform: uppercase; color: #646672; }
  h1 { font-size: clamp(1.9rem, 4vw, 2.75rem); letter-spacing: -0.03em; margin: 0.5rem 0 0.75rem; }
  .lede { color: #3b3d46; max-width: 54ch; line-height: 1.6; margin: 0 0 2.5rem; }
  .grid { display: grid; gap: 1.25rem; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); }
  .card { background: #fff; border: 1px solid #e2dfd7; border-top: 3px solid var(--accent); border-radius: 12px; padding: 1.5rem; display: flex; flex-direction: column; gap: 0.75rem; box-shadow: 0 1px 2px rgba(21,22,26,.04), 0 10px 24px -18px rgba(21,22,26,.16); }
  .meta { display: flex; justify-content: space-between; font-family: ui-monospace, monospace; font-size: 0.75rem; color: #646672; }
  h2 { margin: 0; font-size: 1.35rem; letter-spacing: -0.02em; }
  .card p { margin: 0; color: #3b3d46; font-size: 0.94rem; line-height: 1.55; flex: 1; }
  .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.5rem; }
  .actions a { text-decoration: none; font-size: 0.875rem; font-weight: 600; padding: 0.55rem 0.9rem; border-radius: 6px; }
  .primary { background: var(--accent); color: #fff; }
  .secondary { border: 1px solid #d4d0c6; color: #15161a; }
</style>
</head>
<body>
  <main class="wrap">
    <div class="eyebrow">Constellation Works // Template 3 Local Preview (Port ${port})</div>
    <h1>Technical Monograph &amp; Install Workbench</h1>
    <p class="lede">One reusable project-site kit built against real release tags. Open each product directly on its local subdomain so all three can be compared side by side.</p>
    <section class="grid">${cards}</section>
  </main>
</body>
</html>`;
}

const { values } = parseArgs({
  options: {
    root: { type: 'string' },
    port: { type: 'string', default: '4313' },
    host: { type: 'string', default: '127.0.0.1' },
  },
});

if (!values.root) {
  console.error('Usage: node website/kit/preview.mjs --root <directory-with-built-sites> [--port 4313]');
  process.exit(1);
}

const root = path.resolve(values.root);
const port = Number(values.port);
const host = values.host;
const available = SITES.filter((site) => existsSync(path.join(root, site.id, 'index.html')));

if (!available.length) {
  console.error(`No built project sites found under ${root}`);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);
  const pathname = decodeURIComponent(url.pathname);

  if (pathname === '/__health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, port, sites: available.map((s) => s.id) }));
    return;
  }

  if (pathname === '/__launcher') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Set-Cookie': 'cw_preview_site=; Path=/; Max-Age=0',
    });
    res.end(launcherHtml(port, available));
    return;
  }

  const switchMatch = pathname.match(/^\/__switch\/([a-z0-9-]+)\/?$/);
  if (switchMatch && available.some((s) => s.id === switchMatch[1])) {
    res.writeHead(302, {
      Location: '/',
      'Set-Cookie': `cw_preview_site=${encodeURIComponent(switchMatch[1])}; Path=/; SameSite=Lax`,
    });
    res.end();
    return;
  }

  const siteId = resolveSite(req, available);
  if (!siteId) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(launcherHtml(port, available));
    return;
  }

  const siteRoot = path.join(root, siteId);
  const rel = pathname.replace(/^\/+/, '');
  let target = path.resolve(siteRoot, rel);
  if (!target.startsWith(siteRoot)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }
  if (existsSync(target) && statSync(target).isDirectory()) {
    target = path.join(target, 'index.html');
  } else if (!existsSync(target) && existsSync(path.join(target, 'index.html'))) {
    target = path.join(target, 'index.html');
  }
  if (!existsSync(target) || !statSync(target).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Not found in ${siteId}: ${pathname}`);
    return;
  }

  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  res.end(readFileSync(target));
});

server.listen(port, host, () => {
  console.log(`Preview server listening on http://${host}:${port}/`);
  for (const site of available) {
    console.log(`  - ${site.name} (${site.tag}): http://${site.id}.localhost:${port}/`);
  }
});
