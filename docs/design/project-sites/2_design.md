---
title: Project sites — Design
owner: claude
created_date: 2026-12-08
updated_date: 2026-12-08
status: Accepted
feature: project-sites
doc_role: design
type: design
summary: How the kit builds a project's site from its README, changelog and named docs, how it looks, how it is published, and what is left out.
tags: [project-sites]
---

# Project sites — Design

## 1. The kit

The kit is one Astro and Starlight project in `website/kit/`, the stack Orbit's site already uses.
It holds three things:

| Part | Holds |
|---|---|
| **Look** | Tokens (colour, type, spacing), prose and table styles, the shared components, and the page chrome: header, footer, theme toggle. |
| **Build** | A script that takes a project checkout and an output directory. It copies the published docs into the kit's content directory, generates the home page and the changelog page, then runs the static build. |
| **Guard** | Checks that run on the built pages and fail the build (section 5). |

`kit/projects.toml` lists the projects the kit builds: a name and its repository. It is
the only place a project is registered here.

### What comes from Orbit's site

Orbit's site has about 2,600 lines of site code beside its 43 content pages. None of it is
usable unchanged: every token and class carries an `orbit-` prefix (512 occurrences in the
stylesheets), and the name, logo and navigation are written into the config.

After a rename to a neutral `cw-` prefix and moving identity into the declaration, about
three fifths carries over. This is a reading by section, not a line-by-line audit.

| Orbit file | Lines | Carries over |
|---|---|---|
| `tokens.css` | 112 | All. |
| `prose.css` | 528 | Most. The rules for Orbit's configuration and CLI tables stay behind. |
| `components.css` | 484 | About half: the index list, the command with a copy button, the release panel. The layer stack and step chain are Orbit's. |
| `home.css` | 565 | About a quarter: the hero and the command block. The dashboard tour and the example conversation are Orbit's. |
| Components | 372 | Nearly all: header, footer, site title, theme provider and toggle, page title, the small-screen menu. |
| Plugins | 224 | All three: changelog rendering, inline code wrapping, search exclusion. |
| `astro.config.mjs` | 351 | Little. It is mostly Orbit's sidebar. |

The kit takes these by copy. Orbit's site keeps its own code (see
[the decision](4_decisions.md#orbits-site-stays-on-its-own-code-for-now)).

## 2. The declaration

A project declares its site in `site.toml` at its root:

```toml
domain = "canon.constellation-works.com"
logo = "docs/assets/logo.svg"
accent = { dark = "#FCA311", light = "#8F5600" }

[[page]]
source = "docs/usage.md"

[[page]]
source = "docs/format.md"
```

That is the whole schema; the favicon is the logo unless the project names one. Everything
else is read from the docs:

| Site needs | Read from |
|---|---|
| Name, tagline | The README header. |
| Description, status line, quick start | The README's sections of those names. |
| A page's title | The doc's first heading. |
| A page's description | Its frontmatter `summary`. |
| A page's sidebar group | Its frontmatter `type`: `guide` goes under Guides, `reference` under Reference. |
| Releases | `CHANGELOG.md`. |
| Latest version badge | The newest changelog section. |

The page list is explicit because `type` cannot tell a user's guide from a contributor's:
formation and canon both mark `docs/development.md` as a guide. An explicit list is also
what keeps everything else unpublished.

The declaration lives in the project, so it is versioned with the docs it names. A page
list read at a tag always matches the files at that tag.

A doc that lacks `summary` or `type`, or a README that lacks one of the sections above,
fails the build with the file and the missing field. The fix is in the doc.

## 3. Pages

Every site has the same shape:

| Page | Source |
|---|---|
| Home | Generated from the README: tagline, description, status, the quick start, then an index list of the published docs. |
| One page per published doc | The doc, as written. Its `##` headings form the "On this page" rail. |
| Changelog | `CHANGELOG.md`, one disclosure per release, breaking changes in their own panel. |

The header carries the logo, the latest version, the section links, search, the GitHub
link and the theme toggle. The footer is one line: the licence, the GitHub link, and a
link to constellation-works.com. Search is the static index Starlight builds.

**Links.** A relative link between two published docs becomes a site link. A link to
anything else in the repository (a source file, an unpublished doc) becomes a GitHub link
at the build ref. Scribe's guide has 28 links to other Markdown files and 14 to source
paths, so this is needed from the first site.

Not built, each until a project needs it:

- A security advisories section: until a project publishes its first advisory.
- Hand-written pages: until a README-derived home page is seen to fall short.
- Splitting a long doc into several pages. Canon's usage guide is 1,646 lines in 21
  sections and will be one long page. Splitting it is docs work in canon, and helps its
  GitHub readers equally.
- Versioned docs, analytics, a blog, localization.

## 4. The look

The owner decided on 2026-12-08 that every site shares one layout and each project has its
own accent colour, logo and favicon.

**Shared, declared here once.** Dark by default with a light theme, one type family for
text and one for code, the neutral colours, the spacing scale, an 8px radius, no shadows,
no cards. These are the rules in Orbit's site design, which the main site's home page
already follows by hand.

**Per project.** The name, the logo, the favicon and the accent. The accent marks what a
reader can follow or what is current: links, the active page, focus, the primary button.
It is two values, one per theme, each at least 4.5:1 against that theme's background and
surface.

The accents:

| Site | Accent | Dark | Light | From |
|---|---|---|---|---|
| Orbit (today) | Blue | `#6E9FFF` | `#2F67D8` | Its site. |
| canon | Amber | `#FCA311` (8.9:1) | `#8F5600` (5.5:1) | Its logo's amber, darkened for the light theme. |
| scribe | Teal | `#4FD1C5` (9.6:1) | `#0B6E66` (5.6:1) | Its logo's deep blue, moved toward green to stay clear of Orbit's blue; its logo is redrawn to match. |
| formation | Violet | `#B197FC` (7.4:1) | `#6741D9` (5.8:1) | Chosen; its logo is redrawn to match. |

The logos do not give three accents by themselves. Canon's and formation's logos use the
same amber on the same navy. Scribe's gold is five degrees of hue from that amber, and its
other colour is a blue fifteen degrees from Orbit's. So scribe's accent leans on its blue
and formation's is picked from outside its logo.

Scribe's and formation's logos are redrawn in their accents, by their own projects. The
mark takes the dark-theme value (`#4FD1C5` for scribe, `#B197FC` for formation), as
canon's logo carries its amber `#FCA311`. The light-theme value (`#0B6E66`, `#6741D9`) is
for links and text on a light background, not for the logo.

Orbit's site reserves amber for the breaking-changes panel of a changelog. With amber as
canon's accent, the kit marks that panel in red on every site, so a colour still means one
thing within a site.

The UI standard applies to the kit. A new view starts from a mock the owner approves, so
stage 1 opens with a mock of the home page and of a doc page, in each accent.

## 5. The guard

The build fails, naming the page and the line, when a built page:

- carries an id from the private task tracker (the kit lists the id prefixes);
- has a link that resolves to neither a published page nor a file at the build ref.

Everything a site shows is already public in its repository, so a site adds reach, not
exposure. The guard is still worth its place: a changelog with tracker ids on 26 lines reads
as noise to an outside reader, and scribe's has that.

Not built: a list of specific private strings to refuse, such as machine names. None was
found in the docs these three sites would publish, and a list kept in a public repository
would itself publish them.

## 6. Publishing

**Hosting.** Each site is its own Cloudflare Pages project, with its subdomain attached as
a custom domain. This is how both existing sites are served.

**Workflow.** One workflow in this repository, started by hand with a project name and a
ref. It checks out the kit and the project at that ref, builds, runs the guard, and
deploys to that project's Pages project with the credentials this repository already
holds. A project's release procedure gains one line: start the workflow with the new tag.

The project repositories get no workflow, no secret and no Node toolchain.

**Build ref.** A site is built from a release tag. On the day of this design, one project's
README on its integration branch names a version newer than its latest release, so a site
built from the branch would document commands a reader cannot install. Canon has no
release yet, so its site waits for its first.

**Pull requests here.** A change under `website/kit/` builds every registered project at its latest
release, the way a change to a note builds the notes today.

**Preview.** From a checkout of this repository, run the build against a local project
checkout and serve the output.

## 7. Stages

1. **The kit and canon, built locally.** The mock, the look, the build, the guard, and
   canon's declaration. Nothing is published.
2. **Canon published.** The publish workflow. Needs the owner's Pages project and
   subdomain, and canon's first release.
3. **Scribe.** First, in scribe: `type` and `summary` on its guide, the contributor
   sections moved out of the guide, the tracker ids out of its changelog, and its logo
   redrawn in teal.
4. **Formation.** First, in formation: its logo redrawn in violet.
5. **The main site links the three sites** where it links GitHub today.

## 8. Limits and what was not checked

- **DNS and the live hosting were not looked up.** That both existing sites are on
  Cloudflare Pages comes from their repositories' config and docs.
- **Whether the existing deploy token can deploy to new Pages projects** is not known.
- **The build was not tried.** Copying docs into the kit's content directory before the
  static build is the plan because it does not depend on how Starlight loads content from
  outside its root.
- **The carry-over estimate** is by section, not by line.
- **The drifted check script** cited in the decisions was reported during the shift, not
  examined here.
- **A README-derived home page is plain.** It will not sell a project. That is the
  intended trade: the sites are documentation.
- **No reader asked for these sites.** If nobody visits, the cost that remains is one
  declaration per project and the kit.
