"""Read-only routing for the Hermes port of the LifeOS interview.

No network, prompt generation, transcript access, profile mutations or shell calls.
Output contains only the route, workflow and any fixed opening question.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
SECTIONS = {
    "missions": ("mission", "missions"),
    "goals": ("goals", "goal"),
    "problems": ("problems",),
    "strategies": ("strategies", "strategy"),
    "challenges": ("challenges",),
    "projects": ("projects",),
}


def read_local(folder: Path, filename: str) -> str:
    path = folder / filename
    if path.is_symlink() or path.resolve().parent != folder.resolve() or not path.is_file():
        raise ValueError("Invalid source")
    with path.open("rb") as source:
        data = source.read(512_001)
    if len(data) > 512_000:
        raise ValueError("Oversized source")
    return data.decode("utf-8-sig").replace("\r\n", "\n")


def settings(home: Path, filename: str) -> dict:
    folder = home / "lifeos"
    if not (folder / filename).exists():
        return {}
    value = json.loads(read_local(folder, filename))
    if not isinstance(value, dict):
        raise ValueError("Invalid settings")
    return value


def substantive(text: str) -> bool:
    """Ignore scaffold material while recognizing typed Pulse headings as entries."""
    text = re.sub(r"\A---\n.*?\n---(?:\n|$)", "", text, flags=re.S)
    text = re.sub(r"<!--.*?(?:-->|$)|```.*?(?:```|$)", "", text, flags=re.S)
    for line in text.splitlines():
        raw = line.strip().replace("**", "").replace("`", "")
        if re.match(r"^#{1,6}\s+", raw) and not re.match(r"^#{1,6}\s+[MGPCJS]\d+\b", raw, re.I):
            continue
        raw = re.sub(r"^(?:#{1,6}\s+|[-+*]\s+|\d+[.)]\s+)?(?:\[[ xX]\]\s*)?", "", raw)
        raw = re.sub(r"^[MGPCJS]\d+\b[\s.:\-–—]*", "", raw, flags=re.I).strip("_ ")
        if re.match(r"(?i)^(?:\((?:sample|interview\b|seeded|pending|empty|awaiting)|\[sample\]|\[your\b|todo\b|tbd\b|placeholder\b|<.+?>$)", raw):
            continue
        if any(c.isalnum() for c in raw):
            return True
    return False


def read_sections(home: Path):
    config = settings(home, "pulse.json")
    selected = config.get("telos_dir")
    if selected is None and home.parent.name != "profiles":
        selected = os.environ.get("TELOS_DIR")
    if not selected:
        return
    if not isinstance(selected, str) or selected.startswith(("//", "\\\\")) or not Path(selected).is_absolute():
        raise ValueError("Invalid directory")
    folder = Path(selected).resolve(strict=True)
    mapping = config.get("sections", {})
    if not folder.is_dir() or not isinstance(mapping, dict) or set(mapping) - set(SECTIONS):
        raise ValueError("Invalid section mapping")
    for key, aliases in SECTIONS.items():
        if mapping:
            if key not in mapping:
                continue
            name = mapping[key]
            if not isinstance(name, str) or not re.fullmatch(r"[\w][\w .-]{0,115}\.md", name, re.I):
                raise ValueError("Invalid filename")
            yield read_local(folder, name)
            continue
        for stem in aliases:
            name = next((n + ".md" for n in (stem.upper(), stem.title(), stem)
                         if (folder / (n + ".md")).exists()), None)
            if name:
                yield read_local(folder, name)
                break


def route(home: Path, mode: str = "default") -> dict:
    if mode == "setup":
        return {"route": "full_setup", "workflow": "Workflows/Phase0Setup.md"}
    state = settings(home, "onboarding.json")
    done = state.get("first_run_complete") is True or isinstance(state.get("deferred"), list)
    populated = any(substantive(text) for text in read_sections(home))
    if populated:
        return {"route": "review", "workflow": "Workflows/ContextCheckin.md"}
    if done or mode == "telos":
        bank = read_local(SKILL / "references", "Questions.md")
        prompt = bank.split("### Mission\n\n- ", 1)[1].splitlines()[0]
        return {"route": "foundational", "workflow": "Workflows/ContextCheckin.md", "question": prompt}
    prompt = read_local(SKILL, "SKILL.md").split("\n1. ", 1)[1].splitlines()[0]
    return {"route": "first_run", "workflow": "Workflows/Phase0Setup.md", "question": prompt}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("default", "setup", "telos"), nargs="?", default="default")
    args = parser.parse_args()
    home = os.getenv("HERMES_HOME")
    if not home and SKILL.parent.name == "skills" and SKILL.name == "interview":
        home = str(SKILL.parent.parent)
    if not home or not Path(home).is_absolute():
        parser.error("Resolve the active Hermes profile first.")
    try:
        print(json.dumps(route(Path(home), args.mode)))
    except (OSError, ValueError, IndexError):
        print("Could not read the configured interview source or workflow. Check the profile and TELOS paths.", file=sys.stderr)
        sys.exit(1)
