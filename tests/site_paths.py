"""Puts website/ and the repository root on sys.path; import it before any site module."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
for path in (ROOT / "website", ROOT):
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))
