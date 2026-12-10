<div align="center">
  <h1>canon</h1>
  <p>Versioned engineering rules for the repositories agents work in.</p>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT licence"></a>
</div>

Canon keeps engineering rules in Git. Adopt a pinned copy in each repository and see which rules have checks.

**Status:** Pre-1.0. Commands and the on-disk format can change.

## Quick start

You need Git and a Rust toolchain with Cargo.

```sh
cargo install --git https://github.com/constellation-works/canon --tag v0.1.0 --locked
```

Start a canon and check it:

```sh
canon init my-rules team-canon
canon lint team-canon
```

See [Using canon][usage] to adopt the rules in another repository.

## Learn more

- [Rule format](docs/format.md) describes the files that make up a canon.
- [Changelog](CHANGELOG.md) lists changes by release.

## Licence

This project uses the [MIT License](LICENSE).

[usage]: docs/usage.md
