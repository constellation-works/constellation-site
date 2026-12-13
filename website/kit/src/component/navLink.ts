import project from '../project.json';

export const navLinks = [
  ...(project.hasStory ? [{ href: '/story/', label: 'Story', activePaths: ['/story/'] }] : []),
  ...project.groups.map(({ label, pages }) => ({
    label, href: pages[0].link, activePaths: pages.map(({ link }) => link),
  })),
  { href: '/changelog/', label: 'Changelog', activePaths: ['/changelog/'] },
];
