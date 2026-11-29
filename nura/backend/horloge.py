"""Horloge du foyer. L'heure réelle, une heure figée, ou une heure accélérée."""

from __future__ import annotations

import time
from datetime import datetime, timedelta


class Horloge:
    def __init__(self):
        self.mode = "reelle"
        self.anchor = datetime.now().replace(microsecond=0)
        self.real_anchor = time.monotonic()

    def now(self) -> datetime:
        if self.mode == "reelle":
            return datetime.now().replace(microsecond=0)
        if self.mode == "figee":
            return self.anchor
        minutes = int(time.monotonic() - self.real_anchor)
        return self.anchor + timedelta(minutes=minutes)

    def regler(self, mode: str, iso: str | None) -> dict:
        if mode not in {"reelle", "figee", "acceleree"}:
            raise ValueError("Mode d'horloge inconnu.")
        self.mode = mode
        if mode == "reelle":
            self.anchor = datetime.now().replace(microsecond=0)
        else:
            if not iso:
                raise ValueError("Indiquez l'heure de départ.")
            self.anchor = datetime.fromisoformat(iso).replace(microsecond=0)
            self.real_anchor = time.monotonic()
        return self.etat()

    def etat(self) -> dict:
        return {"iso": self.now().isoformat(timespec="seconds"), "mode": self.mode}
