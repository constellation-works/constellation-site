<div align="center">
  <a href="https://constellation-works.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="website/public/brand/svg/cw-lockup-dark.svg">
      <img src="website/public/brand/svg/cw-lockup-light.svg" alt="Constellation Works" width="380">
    </picture>
  </a>
  <p>The website of Constellation Works: notes, crew rankings and public Orbit analytics.</p>
  <a href="https://github.com/constellation-works/constellation-site/actions/workflows/website.yml"><img src="https://github.com/constellation-works/constellation-site/actions/workflows/website.yml/badge.svg?branch=main" alt="Website deploy"></a>
  <a href="https://constellation-works.com"><img src="https://img.shields.io/website?url=https%3A%2F%2Fconstellation-works.com&label=constellation-works.com" alt="Site status"></a>
</div>

This repository builds [constellation-works.com](https://constellation-works.com), a static site of research notes and public analytics from running Orbit, the agent runtime. A Python build turns committed Markdown notes and daily analytics snapshots into plain HTML pages that Cloudflare Pages serves.

## Highlights

- **Notes:** research and operating write-ups, published only when their front matter says so.
- **Ranking:** crew and model boards for the last 30 days, frozen weekly into Crew Ranking notes.
- **Analytics:** metrics, reliability and experiment pages, each with a monthly archive.
- **No runtime calls:** every page is generated at build time from committed data.

## Quick start

Prerequisites: Python 3 and [uv](https://docs.astral.sh/uv/); Node.js 22 only for the project-site kit.

```sh
git clone https://github.com/constellation-works/constellation-site.git
cd constellation-site
make drafts
python3 -m http.server -d website/public 8000
```

Open <http://localhost:8000/>. `make test` runs the suite and `make help` lists every target.

## Learn more

- [Development](docs/development.md): the repository layout, the build, local preview and deploy.
- [Notes](docs/notes.md): how a note is approved and published, and how Crew Ranking notes are generated.
- [Ranking page](docs/ranking.md): what each `/ranking/` tab shows and where its data comes from.
- [Analytics pages](docs/analytics.md): the metrics, reliability and experiments pages and their archives.
- [Project-site kit](docs/project-sites.md): building a project's documentation site locally.
- [Feature designs](docs/design/): the designs behind larger features.

## Contributing

This is the owner's site; changes arrive through Orbit tasks and reviewed pull requests against `main`. [AGENTS.md](AGENTS.md) holds the gates every change passes.

## Licence

No licence is granted yet. The project-site kit's adapted parts carry [Orbit's MIT licence](website/kit/ORBIT-LICENSE.md).
