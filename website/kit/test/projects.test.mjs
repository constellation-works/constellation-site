import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { projects } from '../lib/projects.mjs';

const cli = fileURLToPath(new URL('../lib/projects.mjs', import.meta.url));

function run(...args) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
}

test('each registered project deploys to its existing Worker', () => {
  const expected = { canon: 'canon-site', scribe: 'scribe', formation: 'formation-site' };
  assert.deepEqual(Object.fromEntries([...projects()].map(([name, { worker }]) => [name, worker])), expected);
  for (const [name, worker] of Object.entries(expected)) {
    const result = run('worker', name);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, `${worker}\n`);
  }
});

test('repository lookup still prints owner/repo', () => {
  const result = run('repository', 'scribe');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, 'constellation-works/scribe\n');
});

test('an unregistered project has no Worker', () => {
  const result = run('worker', 'nebula');
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /"nebula" is not listed/);
});

test('an entry without a valid Worker name is refused', () => {
  const repository = 'repository = "https://github.com/constellation-works/canon"';
  assert.throws(() => projects(`[canon]\n${repository}\n`), /"canon" needs the name of its Cloudflare Worker/);
  assert.throws(() => projects(`[canon]\n${repository}\nworker = "Canon_Site"\n`), /Cloudflare Worker/);
  assert.throws(() => projects(`[canon]\n${repository}\nworker = "canon-site --env=x"\n`), /Cloudflare Worker/);
});
