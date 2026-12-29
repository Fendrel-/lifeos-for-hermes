"""Run the shipped FastAPI router via JSON-lines without binding a network port."""
import importlib.util
import json
import os
import sqlite3
import sys
import tempfile
import time
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

root = Path(__file__).resolve().parents[2]
plugin = root / "LifeOS/install/plugins/lifeos/dashboard/plugin_api.py"
with tempfile.TemporaryDirectory(prefix="pulse-api-") as tmp:
    home = Path(tmp)
    os.environ["HERMES_HOME"] = tmp
    os.environ.pop("TELOS_DIR", None)
    spec = importlib.util.spec_from_file_location("test_pulse_plugin_api", plugin)
    api = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(api)
    assert api._home().resolve() == home.resolve()
    app = FastAPI()
    app.include_router(api.router, prefix="/api/plugins/lifeos")
    skills = home / "skills"
    (skills / "example").mkdir(parents=True)
    (skills / ".lifeos-import.json").write_text(json.dumps({"source":"lifeos","skills":{"example":"local"}}))
    (skills / "example/SKILL.md").write_text("---\nname: example\ndescription: Test catalog\n---\n# Example skill")
    if os.environ.get("PULSE_FIXTURES") == "1":
        corpus = home / "fiction"
        corpus.mkdir()
        (corpus / "GOALS.md").write_text(
            "# Goals\n## G0: Learn watercolor\n  - Status: sketch in progress\n"
            "  - Progress: 40%\n## G1: Frame a landscape\n"
        )
        (corpus / "MISSION.md").write_text("## M1: Explore colors\n")
        (home / "lifeos").mkdir()
        (home / "lifeos/pulse.json").write_text(json.dumps({"telos_dir": str(corpus)}))
        db = sqlite3.connect(home / "state.db")
        db.execute("""CREATE TABLE sessions (started_at REAL, model TEXT, message_count INTEGER,
                   input_tokens INTEGER, output_tokens INTEGER, actual_cost_usd REAL, estimated_cost_usd REAL)""")
        db.execute("INSERT INTO sessions VALUES (?, 'fixture-model', 12, 1500, 270, NULL, 0.15)", (time.time(),))
        db.commit()
        db.close()
        api._runtime().create_isa("Test the paints", "Choose a blue", ["Swatch cobalt", "Compare the two colors"])
    with TestClient(app, raise_server_exceptions=False) as client:
        for line in sys.stdin:
            msg = json.loads(line)
            opts = msg.get("options") or {}
            result = client.request(opts.get("method", "GET"), "/api/plugins/lifeos" + msg["url"], json=opts.get("body"))
            if result.is_success:
                print(json.dumps({"body": result.json()}), flush=True)
            else:
                print(json.dumps({"error": str(result.status_code) + " " + result.text[:150]}), flush=True)
