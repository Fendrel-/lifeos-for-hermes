"""Read-only data adapters for Pulse. No agents, daemons or remote services."""
from __future__ import annotations

import json
import os
import re
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path



def _local(folder: Path, name: str, limit: int) -> Path:
    path = folder / name
    if path.resolve().parent != folder.resolve() or path.is_symlink() or not path.is_file():
        raise ValueError("Expected a local regular file")
    if path.stat().st_size > limit:
        raise ValueError("File exceeds dashboard limit")
    return path


def _json(folder: Path, name: str):
    value = json.loads(_local(folder, name, 256_000).read_text(encoding="utf-8-sig"))
    if not isinstance(value, dict):
        raise ValueError("Expected a configuration object")
    return value


def _frontmatter(header: str) -> dict:
    # Hermes isolates plugin imports. Read only these display fields with the
    # standard library, never parse arbitrary YAML objects from installed skills.
    result = {}
    for key in ("description", "effort", "intents"):
        field = re.search(rf"^{key}:[ \t]*(.*(?:\n[ \t]+[^\n]+)*)", header, re.M)
        if field:
            result[key] = " ".join(field[1].strip(" \n>|-").split()).strip("'\"")
    return result


def skills(home: Path, name: str | None = None):
    """Only public LifeOS imports. Ignore unrelated skills, links and private trees."""
    folder = home / "skills"
    empty = {"skills": [], "total": 0} if name is None else None
    if folder.resolve().parent != home.resolve() or not (folder / ".lifeos-import.json").is_file():
        return empty
    manifest = _json(folder, ".lifeos-import.json")
    if manifest.get("source") != "lifeos" or not isinstance(manifest.get("skills"), dict):
        return empty
    entries = []
    for key, trust in sorted(manifest["skills"].items()):
        if trust != "local" or not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,119}", key):
            continue
        if name is not None and name.casefold() != key.casefold():
            continue
        skill_dir = folder / key
        if skill_dir.resolve().parent != folder.resolve() or skill_dir.is_symlink():
            continue
        try:
            file = _local(skill_dir, "SKILL.md", 512_000)
            contents = file.read_text(encoding="utf-8-sig")
            header = re.match(r"^---\n(.*?)\n---(?:\n|$)", contents, re.S)
            props = _frontmatter(header.group(1)) if header else {}
            props = props if isinstance(props, dict) else {}
            meta = {
                "name": key, "dir": key,
                "description": str(props.get("description") or "").strip()[:1000],
                "effort": str(props.get("effort") or ""),
                "hasIntents": bool(props.get("intents")),
                "lastModified": datetime.fromtimestamp(file.stat().st_mtime, timezone.utc).isoformat(),
            }
            if name is not None:
                return {**meta, "content": contents, "filePath": f"skills/{key}/SKILL.md",
                        "wordCount": len(contents.split())}
            entries.append(meta)
        except (OSError, ValueError):
            continue
    return {"skills": entries, "total": len(entries)} if name is None else None


def activity(home: Path) -> dict:
    """Aggregate only. No prompts, transcripts, identifiers, titles or credentials."""
    result = {"days": [], "configured": False}
    if not (home / "state.db").is_file():
        return result
    try:
        db = _local(home, "state.db", 1 << 48)
        with closing(sqlite3.connect(db.resolve().as_uri() + "?mode=ro", uri=True, timeout=1)) as conn:
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA query_only=ON")
            conn.execute("PRAGMA trusted_schema=OFF")
            cols = {row[1] for row in conn.execute("PRAGMA table_info(sessions)")}
            if not {"started_at", "model", "message_count", "input_tokens", "output_tokens"} <= cols:
                return result
            cost = "SUM(COALESCE(actual_cost_usd, estimated_cost_usd))" if {
                "actual_cost_usd", "estimated_cost_usd"} <= cols else "NULL"
            rows = conn.execute(f"""
                SELECT date(started_at, 'unixepoch', 'localtime') AS day,
                       substr(COALESCE(model, 'unknown'),1,120) AS model,
                       COUNT(*) AS sessions, SUM(COALESCE(message_count,0)) AS messages,
                       SUM(COALESCE(input_tokens,0)+COALESCE(output_tokens,0)) AS tokens,
                       {cost} AS cost
                  FROM sessions
                 WHERE started_at >= strftime('%s','now','-366 days') AND started_at <= strftime('%s','now','+1 minute')
                 GROUP BY 1,2 ORDER BY 1,2 LIMIT 20000
            """).fetchall()
            return {"configured": bool(rows), "days": [dict(row) for row in rows]}
    except (sqlite3.Error, OSError, ValueError):
        return {"configured": True, "error": "Hermes usage is unavailable", "days": []}


_SECTIONS = {
    "missions": ("M", ("mission", "missions")),
    "goals": ("G", ("goals", "goal")),
    "problems": ("P", ("problems",)),
    "challenges": ("C", ("challenges",)),
    "strategies": ("S", ("strategies", "strategy")),
    "projects": ("J", ("projects",)),
}
_SCAFFOLD = re.compile(r"(?i)^(?:\(sample\b|\[sample\]|\[your\b|todo\b|tbd\b|placeholder\b|<.+?>$)")
_SECTION_NAMES = {name for _, names in _SECTIONS.values() for name in names}
_PROGRESS = re.compile(r"\bprogress\s*:\s*(100|[0-9]{1,2})\s*%", re.I)
_DETAIL = re.compile(r"^(?:progress|status|evidence|notes?|target|deadline|due|kpi|source)\s*:", re.I)


def _entries(text: str, prefix: str):
    # Accept simple list items, named headings and the upstream M0/G0 format.
    text = re.sub(r"\A---\n.*?\n---(?:\n|$)", "", text, flags=re.S)
    text = re.sub(r"<!--.*?-->|```.*?```", "", text, flags=re.S)
    rows, seen = [], set()
    current = None
    entry_indent = None
    heading_depth = 0
    for line in text.splitlines():
        raw = line.strip()
        if not raw or raw.startswith((">", "|", "---", "![", "<")):
            continue
        marker = re.match(r"^(?:(#{1,5})\s+|[-+*]\s+|\d+[.)]\s+)", raw)
        depth = len(marker[1]) if marker and marker[1] else 0
        label = raw[marker.end():] if marker else raw
        label = re.sub(r"^\[[ xX]\]\s*", "", label.replace("**", "").replace("`", "")).strip()
        explicit = re.match(rf"^({prefix}\d+)\b[\s.:\-–—]*", label, re.I)
        if explicit:
            label = label[explicit.end():].strip()
        if not explicit and (depth == 1 or label.lower().strip(":") in _SECTION_NAMES):
            current = None
            entry_indent = None
            heading_depth = 0
            continue
        if not explicit and _DETAIL.match(label):
            progress = _PROGRESS.match(label)
            if prefix == "G" and current is not None and progress:
                current["pct"] = int(progress[1])
            continue

        # Notes belong to their list item or numbered heading. They must never
        # take an ID from the next real entry, including a later explicit G0.
        indent = len(line) - len(line.lstrip())
        if entry_indent is not None and not depth and indent > entry_indent:
            continue
        if heading_depth and not explicit and (depth == 0 or depth > heading_depth):
            continue
        if not marker and not explicit and (prefix != "M" or rows):
            continue
        if len(rows) == 200:
            break
        ident = explicit[1].upper() if explicit else None
        current = None
        heading_depth = depth if explicit else 0
        entry_indent = indent
        if not label or _SCAFFOLD.match(label) or ident in seen:
            continue
        if ident:
            seen.add(ident)
        refs = list(dict.fromkeys(re.findall(r"\b[MGPCSJ]\d+\b", label)))[:24]
        item = {"id": ident, "title": label[:240], "summary": label[240:1000], "references": refs}
        if prefix == "M":
            item.update(horizon="", active=True, addresses=[r for r in refs if r.startswith("P")])
        elif prefix == "G":
            progress = _PROGRESS.search(label)
            item.update(addresses=refs, kpi="", target="", pct=int(progress[1]) if progress else 0,
                        delta=0, dims=[], metrics=[])
        elif prefix == "P":
            item.update(note="", severity="low", affects=refs)
        elif prefix == "C":
            item.update(note="", blocks=refs)
        elif prefix == "S":
            item.update(overcomes=[r for r in refs if r.startswith("C")],
                        implements=[r for r in refs if r.startswith("G")], active=True)
        elif prefix == "J":
            item.update(strategy=next((r for r in refs if r.startswith("S")), ""),
                        dims=[], status="green", work=[])
        rows.append(item)
        current = item

    # Allocate anonymous IDs only after reserving all authored IDs. Keep the
    # original row number when possible, skipping occupied numbers in order.
    candidate = 0
    for index, item in enumerate(rows):
        if item["id"] is None:
            candidate = max(candidate, index)
            while f"{prefix}{candidate}" in seen:
                candidate += 1
            item["id"] = f"{prefix}{candidate}"
            candidate += 1
    return rows


def telos(home: Path) -> dict:
    """Read only approved section files. Never infer a location from the user's home."""
    root = home / "lifeos"
    config = _json(root, "pulse.json") if (root / "pulse.json").exists() else {}
    directory = config.get("telos_dir")
    if directory is None and home.parent.name != "profiles":
        directory = os.environ.get("TELOS_DIR")
    if not directory:
        return {"configured": False, "reason": "No TELOS source selected"}
    if not isinstance(directory, str) or not Path(directory).is_absolute() or directory.startswith(("//", "\\\\")):
        raise ValueError("Use a local absolute directory")
    folder = Path(directory).resolve(strict=True)
    if not folder.is_dir():
        raise ValueError("TELOS source must be a directory")
    files = config.get("sections", {})
    if not isinstance(files, dict) or set(files) - set(_SECTIONS):
        raise ValueError("Unknown section")
    result = {}
    for section, (prefix, stems) in _SECTIONS.items():
        if files and section not in files:
            continue
        names = [files[section]] if files else [
            stem + ".md" for word in stems for stem in (word.upper(), word.title(), word)
        ]
        for name in names:
            if not isinstance(name, str) or not re.fullmatch(r"[\w][\w .-]{0,115}\.md", name, re.I):
                raise ValueError("Expected a Markdown filename")
            if not files and not (folder / name).exists():
                continue
            source = _local(folder, name, 512_000).read_text(encoding="utf-8-sig")
            result[section] = _entries(source, prefix)
            break
    if not any(result.values()):
        return {"configured": False, "reason": "No personal TELOS entries yet"}
    return {"configured": True, "meta": {"isPersonalized": True}, **result}
