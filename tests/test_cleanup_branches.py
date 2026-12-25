"""`make cleanup-branches`: what this repository relies on. Canon tests the rest of the script."""

import os
from pathlib import Path
import re
import subprocess
import tempfile
import unittest


SCRIPT = Path(__file__).resolve().parents[1] / "operations/cleanup-branches.sh"


class CleanupBranchesTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()
        self.repo, self.worktree, backups = (self.root / name for name in ("repo", "task", "tmp"))
        backups.mkdir()
        # The caller's Git variables and configuration must not reach the scratch repository.
        self.env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
        self.env.pop("CLEANUP_BRANCHES_IGNORED_MAX_BYTES", None)
        self.env.update(GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1",
                        HOME=str(self.root), TMPDIR=str(backups))

        self.git("init", "-q", "-b", "main", str(self.repo), cwd=self.root)
        (self.repo / ".gitignore").write_text(".env\n")
        self.git("add", ".gitignore")
        self.git("-c", "user.name=Test", "-c", "user.email=test@example.invalid",
                 "commit", "-q", "-m", "init")
        self.git("worktree", "add", "-q", "-b", "task", str(self.worktree))
        (self.worktree / ".env").write_text("TOKEN=local\n")

    def git(self, *args, cwd=None):
        return subprocess.check_output(["git", *args], cwd=cwd or self.repo, env=self.env, text=True)

    def cleanup(self, *args, **env):
        return subprocess.run(["bash", str(SCRIPT), *args], cwd=self.repo, env={**self.env, **env},
                              stdin=subprocess.DEVNULL, capture_output=True, text=True)

    def snapshot(self):
        """Every path under the scratch directory, with the bytes of each file."""
        return {path: path.read_bytes() if path.is_file() else None for path in self.root.rglob("*")}

    def test_listing_changes_nothing(self):
        before = self.snapshot()
        result = self.cleanup()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(f"{self.worktree}  branch=task  [IGNORED]", result.stdout)
        self.assertEqual(self.snapshot(), before)

    def test_ignored_file_is_saved_and_restored(self):
        result = self.cleanup("--confirm")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertFalse(self.worktree.exists())
        archive = re.search(r"^Saved ignored files: (.+\.ignored\.tar) ", result.stdout, re.M)
        self.assertIsNotNone(archive, result.stdout)
        restored = self.root / "restored"
        self.git("worktree", "add", "-q", "--detach", str(restored))
        subprocess.check_call(["tar", "-xf", archive[1]], cwd=restored)
        self.assertEqual((restored / ".env").read_text(), "TOKEN=local\n")

    def test_worktree_is_kept_when_its_files_cannot_be_saved(self):
        # A one-byte limit makes the save fail for any user, root included.
        result = self.cleanup("--confirm", CLEANUP_BRANCHES_IGNORED_MAX_BYTES="1")
        self.assertEqual(result.returncode, 1, result.stdout)
        self.assertIn(f"failed to save ignored files; keeping worktree: {self.worktree}", result.stderr)
        self.assertEqual((self.worktree / ".env").read_text(), "TOKEN=local\n")
        self.assertIn(f"worktree {self.worktree}\n", self.git("worktree", "list", "--porcelain"))


if __name__ == "__main__":
    unittest.main()
