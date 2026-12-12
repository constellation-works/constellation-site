import { defineHastPlugin } from 'satteri';
import { slug } from 'github-slugger';
import { plain, releaseInfo } from '../lib/markdown.mjs';

const text = (value) => ({ type: 'text', value });
const element = (tagName, properties, children) => ({ type: 'element', tagName, properties, children });

function wrapBreakingChanges(nodes) {
  const result = [];
  let panel;
  for (const node of nodes) {
    if (node.tagName === 'h3') {
      panel = /^breaking(?:\s+changes)?$/i.test(plain(node).trim()) ? [] : undefined;
      if (panel) result.push(element('div', { className: ['cw-breaking'] }, panel));
    }
    (panel ?? result).push(node);
  }
  return result;
}

// The expanded-release counter belongs to the changelog compilation.
export function changelogReleases() {
  let releaseIndex = 0;
  return defineHastPlugin({
    name: 'cw-changelog-releases',
    element: {
      filter: ['h2'],
      visit(node, ctx) {
        if (!ctx.fileURL?.pathname.endsWith('/content/docs/changelog.md')) return;
        const title = ctx.textContent(node).trim();
        const info = releaseInfo(title);
        const parent = ctx.parent(node);
        const index = ctx.indexOf(node);
        if (!info || parent?.type !== 'root' || index === undefined) return;

        const body = [];
        for (const sibling of parent.children.slice(index + 1)) {
          if (sibling.tagName === 'h2') break;
          // Copy the arena nodes before detaching them.
          body.push(JSON.parse(JSON.stringify(sibling)));
          ctx.removeNode(sibling);
        }
        const { version, date } = info;
        const latest = releaseIndex === 0;
        const open = releaseIndex++ < 3;
        const heading = element('span', {
          className: ['cw-release-heading'],
        }, [
          text(`v${version}`),
          ...(date ? [text(' '), element('time', { dateTime: date }, [text(date)])] : []),
          ...(latest ? [text(' '), element('span', { className: ['cw-release-latest'] }, [text('Latest')])] : []),
        ]);
        return element('details', { id: node.properties?.id ?? slug(title), className: ['cw-release', ...(latest ? ['cw-release-is-latest'] : [])], open }, [
          element('summary', {}, [heading]),
          element('div', { className: ['cw-release-body'] }, wrapBreakingChanges(body)),
        ]);
      },
    },
  });
}
