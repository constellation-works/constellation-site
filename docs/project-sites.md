---
type: guide
summary: How to build and preview a project documentation site locally with the project-site kit.
reader: whoever builds or previews a project's documentation site
question: how do I build a project's documentation site and preview it on my machine?
created_date: 2026-12-10
updated_date: 2026-12-10
---

# Project-site kit

You build a project's documentation site with the [project-site kit](../website/kit/): install
it, build the bundled fixture or a project checkout into an empty directory, and serve that
directory to preview it.

## Who needs the kit

You need the kit to change it, or to see how a project's documentation site will look. It
builds a separate static documentation site from a project's `site.toml` (its declaration),
README, changelog and declared docs. The constellation-works.com site itself does not use it.

Publishing a project's site is a hand-started workflow; see
[Project sites](development.md#project-sites) in the development guide.

## Preview the fixture

Use Node.js 22.23.4 or newer, as `engines` in `website/kit/package.json` requires. Run these
commands from this repository:

```sh
npm ci --prefix website/kit
node website/kit/build.mjs website/kit/fixture .orbit/tmp/canon-preview
python3 -m http.server --bind 127.0.0.1 -d .orbit/tmp/canon-preview 8001
```

They install the kit, build the fixture into `.orbit/tmp/canon-preview` and serve it. Open
[the local preview](http://127.0.0.1:8001/).

The fixture has sample release notes and represents canon while its declaration and first
release are pending. It stands for version v0.1.0 and has no Git refs, so the build refuses
`--ref` for it.

## Preview a real project

Once a registered project has a declaration and a release, pass the project checkout and tag:

```sh
node website/kit/build.mjs ../canon .orbit/tmp/canon-release-preview --ref v0.1.0
```

Serve the output with the same preview command, changing only its directory.

### Rules for a real build

| Rule | What it means |
|---|---|
| Output directory | Choose an empty or new output directory for each build; the build refuses one that has files in it |
| Ref | Real projects are read from the selected ref, which defaults to `HEAD` |
| Registration | The build uses `website/kit/projects.toml` to look up the GitHub repository by subdomain, the first part of the `domain` in `site.toml` |
| Declaration | The [declaration format](design/project-sites/2_design.md#2-the-declaration) specifies the required fields |

## Preview a product story

The kit looks for an optional founder’s note in
[`website/stories/`](../website/stories/) named for the registered project,
such as `canon.md`. A build with this file adds a Story link to the existing
navigation and reserves `/story/`. Open that path on the same local server as
the project homepage. The kit includes the story in search and checks local
links against the pages it actually built.

Use guide frontmatter with a summary, a title, one opening paragraph and
second-level headings for the sections. Make hypothetical examples clear in the prose.
Link to the project’s Quick start and appropriate guide for instructions.
The selected project ref still supplies the installation steps, documentation
and release notes.

## Test the kit

Run the kit's fixture checks with `npm test --prefix website/kit` (`make kit-test` runs the same
command).

## Where the kit's parts come from

The kit's styles, components and Markdown plugins are adapted from
[Orbit's website](https://github.com/constellation-works/orbit/tree/63f2c4aeda70cf11160ee392e68b7f08ac1a34e3/website)
under its [MIT licence](../website/kit/ORBIT-LICENSE.md).
