"""Apprentissage de préférences par comparaison de plans. Un refus ne change pas la température."""

from __future__ import annotations

import math


class ProfilPreference:
    def __init__(self, occupant_id: str) -> None:
        self.occupant_id = occupant_id
        self.poids = {"confort": 0.5, "energie": 0.5}
        self.comparaisons = 0

    def observer(self, cout_retenu: dict, cout_ecarte: dict) -> None:
        """Le plan retenu est préféré au plan écarté. Les coûts sont positifs."""
        delta = {
            "confort": float(cout_ecarte["confort"]) - float(cout_retenu["confort"]),
            "energie": float(cout_ecarte["energie"]) - float(cout_retenu["energie"]),
        }
        score = self.poids["confort"] * delta["confort"] + self.poids["energie"] * delta["energie"]
        probabilite = 1 / (1 + math.exp(-score))
        pas = 0.15 * (1 - probabilite)
        for cle in self.poids:
            self.poids[cle] = max(0.05, self.poids[cle] + pas * delta[cle])
        total = sum(self.poids.values())
        self.poids = {cle: round(valeur / total, 3) for cle, valeur in self.poids.items()}
        self.comparaisons += 1

    def etat(self) -> dict:
        return {
            "occupant_id": self.occupant_id,
            "poids": dict(self.poids),
            "comparaisons": self.comparaisons,
        }


PROFILS: dict[str, ProfilPreference] = {}


def comparer(occupant_id: str, cout_retenu: dict, cout_ecarte: dict) -> dict:
    profil = PROFILS.get(occupant_id)
    if profil is None:
        profil = ProfilPreference(occupant_id)
        PROFILS[occupant_id] = profil
    profil.observer(cout_retenu, cout_ecarte)
    return profil.etat()


def etat() -> list[dict]:
    return [profil.etat() for profil in PROFILS.values()]
