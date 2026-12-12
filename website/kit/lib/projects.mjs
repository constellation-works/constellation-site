import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse as toml } from 'smol-toml';

const registry = fileURLToPath(new URL('../projects.toml', import.meta.url));
const repositoryUrl = /^https:\/\/github\.com\/([A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+)$/;
// Cloudflare Worker names: lower-case letters, digits and inner hyphens, at most 63 characters.
const workerName = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

// Registered projects, name to { repository: "owner/repo", worker }, read from
// website/kit/projects.toml. An entry without a valid repository or Worker fails the whole read.
export function projects(text = readFileSync(registry, 'utf8')) {
  return new Map(Object.entries(toml(text)).map(([name, { repository, worker }]) => {
    const match = repositoryUrl.exec(repository ?? '');
    if (!match) throw new Error(`Project "${name}" needs a repository URL on github.com`);
    if (!workerName.test(worker ?? '')) throw new Error(`Project "${name}" needs the name of its Cloudflare Worker`);
    return [name, { repository: match[1], worker }];
  }));
}

function main() {
  const [command, name] = process.argv.slice(2);
  const registered = projects();
  if (command === 'list') {
    for (const project of registered.keys()) console.log(project);
  } else if ((command === 'repository' || command === 'worker') && name) {
    if (!registered.has(name)) throw new Error(`Project "${name}" is not listed in website/kit/projects.toml`);
    console.log(registered.get(name)[command]);
  } else {
    throw new Error('Usage: node website/kit/lib/projects.mjs list | repository <project> | worker <project>');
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
