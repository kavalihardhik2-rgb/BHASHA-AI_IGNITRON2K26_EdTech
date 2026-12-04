"""Loads a phase's own .env file. Called once from each phase's app/__init__.py."""
from __future__ import annotations

from pathlib import Path


def load_phase_env(phase_dir: Path) -> None:
    try:
        from dotenv import load_dotenv
    except Exception:  # python-dotenv is optional
        return
    env_file = phase_dir / ".env"
    if env_file.is_file():
        load_dotenv(env_file, override=False)
