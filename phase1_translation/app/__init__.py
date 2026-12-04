"""BHASHA AI Phase 1: Translation backend. Start from backend/phase1_translation with
    uvicorn app.main:app --reload --port 8001
"""
import sys
import os
from pathlib import Path

_PHASE_DIR = Path(__file__).resolve().parents[1]
_SHARED = _PHASE_DIR.parent / "shared"
if str(_SHARED) not in sys.path:
    sys.path.insert(0, str(_SHARED))

from bhasha_shared.env import load_phase_env  # noqa: E402

if os.getenv("BHASHA_UNIFIED_SERVER") != "1":
    load_phase_env(_PHASE_DIR)
