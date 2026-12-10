import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse as toml } from 'smol-toml';

const registry = fileURLToPath(new URL('../projects.toml', import.meta.url));
const repositoryUrl = /^https:\/\/github\.com\/([A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+)$/;

// Registered projects, name to "owner/repo", read from website/kit/projects.toml.
export function projects() {
  const entries = Object.entries(toml(readFileSync(registry, 'utf8')));
  return new Map(entries.map(([name, { repository }]) => {
    const match = repositoryUrl.exec(repository ?? '');
    if (!match) throw new Error(`Project "${name}" needs a repository URL on github.com`);
    return [name, match[1]];
  }));
}

function main() {
  const [command, name] = process.argv.slice(2);
  const registered = projects();
  if (command === 'list') {
    for (const project of registered.keys()) console.log(project);
  } else if (command === 'repository' && name) {
    if (!registered.has(name)) throw new Error(`Project "${name}" is not listed in website/kit/projects.toml`);
    console.log(registered.get(name));
  } else {
    throw new Error('Usage: node website/kit/lib/projects.mjs list | repository <project>');
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
