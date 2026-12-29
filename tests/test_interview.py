"""Interview contract checks against the upstream release in this checkout."""
import importlib.util
import json
import re
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "LifeOS/install/skills/Interview"
UP = ROOT / "upstream/LifeOS/install"
spec = importlib.util.spec_from_file_location("interview_route", SKILL / "scripts/route.py")
router = importlib.util.module_from_spec(spec)
spec.loader.exec_module(router)


class InterviewTests(unittest.TestCase):
    def test_original_prompts(self):
        phase = (UP / "skills/Interview/Intents/Phase0Setup.md").read_text(encoding="utf-8")
        questions = re.findall(r'^> "([^"\n]+)"', phase, re.M)[:3]
        body = (SKILL / "SKILL.md").read_text(encoding="utf-8").split("## Routing")[0]
        self.assertEqual(re.findall(r"^\d\. (.*)$", body, re.M), questions)
        self.assertEqual(len(questions), 3)
        bank = (SKILL / "references/Questions.md").read_text(encoding="utf-8")
        source = (UP / "LIFEOS/TOOLS/InterviewScan.ts").read_text(encoding="utf-8")
        prompts = re.findall(r"^- (.+)$", bank.split("## Phase 1")[1].split("## ContextCheckin")[0], re.M)
        self.assertEqual(len(prompts), 87)
        for prompt in prompts:
            self.assertIn(prompt, source)

    def test_heading_only_then_deferred_then_populated(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            folder = home / "TELOS"
            folder.mkdir()
            config = home / "lifeos"
            config.mkdir()
            (config / "pulse.json").write_text(json.dumps({"telos_dir": str(folder)}))
            for aliases in router.SECTIONS.values():
                (folder / (aliases[0].upper() + ".md")).write_text("# " + aliases[0] + "\n<!-- empty -->\n")
            self.assertEqual(router.route(home)["question"], "What should I call you?")
            self.assertEqual(router.route(home, "setup")["route"], "full_setup")
            self.assertEqual(router.route(home, "telos")["route"], "foundational")
            self.assertFalse((config / "onboarding.json").exists())
            (config / "onboarding.json").write_text('{"first_run_complete":true}')
            self.assertTrue(router.route(home)["question"].startswith("What's your north-star mission"))
            (folder / "GOALS.md").write_text("# Goals\n## G0: Write a draft")
            self.assertEqual(router.route(home)["route"], "review")
