"""Identification d'un modèle T_next = T + a (consigne - T) + b (extérieur - T).

Les quatre matins réels ne portent pas la consigne ni l'extérieur alignés.
Le jeu ci-dessous est simulé, avec un bruit, et la trace le dit.
"""

from __future__ import annotations

import random

PHYSIQUE = {"a": 0.28, "b": 0.06}


def jeu_simule(
    n: int = 96,
    graine: int = 7,
    a: float | None = None,
    b: float | None = None,
) -> list[tuple[float, float, float, float]]:
    gain_consigne = PHYSIQUE["a"] if a is None else a
    gain_exterieur = PHYSIQUE["b"] if b is None else b
    rng = random.Random(graine)
    temperature = 21.0
    lignes = []
    for index in range(n):
        consigne = 17 + (index % 5)
        exterieur = 16 + (index % 7) * 0.5
        suivant = (
            temperature
            + gain_consigne * (consigne - temperature)
            + gain_exterieur * (exterieur - temperature)
            + rng.uniform(-0.12, 0.12)
        )
        lignes.append((temperature, consigne, exterieur, suivant))
        temperature = suivant
    return lignes


def identifier(lignes: list[tuple[float, float, float, float]] | None = None) -> dict:
    lignes = jeu_simule() if lignes is None else lignes
    if len(lignes) < 12:
        return {"a": PHYSIQUE["a"], "b": PHYSIQUE["b"], "rmse": None, "source": "formule", "points": len(lignes)}
    coupe = max(8, int(len(lignes) * 0.8))
    apprentissage, essai = lignes[:coupe], lignes[coupe:]
    s11 = s12 = s22 = s1y = s2y = 0.0
    for temperature, consigne, exterieur, suivant in apprentissage:
        x1 = consigne - temperature
        x2 = exterieur - temperature
        y = suivant - temperature
        s11 += x1 * x1
        s12 += x1 * x2
        s22 += x2 * x2
        s1y += x1 * y
        s2y += x2 * y
    det = s11 * s22 - s12 * s12
    if abs(det) < 1e-9 or not essai:
        return {"a": PHYSIQUE["a"], "b": PHYSIQUE["b"], "rmse": None, "source": "formule", "points": len(lignes)}
    a = (s1y * s22 - s2y * s12) / det
    b = (s11 * s2y - s12 * s1y) / det
    carres = []
    for temperature, consigne, exterieur, suivant in essai:
        prevu = temperature + a * (consigne - temperature) + b * (exterieur - temperature)
        carres.append((prevu - suivant) ** 2)
    rmse = (sum(carres) / len(carres)) ** 0.5
    return {
        "a": round(a, 4),
        "b": round(b, 4),
        "rmse": round(rmse, 3),
        "source": "jeu simulé",
        "points": len(lignes),
    }


# Le salon réagit plus vite que la chambre. Coefficients vrais du jeu simulé, pas des mesures.
PIECES = {
    "salon": {"a": 0.36, "b": 0.08, "graine": 3},
    "chambre": {"a": 0.18, "b": 0.04, "graine": 11},
}


def identifier_zones() -> dict:
    zones = {}
    for nom, physique in PIECES.items():
        estime = identifier(jeu_simule(graine=physique["graine"], a=physique["a"], b=physique["b"]))
        estime["piece"] = nom
        zones[nom] = estime
    valeurs = [zone["rmse"] for zone in zones.values() if zone["rmse"] is not None]
    return {
        "zones": zones,
        "a": zones["salon"]["a"],
        "b": zones["salon"]["b"],
        "rmse": round(sum(valeurs) / len(valeurs), 3) if valeurs else None,
        "source": "jeu simulé par pièce",
        "points": sum(zone["points"] for zone in zones.values()),
    }
