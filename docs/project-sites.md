---
type: guide
summary: How to build and preview a project documentation site locally with the project-site kit.
created_date: 2026-12-10
updated_date: 2026-12-10
---

# Project-site kit

The [project-site kit](../website/kit/) builds a separate static documentation site from a
project's `site.toml`, README, changelog and declared docs. Use Node.js 22.23.4
or newer and run these commands from this repository:

```sh
npm ci --prefix website/kit
node website/kit/build.mjs website/kit/fixture .orbit/tmp/canon-preview
python3 -m http.server --bind 127.0.0.1 -d .orbit/tmp/canon-preview 8001
```

Open [the local preview](http://127.0.0.1:8001/). The fixture has sample release
notes and represents canon while its declaration and first release are pending.
Once a registered project has a declaration and a release, pass the project
checkout and tag:

```sh
node website/kit/build.mjs ../canon .orbit/tmp/canon-release-preview --ref v0.1.0
```

Choose an empty or new output directory for each build and serve it with the
same preview command. Real projects are read from the selected ref, which
defaults to `HEAD`. The build uses `website/kit/projects.toml` to look up the GitHub
repository by subdomain. The [declaration format](design/project-sites/2_design.md#2-the-declaration)
specifies the required fields. Run the kit's fixture checks with `npm test --prefix website/kit`.

The kit's styles, components and Markdown plugins are adapted from
[Orbit's website](https://github.com/constellation-works/orbit/tree/63f2c4aeda70cf11160ee392e68b7f08ac1a34e3/website)
under its [MIT licence](../website/kit/ORBIT-LICENSE.md).
