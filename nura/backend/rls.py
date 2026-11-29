"""Moindres carrés récursifs pour T suivante - T = a (consigne - T) + b (extérieur - T)."""

from __future__ import annotations

import numpy as np


class MoindresCarresRecursifs:
    def __init__(self, a: float = 0.28, b: float = 0.06, oubli: float = 0.98) -> None:
        self.theta = np.array([a, b], dtype=float)
        self.covariance = np.eye(2) * 50.0
        self.oubli = oubli
        self.mesures = 0
        self.residus: list[float] = []

    def mettre_a_jour(self, ecart_consigne: float, ecart_exterieur: float, delta_temperature: float) -> float:
        x = np.array([ecart_consigne, ecart_exterieur], dtype=float)
        predit = float(x @ self.theta)
        residu = float(delta_temperature - predit)
        px = self.covariance @ x
        gain = px / (self.oubli + float(x @ px))
        self.theta = self.theta + gain * residu
        self.covariance = (self.covariance - np.outer(gain, x) @ self.covariance) / self.oubli
        self.mesures += 1
        self.residus.append(residu)
        self.residus = self.residus[-12:]
        return residu

    def coefficients(self) -> dict:
        return {
            "a": round(float(self.theta[0]), 4),
            "b": round(float(self.theta[1]), 4),
            "mesures": self.mesures,
            "residu_moyen": round(float(np.mean(np.abs(self.residus))), 3) if self.residus else None,
        }


REGISTRE: dict[str, MoindresCarresRecursifs] = {}


def observer(zone: str, a: float, b: float, ecart_consigne: float, ecart_exterieur: float, delta: float) -> float:
    reg = REGISTRE.get(zone)
    if reg is None:
        reg = MoindresCarresRecursifs(a, b)
        REGISTRE[zone] = reg
    return reg.mettre_a_jour(ecart_consigne, ecart_exterieur, delta)


def modele_courant(secours: dict) -> dict:
    if not REGISTRE:
        return secours
    zones = dict(secours.get("zones") or {})
    for zone, reg in REGISTRE.items():
        zones[zone] = {**zones.get(zone, {}), **reg.coefficients(), "source": "rls"}
    salon = zones.get("salon") or {"a": secours.get("a", 0.28), "b": secours.get("b", 0.06)}
    return {**secours, "zones": zones, "a": salon["a"], "b": salon["b"], "source": "rls"}


def etat_zones() -> dict:
    return {zone: reg.coefficients() for zone, reg in REGISTRE.items()}
