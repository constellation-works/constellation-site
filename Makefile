# Constellation site: build, test and snapshot targets. Run `make help`.
MARKDOWN := uv run --with markdown==3.8.2 python3

.DEFAULT_GOAL := help
.PHONY: help build drafts test snapshot kit-test cleanup-branches

# `make cleanup-branches CONFIRM=1` passes `--confirm` to remove selected
# worktrees and branches; default is a dry run.
CONFIRM ?=

help: ## List the targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-16s %s\n", $$1, $$2}'

build: ## Build the site into website/public/
	$(MARKDOWN) website/build.py

drafts: ## Build the site including drafts, for local review
	$(MARKDOWN) website/build.py --drafts

test: ## Run the full unittest suite
	$(MARKDOWN) -m unittest discover -s tests

snapshot: ## Write the analytics snapshot: make snapshot DATE=YYYY-MM-DD
	@test -n "$(DATE)" || { echo "usage: make snapshot DATE=YYYY-MM-DD" >&2; exit 2; }
	python3 operations/analytics_snapshot.py --out data/analytics/$(DATE)

kit-test: ## Test the project-site kit
	npm test --prefix website/kit

# Destructive with CONFIRM=1: discards in-progress task branches and worktrees. Uncommitted and ignored files are
# saved first, and unmerged commits are pinned (docs/development.md#branch-cleanup).
cleanup-branches: ## List every worktree and local branch except the primary and invoking checkouts, main, agent-main and their checked-out branches; CONFIRM=1 force-removes them, saving uncommitted changes and ignored files (not tagged build output) and pinning unmerged commits first; keeps a worktree that cannot be saved or whose submodules hold unsaved work; do not run on a host where an Orbit drain is in progress (DESTRUCTIVE)
ifeq ($(CONFIRM),1)
	./operations/cleanup-branches.sh --confirm
else
	./operations/cleanup-branches.sh
endif
