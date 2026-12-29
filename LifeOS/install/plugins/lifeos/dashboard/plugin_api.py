"""Hermes dashboard and Pulse. Bind every request to the current profile."""

import importlib.util
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field


def _load_module(path: Path):
    spec = importlib.util.spec_from_file_location("lifeos_dashboard_" + path.stem, path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


_dir = Path(__file__).resolve().parent
_state_module = _load_module(_dir.parent / "state.py")
_pulse = _load_module(_dir / "pulse.py")
router = APIRouter()


def _home() -> Path:
    try:
        from hermes_constants import get_hermes_home
    except ImportError:
        import os
        return Path(os.environ.get("HERMES_HOME") or Path.home() / ".hermes")
    return Path(get_hermes_home())


def _runtime():
    return _state_module.LifeOSState(_home() / "lifeos")


@router.get("/overview")
async def overview():
    runtime = _runtime()
    today = datetime.now(timezone.utc).date().isoformat()
    isas = runtime.list_isas()
    # A card keeps its number when a different goal becomes the most recently
    # updated. Never apply a move using the row's current list position.
    for goal in isas:
        goal["number"] = int(goal["id"].replace("-", "")[:12], 16)
    return {"isas": isas, "rollup": runtime.rollup_day(today), "date": today}


@router.get("/pulse/catalog")
def catalog():
    return _pulse.skills(_home())


@router.get("/pulse/skills/{name}")
def skill(name: str):
    entry = _pulse.skills(_home(), name)
    if entry is None:
        raise HTTPException(status_code=404, detail="Skill not in the LifeOS import")
    return entry


@router.get("/pulse/activity")
def activity():
    return _pulse.activity(_home())


@router.get("/pulse/telos")
def telos():
    try:
        return _pulse.telos(_home())
    except (UnicodeError, ValueError, OSError):
        # Do not show a synthetic life on a broken configuration or disclose
        # the failed path through the dashboard's error log.
        raise HTTPException(status_code=503, detail="Check the configured TELOS directory and files.") from None


class Create(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, str_max_length=2000)
    title: str = Field(min_length=1, max_length=180)
    goal: str = Field(min_length=1)
    criteria: list[str] = Field(min_length=1, max_length=50)


class Update(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: UUID
    phase: Literal["observe", "think", "plan", "build", "execute", "verify", "learn", "complete"] | None = None
    criterion: str | None = Field(default=None, pattern=r"^ISC-[1-9][0-9]{0,3}$")
    evidence: str | None = Field(default=None, min_length=1, max_length=2000)


@router.post("/pulse/create")
def create(body: Create):
    if not all(item.strip() for item in body.criteria):
        raise HTTPException(status_code=422, detail="Each success criterion needs text")
    return _runtime().create_isa(body.title, body.goal, body.criteria)


@router.post("/pulse/update")
def update(body: Update):
    if not (body.phase or body.criterion) or (body.evidence and not body.criterion):
        raise HTTPException(status_code=422, detail="Choose a phase or a criterion")
    try:
        return _runtime().update_isa(
            str(body.id), phase=body.phase,
            complete_criteria=[body.criterion] if body.criterion else [],
            evidence={body.criterion: body.evidence} if body.evidence and body.criterion else {},
        )
    except KeyError:
        raise HTTPException(status_code=404, detail="Goal not found") from None
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid criterion or phase") from None
