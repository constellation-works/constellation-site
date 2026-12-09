---
title: Project sites — Overview
owner: claude
created_date: 2026-12-08
updated_date: 2026-12-08
status: Draft
stage: designing
next: The owner settles the six open points in section 4; then stage 1, the kit and canon's site built locally
feature: project-sites
doc_role: overview
type: design
summary: One kit in this repository renders each project's own docs as a site on a subdomain of constellation-works.com, starting with canon, scribe and formation.
tags: [project-sites]
---

# Project sites — Overview

## 1. What it is

A project site is the project's own documentation, rendered. A project keeps writing the
docs it already writes under the project-docs standard. One kit, in this repository, turns
a release of that project into a static site and publishes it at
`<project>.constellation-works.com`.

The project adds one small file that names which docs to publish. It holds no site code, no
Node toolchain and no hand-written pages.

## 2. Why

The owner asked for sites like `orbit-cli.com` for canon, scribe and formation, as
subdomains of the main site. There is no measured demand from readers. The design answers
that by keeping the cost low instead of arguing the need.

What was observed while designing:

- **The main site sends readers to GitHub for scribe and formation**, and to `orbit-cli.com`
  for Orbit. Canon is not linked at all.
- **Orbit's site is 43 hand-written pages** beside the repository's own docs, with its own
  package file, lockfile and five dependency overrides. Three more of those is three more
  sets of pages to keep true and three more lockfiles to patch.
- **Copies drift.** The family palette lives in Orbit's stylesheet and again, inline, in the
  main site's home page. One value already differs between them (the dark link colour).
- **The standard already shapes the docs.** A README has a fixed order (tagline,
  description, status, quick start). A doc carries a `type` and a one-sentence `summary`.
  A changelog has one section per release. A site can be built from that shape with nothing
  written twice.

## 3. Core concepts

| Term | Meaning |
|---|---|
| **Kit** | The one site project, in `kit/` here: the look, the page chrome, and the build that turns a project checkout into pages. |
| **Declaration** | `site.toml` at a project's root: its domain, its logo, its accent colour, and the ordered list of docs to publish. |
| **Published doc** | A doc the declaration names. Nothing else in the repository becomes a page. |
| **Build ref** | The release tag a site is built from. A site describes what a reader can install, not the integration branch. |
| **Guard** | The build step that refuses to publish a page carrying a private tracker id or a broken link. |

## 4. Points for the owner

**Settled.** The owner decided the look on 2026-12-08: every site shares one layout, and
each project has its own accent colour, logo and favicon.

Six points are open. Each has one recommendation. The reasons are in
[4_decisions.md](4_decisions.md).

1. **Where the kit lives.** Recommended: this repository, under `kit/`. It already owns
   constellation-works.com and already holds the Cloudflare credentials. The alternatives
   are a new repository, or the shared-crates repository.
2. **Each project's accent.** Recommended: amber for canon, teal for scribe, violet for
   formation. The logos alone do not give three colours: canon's and formation's use the
   same amber, and scribe's gold sits five degrees of hue from it.
3. **Cloudflare and DNS, which only the owner can do.** Recommended: one Pages project per
   site, named `<project>-site`, each with its subdomain attached as a custom domain. The
   existing deploy token must be allowed to deploy to the new projects.
4. **How a site is published.** Recommended: by one command at release time, run by whoever
   cuts the release. Publishing automatically on every release needs a credential that lets
   one repository start a workflow in another, and is left out until the manual step is
   felt as a cost.
5. **What a site must not publish.** Recommended: only the docs a declaration names, plus
   the README-derived home page and the changelog. Design docs, runbooks, standards and
   architecture pages are never published. The build fails on a private tracker id. Scribe's
   changelog has them on 26 lines today and is cleaned at its source.
6. **Orbit's own site.** Recommended: leave it as it is for now. Revisit moving its look onto
   the kit once three sites run on it.

## 5. At a glance

```text
project repo, at a release tag             this repository
┌──────────────────────────┐               ┌───────────────────────────────┐
│ README.md                │               │ kit/                          │
│ CHANGELOG.md             │   checkout    │   look, chrome, page build    │
│ docs/usage.md  ...       │ ────────────▶ │   guard                       │
│ site.toml (declaration)  │               │ publish workflow              │
└──────────────────────────┘               └───────────────┬───────────────┘
                                                           │ static output
                                                           ▼
                                           <project>.constellation-works.com
```

Order: canon, then scribe, then formation. A site is published only for a project that has
a release.
