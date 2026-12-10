---
type: guide
summary: Create a canon, adopt it in another repository, and check for changes to the rules.
---

# Using canon

Use canon to keep a project's engineering rules beside its code. Each rule has a reason, a source, and a check.

## Start a canon

Run these commands where you want to keep the shared rules.

```sh
canon init my-rules team-canon
canon lint team-canon
```

The first command writes the files for a new canon. The second checks them and reports any problems. See the [rule format](format.md#record-fields) for what goes in each file.

## Adopt a canon

In the repository that will use the rules, adopt a canon from a local checkout. Use `--help` to see options for pinning the version.

| Command | Result |
| --- | --- |
| `canon adopt` | Records where the rules come from. |
| `canon check` | Reports whether the pinned rules are current. |

Read the [repository notes](../README.md) for setup and the [licence](../LICENSE) for redistribution terms.
