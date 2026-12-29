"""Behavior tests for the deployable LifeOS Hermes plugin.

The plugin keeps its runtime state profile-local. These tests use only a temporary
plugin data directory and import the module directly; no Hermes installation,
config, session store, or Hindsight provider is touched.
"""
from __future__ import annotations

import importlib.util
import json
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
PLUGIN = REPO / "LifeOS" / "install" / "plugins" / "lifeos"


def load_state_module():
    path = PLUGIN / "state.py"
    spec = importlib.util.spec_from_file_location("lifeos_plugin_state", path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


class LifeOSRuntimeStateTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.state_class = load_state_module().LifeOSState
        self.state = self.state_class(Path(self.temp.name))

    def test_isa_lifecycle_preserves_criteria_and_calculates_progress(self):
        created = self.state.create_isa(
            title="Deploy a verified public profile",
            goal="Publish only deterministic-sanitized content",
            criteria=["Preview contains no private path", "Deploy remains human-approved"],
        )
        self.assertEqual(created["phase"], "observe")
        self.assertEqual(created["progress"], {"complete": 0, "total": 2})

        updated = self.state.update_isa(
            created["id"],
            phase="verify",
            complete_criteria=["ISC-1"],
            evidence={"ISC-1": "portable scan passed"},
        )
        self.assertEqual(updated["phase"], "verify")
        self.assertEqual(updated["progress"], {"complete": 1, "total": 2})
        self.assertEqual(updated["criteria"][0]["evidence"], "portable scan passed")
        self.assertFalse(updated["criteria"][1]["complete"])

    def test_overlapping_updates_keep_both_checks_evidence_and_phase(self):
        # Synchronize at transaction start. With a deferred read followed by
        # a separate write, both clients would already hold a stale snapshot.
        gate = threading.Barrier(2, timeout=5)

        class Client(self.state_class):
            @contextmanager
            def _connection(self):
                with super()._connection() as db:
                    def on_statement(sql):
                        if sql.startswith("BEGIN"):
                            gate.wait()

                    db.set_trace_callback(on_statement)
                    yield db

        goal = self.state.create_isa("Test", "Goal", ["First", "Second"])
        desktop = Client(self.state.root)
        agent = Client(self.state.root)
        with ThreadPoolExecutor(max_workers=2) as pool:
            a = pool.submit(desktop.update_isa, goal["id"], phase="verify",
                            complete_criteria=["ISC-1"], evidence={"ISC-1": "one"})
            b = pool.submit(agent.update_isa, goal["id"], complete_criteria=["ISC-2"],
                            evidence={"ISC-2": "two"})
            a.result(timeout=15)
            b.result(timeout=15)
        self.assertFalse(gate.broken)
        saved = self.state.get_isa(goal["id"])
        self.assertEqual(saved["progress"], {"complete": 2, "total": 2})
        self.assertEqual([c["evidence"] for c in saved["criteria"]], ["one", "two"])
        self.assertEqual(saved["phase"], "verify")

    def test_rejected_update_preserves_goal_and_releases_write_lock(self):
        goal = self.state.create_isa("Test", "Goal", ["First"])
        with self.assertRaises(ValueError):
            self.state.update_isa(goal["id"], phase="plan", complete_criteria=["ISC-1", "ISC-2"])
        with self.assertRaises(KeyError):
            self.state.update_isa("missing", phase="plan")
        self.assertEqual(self.state.get_isa(goal["id"]), goal)
        other = self.state_class(self.state.root)
        self.assertEqual(other.update_isa(goal["id"], phase="build")["phase"], "build")

    def test_event_rollup_is_deterministic_and_deduplicates_git_commits(self):
        self.state.record_event("app-focus", {"app": "Code", "interval_seconds": 120}, "2026-08-10T09:00:00Z")
        self.state.record_event("app-focus", {"app": "Chrome", "interval_seconds": 60}, "2026-08-10T09:02:00Z")
        self.state.record_event("git-commit", {"repo": "demo", "sha": "abc"}, "2026-08-10T10:00:00Z")
        self.state.record_event("git-commit", {"repo": "demo", "sha": "abc"}, "2026-08-10T10:00:01Z")
        self.state.record_event("hermes-session", {}, "2026-08-10T11:00:00Z")
        self.state.record_event("hermes-session-end", {}, "2026-08-10T11:30:00Z")

        rollup = self.state.rollup_day("2026-08-10")
        self.assertEqual(rollup["creation_minutes"], 2.0)
        self.assertEqual(rollup["consumption_minutes"], 1.0)
        self.assertEqual(rollup["commits"], 1)
        self.assertEqual(rollup["sessions"], 1)
        self.assertEqual(rollup["events"], 6)

    def test_public_profile_redaction_never_returns_sensitive_markers(self):
        private_path = "C:/" + "Users/person/private/project"
        fake_secret = "sk-" + "abcdefghijklmnopqrstuvwxyz"
        raw = {
            "mission": "Build useful public tools",
            "notes": f"Internal endpoint http://localhost:31337 and key {fake_secret}",
            "path": private_path,
        }
        profile = self.state.sanitize_public_profile(raw)
        serialized = json.dumps(profile)
        self.assertIn("Build useful public tools", serialized)
        self.assertNotIn("localhost", serialized)
        self.assertNotIn("sk-", serialized)
        self.assertNotIn("C:/" + "Users", serialized)
        self.assertGreater(profile["redaction_count"], 0)


class PulseTelosTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location("pulse_test", PLUGIN / "dashboard" / "pulse.py")
        assert spec and spec.loader
        cls.pulse = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cls.pulse)

    def test_heading_notes_do_not_hide_the_next_goal_or_modify_the_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            folder = home / "TELOS"
            folder.mkdir()
            (home / "lifeos").mkdir()
            (home / "lifeos/pulse.json").write_text(json.dumps({"telos_dir": str(folder)}))
            source = folder / "GOALS.md"
            document = ("# Goals\n## G0: Draft\n  - Status: pending\n- **Evidence:** outline\n"
                        "- **Progress:** 30%\n## G1: Submit\n- Notes for an editor\n")
            source.write_text(document, encoding="utf-8-sig")
            before = source.read_bytes()
            goals = self.pulse.telos(home)["goals"]
            self.assertEqual([(g["id"], g["title"], g["pct"]) for g in goals],
                             [("G0", "Draft", 30), ("G1", "Submit", 0)])
            self.assertEqual(source.read_bytes(), before)

    def test_generated_ids_leave_room_for_later_explicit_ids(self):
        raw = ("# Goals\n- Draft\n  - outline\n  - [ ] review\n- **G0:** Submit\n"
               "1. Publish\n2. G1: Announce\n- G1: Duplicate\n")
        rows = self.pulse._entries(raw, "G")
        self.assertEqual([r["title"] for r in rows], ["Draft", "Submit", "Publish", "Announce"])
        self.assertEqual([r["id"] for r in rows][1::2], ["G0", "G1"])
        self.assertEqual(len(set(r["id"] for r in rows)), 4)

    def test_target_is_not_progress_and_nested_progress_stays_with_its_goal(self):
        raw = ("- G0: Cut costs by 25%\n- G1: Grow by 50%\n  - Progress: 12%\n"
               "- G2: Read (progress: 100%)\n- G3: Plan\n  - Progress: 101%\n"
               "- G4: Write\n  - Target: 90%\n")
        rows = self.pulse._entries(raw, "G")
        self.assertEqual([r["pct"] for r in rows], [0, 12, 100, 0, 0])
        self.assertEqual(rows[0]["title"], "Cut costs by 25%")

    def test_skipped_entries_never_attach_their_notes_to_the_previous_goal(self):
        raw = ("# G0: Draft\n- Progress: 65%\n- G0: Duplicate\n  - Progress: 90%\n"
               "- G1: (sample) Ignore\n  - outline\n  - Progress: 80%\n"
               "- G2: Submit\n- Progress: 5%\n")
        rows = self.pulse._entries(raw, "G")
        self.assertEqual([(r["id"], r["pct"]) for r in rows], [("G0", 65), ("G2", 5)])

    def test_explicit_entries_lists_and_scaffolds_across_sections(self):
        for prefix, aliases in self.pulse._SECTIONS.values():
            with self.subTest(prefix=prefix):
                raw = (f"# {aliases[0]}\n- **{prefix}0:** (sample) Example\n"
                       f"{prefix}1: First\n- Status: active\n- {prefix}2: Second\n"
                       "    - detail\n    - another detail\n")
                rows = self.pulse._entries(raw, prefix)
                self.assertEqual([r["title"] for r in rows], ["First", "Second"])
        self.assertEqual(self.pulse._entries("# Goals\n<!-- no entries -->\n", "G"), [])
        self.assertEqual(len(self.pulse._entries("- Write draft\n" * 205, "G")), 200)


class LifeOSPluginRegistrationTests(unittest.TestCase):
    def test_plugin_registers_the_runtime_tools_and_lifecycle_hooks(self):
        spec = importlib.util.spec_from_file_location(
            "lifeos_plugin",
            PLUGIN / "__init__.py",
            submodule_search_locations=[str(PLUGIN)],
        )
        assert spec and spec.loader
        module = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = module
        spec.loader.exec_module(module)

        class Context:
            def __init__(self):
                self.tools = []
                self.hooks = []
                self.commands = []
                self.cli_commands = []

            def register_tool(self, **kwargs):
                self.tools.append(kwargs["name"])

            def register_hook(self, name, _handler):
                self.hooks.append(name)

            def register_command(self, name, _handler, **_kwargs):
                self.commands.append(name)

            def register_cli_command(self, name, *_args):
                self.cli_commands.append(name)

        ctx = Context()
        module.register(ctx)
        self.assertEqual(ctx.tools, ["lifeos_isa", "lifeos_events", "lifeos_public_profile", "lifeos_status"])
        self.assertEqual(ctx.hooks, ["on_session_start", "on_session_end", "post_tool_call"])
        self.assertEqual(ctx.commands, ["lifeos"])
        self.assertEqual(ctx.cli_commands, ["lifeos"])


if __name__ == "__main__":
    unittest.main()
