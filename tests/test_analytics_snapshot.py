"""Regression coverage for analytics snapshot path redaction (ORB-23163)."""

import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

from analytics_snapshot_support import (
    API_SOURCES,
    HOSTS,
    PATH_SAMPLES,
    RELATIVE_LEFT,
    concluded_experiment,
    minimal_docs,
    snapshot,
)


class PathRedactionTest(unittest.TestCase):
    def test_closing_tag_path_exception_and_bare_path(self):
        patterns = snapshot.forbidden_patterns(HOSTS)
        text = "see </workspace>, </home> and </srv> alongside /workspace"
        self.assertEqual(snapshot.sanitize(text, patterns, [0]),
                         "see </workspace>, </home> and </srv> alongside [redacted]")
        snapshot.guard(minimal_docs("see </workspace>, </home> and </srv>"), HOSTS)

    def test_sanitize_redacts_paths_outside_old_root_list(self):
        patterns = snapshot.forbidden_patterns(HOSTS)
        for leaked in PATH_SAMPLES:
            with self.subTest(leaked=leaked):
                redactions = [0]
                cleaned = snapshot.sanitize(f"check {leaked} end", patterns, redactions)
                self.assertNotIn(leaked, cleaned)
                self.assertIn("[redacted]", cleaned)
                self.assertGreaterEqual(redactions[0], 1)

    def test_sanitize_preserves_api_sources_and_ordinary_slashes(self):
        patterns = snapshot.forbidden_patterns(HOSTS)
        for source in API_SOURCES:
            self.assertEqual(snapshot.sanitize(source, patterns, [0]), source)
        for prose in ["delivered on 3/4 runs (haiku/luna)", "and/or", "crew / model", "haiku / claude-opus-5-5",
                      "<b>ok</b> <span>done</span>", "</my_el>", "</my.el>", "<my_el>ok</my_el> <my.el>ok</my.el>"]:
            with self.subTest(prose=prose):
                self.assertEqual(snapshot.sanitize(prose, patterns, [0]), prose)

    def test_guard_accepts_closing_tags_with_underscore_or_dot_names(self):
        snapshot.guard(minimal_docs("see </my_el> and </my.el> in prose"), HOSTS)

    def test_sanitize_leaves_relative_paths_without_extension(self):
        patterns = snapshot.forbidden_patterns(HOSTS)
        for relative in RELATIVE_LEFT:
            with self.subTest(relative=relative):
                self.assertEqual(snapshot.sanitize(f"check {relative} end", patterns, [0]),
                                 f"check {relative} end")

    def test_projection_redacts_free_text_and_preserves_aggregates(self):
        for leaked in PATH_SAMPLES:
            with self.subTest(leaked=leaked):
                experiment = concluded_experiment(f"Investigate {leaked} now")
                blob = json.dumps(experiment)
                self.assertNotIn(leaked, blob)
                self.assertIn("[redacted]", blob)
                self.assertEqual(experiment["enrollment"], {"analysed": 20, "unreadable": 0})
                self.assertEqual(experiment["arms"][0]["n"], 10)
                self.assertEqual(experiment["arms"][0]["crew_mix"], [{"crew": "opus", "tasks": 8}])

    def test_guard_rejects_paths_and_accepts_api_sources(self):
        snapshot.guard(minimal_docs(), HOSTS)
        for leaked in PATH_SAMPLES:
            with self.subTest(leaked=leaked):
                with self.assertRaises(SystemExit):
                    snapshot.guard(minimal_docs(f"Investigate {leaked}"), HOSTS)

    def test_replay_rejects_tampered_bundle_and_preserves_clean_bundle(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            bundle = root / "bundle.json"
            bundle.write_text(snapshot.dump(minimal_docs()))
            out = root / "out"
            snapshot.replay(str(bundle), str(out))
            for source in API_SOURCES[:1]:
                self.assertIn(source, (out / "metrics.json").read_text())
            self.assertIn(API_SOURCES[2], (out / "reliability.json").read_text())
            bundle.write_text(snapshot.dump(minimal_docs("see crates/core/customer.rs")))
            bad_out = root / "bad-out"
            with self.assertRaises(SystemExit):
                snapshot.replay(str(bundle), str(bad_out))
            self.assertFalse((bad_out / "experiments.json").exists())


class HumanCrewReplacementTest(unittest.TestCase):
    def _fixture_inputs(self, human="alex"):
        window = {
            "key": "30d",
            "since": "2026-10-10T00:00:00Z",
            "until": "2026-11-09T00:00:00Z",
            "bucket_seconds": 86400,
            "lead_buckets": 0,
        }
        cards = {
            "implementers": {
                "role": "implementers", "window": "30d",
                "since": window["since"], "until": window["until"],
                "min_support": 10, "unit": "tasks", "fleet_average": 100, "terms": [],
                "rows": [
                    {"crew": human, "model": "manual", "units": 12, "rank": 1, "score": 100.0,
                     "below_support": False, "unjudged": False},
                    {"crew": "opus", "model": "claude-opus", "units": 15, "rank": 2, "score": 105.0,
                     "below_support": False, "unjudged": False},
                ],
            },
            "implementers_by_type": {
                "min_support": 10, "window": "30d", "since": window["since"], "until": window["until"],
                "cells": [
                    {"tier": "low", "type": "bug", "crew": human, "model": "manual", "n": 12, "crew_mean": 100},
                ],
            },
            "reviewers": {
                "role": "reviewers", "window": "30d", "since": window["since"], "until": window["until"],
                "min_support": 10, "unit": "reviews", "fleet_average": 100, "terms": [], "rows": [],
            },
            "pilots": {
                "role": "pilots", "window": "30d", "since": window["since"], "until": window["until"],
                "min_support": 10, "unit": "tasks", "fleet_average": 100, "terms": [], "rows": [],
            },
        }
        durations = {
            "outcome": "succeeded", "window": window, "truncated": False, "buckets": [],
            "current": {"all": {"n": 1, "avg": 10, "p50": 10, "p95": 10}}, "previous": None,
            "actors": [
                {"actor": f"{human} / manual", "n": 2, "avg": 10, "p50": 10, "p95": 10},
                {"actor": "opus / claude-opus", "n": 4, "avg": 10, "p50": 9, "p95": 12},
            ],
            "implement_one_by_complexity": [
                {"complexity": "low", "n": 2, "actors": [{"actor": f"{human} / manual", "n": 2, "avg": 10}]},
            ],
        }
        completions = {
            "window": window, "buckets": [], "lead_buckets": [], "previous": None,
            "current": {"done": {"total": 1, "low": 1, "medium": 0, "hard": 0, "other": 0}, "rejected": 0, "archived": 0},
            "undated": {"done": {"total": 0, "low": 0, "medium": 0, "hard": 0, "other": 0}, "rejected": 0, "archived": 0},
        }
        defects = {
            "window": window, "buckets": [], "lead_buckets": [], "previous": None,
            "current": {"total": 0, "lineage": {}, "origin": {}},
        }
        diff = {
            "window": window, "bucket_starts": [], "measures": ["net"], "min_deliveries": 1,
            "available_complexities": [{"complexity": "low", "deliveries": 2}],
            "crews": [{"key": human, "crews": [human, "opus"], "points": [], "lead_points": [],
                       "total": {"mean": {}, "median": {}, "n": 2, "sum": {}, "thin": False}}],
            "overall": {"key": "overall", "crews": [human, "operator", "opus"], "points": [], "lead_points": [],
                        "total": {"mean": {}, "median": {}, "n": 5, "sum": {}, "thin": False}},
        }
        friction = {
            "window": window, "bucket_starts": [], "families": [], "min_done": 1, "done": {},
            "available_complexities": [{"complexity": "low", "tasks": 10}],
            "available_crews": [
                {"crew": "opus", "tasks": 90},
                {"crew": human, "tasks": 87},
                {"crew": "operator", "tasks": 3},
            ],
        }
        experiments = [(
            {
                "id": "exp-human",
                "name": f"{human.title()} pool test",
                "status": "concluded",
                "mode": "live",
                "hypothesis": (
                    f"Control reads the live pool, unpinned, by {human.title()}'s choice. "
                    f"See /home/{human}/note.txt and ask Alexander."
                ),
                "primary_metric": "delivery_done",
                "concluded_arm": "control",
                "min_sample": 10, "max_days": 14, "segment": 1,
                "population": {"complexity": ["hard"]}, "guardrails": {},
                "updated_at": "2026-11-01T00:00:00Z",
            },
            {
                "as_of": "2026-11-08T00:00:00Z",
                "experiment": {"status": "concluded", "started_at": "2026-10-01T00:00:00Z"},
                "enrollment": {"analysed": 20, "unreadable": 0},
                "arms": [{
                    "name": "control", "control": True, "weight": 1, "n": 10,
                    "segments": [{"segment": 1, "n": 10}],
                    "crew_mix": [{"crew": human, "tasks": 5}, {"crew": "operator", "tasks": 2}, {"crew": "opus", "tasks": 3}],
                }],
                "metrics": [],
                "per_protocol": {"label": f"approved by {human.title()}", "metric": None},
                "verdict": {
                    "state": "inconclusive", "arm": None,
                    "label": f"paused by {human.title()}",
                    "horizon_reached": True,
                    "reasons": [f"stopped early by {human.title()}"],
                },
                "warnings": [],
            },
        )]
        rank = {
            "window": "30d", "since": window["since"], "until": window["until"],
            "settle_lag": "14d", "execution": "managed", "live": False, "provisional": False,
            "status": "ok", "qualified": True, "scales_source": "season",
            "measures": [{
                "key": "landed", "label": "Landed", "weight": 10.0, "sign": 1.0,
                "pillar": "delivery", "status": "measured", "units": "tasks",
                "definition": f"Reviewed by {human.title()} at /home/{human}/rank.rs", "reason": None,
            }],
            "eligibility_rule": f"Set by {human.title()} for managed tasks.",
            "rules": {"shrinkage_k": 30.0, "min_tasks": 30, "min_tiers": 2, "min_tier_tasks": 5},
            "rows": [
                {"model": "opus", "rank": 1, "rank_label": "1", "band_size": 1, "eligible": True, "units": 40,
                 "crews": [{"crew": human, "tasks": 4}, {"crew": "operator", "tasks": 1}, {"crew": "opus", "tasks": 35}]},
                {"model": "thin", "rank": None, "eligible": False, "units": 5,
                 "ineligible_reason": f"held by {human.title()}"},
            ],
        }
        reliability = {
            "scope": "fleet", "window": {"label": "30d", "since": window["since"], "until": window["until"], "bucket": "day"},
            "totals": {}, "workspaces": [],
        }
        return dict(
            cards=cards, until_supported=False, durations=durations, completions=completions,
            defects=defects, tokens={}, turns={}, diff=diff, friction=friction,
            outcome_mix={}, reliability=reliability, experiments=experiments,
            generated_at="2026-11-09T00:00:00Z", version="0.64.0", workspace="orbit", rank=rank,
        )

    def test_load_human_crews_reads_effective_kind_from_configs(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            global_cfg = root / "global.toml"
            ws_cfg = root / "workspace.toml"
            global_cfg.write_text(
                '[crews.alex]\nkind = "human"\ndescription = "secret note"\n\n'
                '[crews.taylor]\nkind = "human"\n\n'
                '[crews.opus]\nprovider = "claude"\nmodel = "claude-opus"\n'
            )
            ws_cfg.write_text(
                '[crews.alex]\ndescription = "keeps global kind"\n\n'
                '[crews.taylor]\nkind = "agent"\n\n'
                '[crews.casey]\nkind = "human"\n'
            )
            self.assertEqual(snapshot.load_human_crews(config_paths=[global_cfg, ws_cfg]), ("alex", "casey"))

    def test_project_all_replaces_human_crew_and_free_text_before_bundle_and_replay(self):
        docs = snapshot.project_all(**self._fixture_inputs("alex"), human_crews=("alex",))
        snapshot.guard(docs, HOSTS, human_crews=("alex",))

        # Crew fields become operator (and duplicate rows merge their task counts).
        self.assertEqual(docs["metrics"]["friction"]["available_crews"], [
            {"crew": "opus", "tasks": 90},
            {"crew": "operator", "tasks": 90},
        ])
        self.assertEqual(docs["metrics"]["diff"]["crews"][0]["key"], "operator")
        self.assertEqual(docs["metrics"]["diff"]["crews"][0]["crews"], ["operator", "opus"])
        self.assertEqual(docs["metrics"]["diff"]["overall"]["crews"], ["operator", "opus"])
        self.assertEqual(docs["metrics"]["durations"]["actors"][0]["actor"], "operator / manual")
        self.assertEqual(docs["metrics"]["durations"]["implement_one_by_complexity"][0]["actors"][0]["actor"],
                         "operator / manual")
        self.assertEqual(docs["scorecards"]["implementers"]["rows"][0]["crew"], "operator")
        self.assertEqual(docs["scorecards"]["implementers_by_tier"]["cells"][0]["crew"], "operator")
        self.assertEqual(docs["rank"]["rows"][0]["crews"], [
            {"crew": "operator", "tasks": 5},
            {"crew": "opus", "tasks": 35},
        ])

        # Free text replaces standalone human names after path redaction and keeps longer words intact.
        exp = docs["experiments"]["experiments"][0]
        self.assertEqual(exp["name"], "the operator pool test")
        self.assertEqual(
            exp["hypothesis"],
            "Control reads the live pool, unpinned, by the operator's choice. "
            "See [redacted] and ask Alexander.",
        )
        self.assertEqual(exp["per_protocol"]["label"], "approved by the operator")
        self.assertEqual(exp["verdict"]["label"], "paused by the operator")
        self.assertEqual(exp["verdict"]["reasons"], ["stopped early by the operator"])
        self.assertEqual(exp["arms"][0]["crew_mix"], [{"crew": "operator", "tasks": 7}, {"crew": "opus", "tasks": 3}])
        self.assertEqual(docs["rank"]["measures"][0]["definition"], "Reviewed by the operator at [redacted]")
        self.assertEqual(docs["rank"]["eligibility_rule"], "Set by the operator for managed tasks.")
        self.assertEqual(docs["rank"]["rows"][1]["ineligible_reason"], "held by the operator")
        self.assertGreaterEqual(docs["meta"]["free_text_redactions"], 7)

        # Replay from bundle matches every published file byte for byte and holds no owner name.
        with tempfile.TemporaryDirectory() as directory:
            out = Path(directory) / "out"
            replayed = Path(directory) / "replay"
            snapshot.write_snapshot(out, docs)
            snapshot.replay(out / "raw", replayed)
            for name in snapshot.PUBLIC_KEYS:
                left = (out / f"{name}.json").read_bytes()
                right = (replayed / f"{name}.json").read_bytes()
                self.assertEqual(left, right, f"replay diverged for {name}")
                self.assertNotIn('"alex"', left.decode().lower())
                self.assertNotIn("alex's", left.decode().lower())
            bundle_text = (out / "raw" / "bundle.json").read_text()
            self.assertNotIn('"alex"', bundle_text.lower())
            self.assertNotIn("alex's", bundle_text.lower())
            self.assertNotIn("/home/alex", bundle_text.lower())

    def test_guard_rejects_surviving_human_crew_name_without_echoing_it(self):
        docs = minimal_docs("by Alex's choice")
        with self.assertRaises(SystemExit) as raised:
            snapshot.guard(docs, HOSTS, human_crews=("alex",))
        self.assertNotIn("alex", str(raised.exception).lower())

        crew_docs = minimal_docs("clean hypothesis")
        crew_docs["metrics"]["friction"] = {"available_crews": [{"crew": "alex", "tasks": 1}]}
        with self.assertRaises(SystemExit) as raised:
            snapshot.guard(crew_docs, HOSTS, human_crews=("alex",))
        self.assertNotIn("alex", str(raised.exception).lower())

        # Without human_crews, previously published bundles continue to replay unchanged.
        snapshot.guard(docs, HOSTS)

    def test_human_crew_already_named_operator_does_not_double_the_article(self):
        patterns = snapshot.forbidden_patterns(HOSTS)
        redactions = [0]
        text = "by the operator's choice"
        self.assertEqual(snapshot.sanitize(text, patterns, redactions, ("operator",)), text)
        self.assertEqual(redactions[0], 0)

    def test_collect_loads_human_crews_when_not_passed(self):
        with mock.patch("_analytics_snapshot.snapshot.load_human_crews", return_value=("alex",)) as load_mock, \
             mock.patch("_analytics_snapshot.snapshot.scorecard_supports_until", return_value=False), \
             mock.patch("_analytics_snapshot.snapshot.workspace_id", return_value="ws_test"), \
             mock.patch("_analytics_snapshot.snapshot.orbit_json", side_effect=lambda args, _ws=None: (
                 {"experiments": []} if args[0] == "experiment" else {"rows": [], "cells": []}
             )), \
             mock.patch("_analytics_snapshot.snapshot.http_json", side_effect=lambda _d, path, _q=None: (
                 {"window": "30d", "execution": "managed", "live": False, "provisional": False, "rows": []}
                 if path == "/api/agents/rank" else {}
             )):
            docs = snapshot.collect("orbit", "http://127.0.0.1:7878", "2026-11-09T00:00:00Z", "0.64.0")
        load_mock.assert_called_once_with("orbit")
        self.assertEqual(docs["meta"]["workspace"], "orbit")


if __name__ == "__main__":
    unittest.main()
