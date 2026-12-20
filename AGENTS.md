# Agent instructions

This repository builds the static site for constellation-works.com. `CLAUDE.md` imports these instructions.

## Rules

- Follow [docs/development.md](docs/development.md#layout) for repository layout and generated brand assets.
- Follow [docs/notes.md](docs/notes.md) for note approval and publication.
- Never commit secrets: not in code, docs, records, commit messages or filenames.

## Branching

- Use `main` as the integration branch; pushes to it publish through the [website workflow](.github/workflows/website.yml).

## Gates

- Before handoff, build the site with `make build`.

## Code

- Follow [docs/development.md#local-preview](docs/development.md#local-preview) to preview the site and [docs/development.md#deploy](docs/development.md#deploy) for production deployment details.

## Tests

- Before handoff, run the full suite with `make test`.
