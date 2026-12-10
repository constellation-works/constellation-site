---
title: Project sites — Overview
owner: claude
created_date: 2026-12-08
updated_date: 2026-12-08
status: Accepted
stage: building
next: Review the stage 1 mock screenshots. Publish in stage 2 after mock approval and canon's first release.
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
| **Kit** | The one site project, in `website/kit/` here: the look, the page chrome, and the build that turns a project checkout into pages. |
| **Declaration** | `site.toml` at a project's root: its domain, its logo, its accent colour, and the ordered list of docs to publish. |
| **Published doc** | A doc the declaration names. Nothing else in the repository becomes a page. |
| **Build ref** | The release tag a site is built from. A site describes what a reader can install, not the integration branch. |
| **Guard** | The build step that refuses to publish a page carrying a private tracker id or a broken link. |

## 4. Points the owner settled

The owner approved this design on 2026-12-08, with these points as recommended. The
reasons are in [4_decisions.md](4_decisions.md).

1. **Where the kit lives.** This repository, under `website/kit/`.
2. **The look.** Every site shares one layout. Each project has its own accent colour, logo
   and favicon: amber for canon, teal for scribe, violet for formation. Scribe's and
   formation's logos are redrawn in their accents.
3. **Cloudflare and DNS.** One Pages project per site, named `<project>-site`, each with
   its subdomain attached as a custom domain. Creating them, and allowing the existing
   deploy token to deploy to them, is the owner's to do.
4. **How a site is published.** By one command at release time, run by whoever cuts the
   release. Publishing automatically on every release is left out until the manual step is
   felt as a cost.
5. **What a site must not publish.** Only the docs a declaration names, plus the
   README-derived home page and the changelog. Design docs, runbooks, standards and
   architecture pages are never published. The build fails on a private tracker id.
   Scribe's changelog has them on 26 lines today and is cleaned at its source.
6. **Orbit's own site.** Left as it is. Moving its look onto the kit is revisited once
   three sites run on the kit.

## 5. At a glance

```text
project repo, at a release tag             this repository
┌──────────────────────────┐               ┌───────────────────────────────┐
│ README.md                │               │ website/kit/                  │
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
