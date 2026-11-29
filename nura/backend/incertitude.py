"""Monte-Carlo sur la météo, les coefficients thermiques et la présence."""

from __future__ import annotations

import random

from simulate import derouler


def estimer_risque(
    equipements: list[dict],
    actions: list[dict],
    plus_tard: list[dict],
    exterieur: float,
    modele: dict,
    cibles: dict,
    budget_restant: float,
    tirages: int = 24,
    graine: int = 11,
) -> dict:
    rng = random.Random(graine)
    kwh = []
    ecarts = []
    depassements = 0
    for _ in range(tirages):
        dehors = exterieur + rng.gauss(0, 1.2)
        perturbe = _perturber(modele, rng)
        cibles_tirage = dict(cibles)
        if rng.random() < 0.25:
            for zone in cibles_tirage:
                cibles_tirage[zone] = cibles_tirage[zone] + rng.choice([-1.0, 1.0])
        futur = derouler(
            equipements, actions, dehors, pas=96, modele=perturbe, plus_tard=plus_tard, cibles=cibles_tirage,
        )
        kwh.append(futur["kwh"])
        ecarts.append(futur["ecart"])
        if futur["kwh"] > budget_restant:
            depassements += 1
    kwh.sort()
    return {
        "tirages": tirages,
        "kwh_p10": kwh[max(0, int(0.1 * (tirages - 1)))],
        "kwh_p50": kwh[tirages // 2],
        "kwh_p90": kwh[min(tirages - 1, int(0.9 * (tirages - 1)))],
        "ecart_moyen": round(sum(ecarts) / len(ecarts), 2),
        "probabilite_budget": round(depassements / tirages, 2),
        "source": "monte-carlo",
    }


def _perturber(modele: dict, rng: random.Random) -> dict:
    zones = {}
    for nom, zone in (modele.get("zones") or {}).items():
        zones[nom] = {
            "a": float(zone["a"]) * rng.uniform(0.85, 1.15),
            "b": float(zone["b"]) * rng.uniform(0.85, 1.15),
        }
    if not zones:
        return {
            "a": float(modele.get("a", 0.28)) * rng.uniform(0.85, 1.15),
            "b": float(modele.get("b", 0.06)) * rng.uniform(0.85, 1.15),
        }
    return {"a": zones.get("salon", {}).get("a", 0.28), "b": zones.get("salon", {}).get("b", 0.06), "zones": zones}
