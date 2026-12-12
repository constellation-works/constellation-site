---
title: Project sites — Decisions
owner: claude
created_date: 2026-12-08
updated_date: 2026-12-12
status: Accepted
feature: project-sites
doc_role: decisions
type: design
summary: The choices behind the project sites, each with the principle that decided it and its cost, as the owner approved them.
tags: [project-sites]
---

# Project sites — Decisions

The owner approved this design on 2026-12-08. Every entry below stands as decided.

## A site renders the project's docs and adds none

**Recorded:** 2026-12-08, approved by the owner.
**Principles:** CP-3 over CP-2: one text per fact matters more here than room to shape each site by hand.
**Context:** Orbit's site is 43 hand-written pages kept beside the repository's docs. The project-docs standard already fixes the shape of a README, a doc's frontmatter and a changelog.
**Decision:** A site has no page written for it. The home page comes from the README, the pages from the docs a declaration names, the changelog from `CHANGELOG.md`. What a site needs and a doc lacks is fixed in the doc.
**Consequences:** A doc change is a site change at the next release, with no second edit.
**Cost:** The home page is plain. A long single-file guide is one long page until its project splits it.

## The kit holds the site code and a project holds a declaration

**Recorded:** 2026-12-08, approved by the owner.
**Principles:** CP-3, CP-4: one copy of the site code, and no Node toolchain in three Rust repositories.
**Context:** The starting proposal was a thin site in each repository on a shared kit, as Orbit has `website/`. Orbit's site carries a package file, a lockfile and five dependency overrides. On the day of this design, a check script copied into four repositories was reported to have drifted.
**Decision:** The site project exists once, in the kit. A project carries `site.toml` and nothing else.
**Consequences:** A dependency fix or a look change is made once. A project cannot vary its site beyond its declaration.
**Cost:** Previewing a project's site needs a checkout of this repository beside it.

## The kit lives in this repository

**Recorded:** 2026-12-08, approved by the owner.
**Principles:** CP-6 over CP-7: the web presence of constellation-works.com is one subject, though this repository then holds a Python build and a Node one.
**Context:** The kit could live here, in a new repository, or in the shared-crates repository. This repository already owns the domain, the deploy workflow and the Cloudflare credentials. The shared-crates repository is a Rust workspace. A new repository costs a workspace, an agent guide, standards and CI of its own.
**Decision:** `website/kit/` in this repository, with the publish workflow beside the existing one.
**Consequences:** No new repository and no new secret. Kit changes do not deploy the main site: its workflow is filtered by path.
**Cost:** Two toolchains in one repository. If Orbit's site later takes the look as a package dependency, the kit's look has to be published as a package from here.

## A site is built from a release tag

**Recorded:** 2026-12-08, approved by the owner.
**Principles:** CP-1, CP-5: a site must not describe what a reader cannot install.
**Context:** These projects are pre-1.0 and their integration branches run ahead of their releases. One README named an unreleased version on the day of this design.
**Decision:** The publish workflow takes a ref, and a release publishes its tag.
**Consequences:** A project with no release has no site. A docs fix reaches the site at the next release, or by publishing a later ref on purpose.
**Cost:** A typo fix waits for a release unless someone publishes a ref by hand.

## Publishing is one command at release

**Recorded:** 2026-12-08, approved by the owner.
**Principles:** CP-4 over CP-3: a manual step is cheaper than a cross-repository credential, though it is one more thing a release must remember.
**Context:** The main site deploys on push. Orbit's site is published by hand. Releases of these projects are already cut by hand. Starting a workflow here from another repository's release needs a token that crosses repositories.
**Decision:** The workflow here is started by hand with a project and a tag. Each project's release procedure names that command.
**Consequences:** No workflow or secret in the project repositories.
**Cost:** A release can ship with its site left stale. Automatic publishing is added when that is seen to happen.

## One layout, an accent per project

**Recorded:** 2026-12-08, decided by the owner.
**Principles:** CP-3: one layout for every site; the accent is the one thing that varies.
**Context:** Orbit's site and the main site already share a palette and type family, kept in two places with one value drifted. The draft of this design proposed the same accent on every site. The owner chose a shared layout with an accent for each project.
**Decision:** Every project site uses the kit's layout, type and neutral colours, dark by default (light since 2026-12-12: see *Light by default*). A project sets its name, logo, favicon and accent in its declaration.
**Consequences:** A reader moving between the sites sees one family and can tell the sites apart at a glance. A new site needs an accent chosen, and nothing else designed.
**Cost:** Each accent is two values to pick and check for contrast. Amber is no longer free for the breaking-changes panel, which becomes red on every site. Formation's accent cannot come from its logo, which shares canon's colours.

## Scribe's and formation's logos are redrawn in their accents

**Recorded:** 2026-12-08, decided by the owner.
**Principles:** CP-3: a project's logo and its accent agree, as canon's already do.
**Context:** Canon's and formation's logos use the same amber and navy. Scribe's logo is gold and deep blue. Teal and violet appear in neither logo.
**Decision:** Scribe's logo is redrawn with a teal mark, `#4FD1C5`. Formation's is redrawn with a violet mark, `#B197FC`. Each project redraws its own. The light-theme accents, `#0B6E66` and `#6741D9`, are not logo colours.
**Consequences:** Each of the three sites has a logo in its own accent, and no two marks share a colour.
**Cost:** Two logos to redraw, and every place one is embedded to refresh: each README, each package page, and the brand assets the main site keeps.

## Orbit's site stays on its own code for now

**Recorded:** 2026-12-08, approved by the owner.
**Principles:** CP-2 over CP-3: the kit should prove itself on three sites before the flagship site depends on it, though the look then exists in two places meanwhile.
**Context:** Orbit's site is hand-written, has components of its own and is published by hand. The kit's look is copied from it.
**Decision:** The kit takes Orbit's look by copy. Orbit's site is not changed. Moving Orbit's look onto the kit is reconsidered once three sites run on it.
**Consequences:** No risk to `orbit-cli.com` from this work.
**Cost:** Two copies of the look until then, and the main site's inline palette is a third.

## Light by default

**Recorded:** 2026-12-12, decided by the owner.
**Principles:** CP-3: the project sites open in the same theme as the main site, which is already light by default.
**Context:** The kit opened every site dark until a visitor chose light. The main site opens light.
**Decision:** Every project site opens light on a first visit, whatever the visitor's system prefers. A visitor's saved choice of dark is kept, and the toggle stays. A page with no script, or a browser that blocks site data, renders light.
**Consequences:** All constellation-works sites open in one theme. Dark stays one click away and is remembered.
**Cost:** A visitor whose system prefers dark sees light until they switch.
