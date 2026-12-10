import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';

function git(root, ...args) {
  return execFileSync('git', ['-C', root, ...args], { maxBuffer: 64 * 1024 * 1024 });
}

export function openCheckout(root, ref, fixture) {
  if (fixture) {
    const localPath = (file) => {
      try {
        const full = realpathSync(path.join(root, file));
        return full === root || full.startsWith(root + path.sep) ? full : undefined;
      } catch (error) {
        if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
      }
    };
    return {
      ref: 'v0.1.0',
      kind(file) {
        const full = localPath(file);
        if (!full) return;
        const stat = statSync(full);
        return stat.isDirectory() ? 'tree' : stat.isFile() ? 'blob' : undefined;
      },
      read(file) { return readFileSync(localPath(file)); },
    };
  }

  if (realpathSync(git(root, 'rev-parse', '--show-toplevel').toString().trim()) !== root) {
    throw new Error(`Project path must be the root of the checkout: ${root}`);
  }

  const commit = git(root, 'rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).toString().trim();
  const entries = new Map(git(root, 'ls-tree', '-rtz', commit).toString().split('\0').filter(Boolean).map((entry) => {
    const separator = entry.indexOf('\t');
    const [mode, kind, object] = entry.slice(0, separator).split(' ');
    return [entry.slice(separator + 1), { kind: mode === '120000' ? undefined : kind, object }];
  }));
  const symbolic = git(root, 'rev-parse', '--symbolic-full-name', '--verify', '--end-of-options', ref).toString().trim();
  return {
    // Link with a named tag when one was requested. Use an immutable commit for
    // HEAD, branch names and Git revision expressions.
    ref: symbolic.startsWith('refs/tags/') ? symbolic.slice('refs/tags/'.length) : commit,
    kind(file) { return file === '.' ? 'tree' : entries.get(file)?.kind; },
    read(file) { return git(root, 'cat-file', 'blob', entries.get(file).object); },
  };
}
