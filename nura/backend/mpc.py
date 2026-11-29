"""Commande prédictive : programme linéaire mixte sur 24 h, résolu par HiGHS.

Le pas du solveur est l'heure. Les gains horaires sont la composition exacte
de quatre pas de 15 minutes du modèle T' = (1-a-b) T + a u + b Text.
Seule la première heure est destinée à être envoyée.
"""

from __future__ import annotations

import time

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp


HEURES = 24


def gains_horaires(a: float, b: float) -> tuple[float, float, float]:
    rho = 1.0 - a - b
    somme = 4.0 if abs(1.0 - rho) < 1e-9 else (1.0 - rho**4) / (1.0 - rho)
    return rho**4, a * somme, b * somme


def resoudre(
    temperatures: dict[str, float],
    coefficients: dict[str, dict],
    cibles: dict[str, float],
    exterieur: float,
    poids_confort: float,
    poids_energie: float,
    budget_restant: float,
    base_kwh: float,
    charge: dict | None,
    bornes: tuple[float, float] = (16.0, 24.0),
) -> dict:
    zones = list(temperatures)
    if not zones:
        return {"ok": False, "raison": "Aucune pièce thermique."}
    debut = time.perf_counter()
    n_z = len(zones)
    h = HEURES
    n_u = n_z * h
    n_t = n_z * (h + 1)
    n_d = n_z * h
    n_s = n_z * h
    n_x = h
    n = n_u + n_t + n_d + n_s + n_x + 1

    def iu(z: int, t: int) -> int:
        return z * h + t

    def it(z: int, t: int) -> int:
        return n_u + z * (h + 1) + t

    def id_(z: int, t: int) -> int:
        return n_u + n_t + z * h + t

    def is_(z: int, t: int) -> int:
        return n_u + n_t + n_d + z * h + t

    def ix(t: int) -> int:
        return n_u + n_t + n_d + n_s + t

    iv = n - 1
    lb = np.full(n, -np.inf)
    ub = np.full(n, np.inf)
    for z in range(n_z):
        for t in range(h):
            lb[iu(z, t)] = bornes[0]
            ub[iu(z, t)] = bornes[1]
            lb[is_(z, t)] = 0
            lb[id_(z, t)] = 0
        for t in range(h + 1):
            lb[it(z, t)] = 5
            ub[it(z, t)] = 40
        lb[it(z, 0)] = temperatures[zones[z]]
        ub[it(z, 0)] = temperatures[zones[z]]
    lb[n_u + n_t + n_d + n_s:iv] = 0
    ub[n_u + n_t + n_d + n_s:iv] = 1
    lb[iv] = 0
    ub[iv] = 80

    alpha, beta, gamma = {}, {}, {}
    for zone in zones:
        coef = coefficients.get(zone) or {"a": 0.28, "b": 0.06}
        alpha[zone], beta[zone], gamma[zone] = gains_horaires(float(coef["a"]), float(coef["b"]))

    lignes: list[np.ndarray] = []
    bas: list[float] = []
    haut: list[float] = []

    def ajouter(vals: dict[int, float], minimum: float, maximum: float) -> None:
        row = np.zeros(n)
        for index, valeur in vals.items():
            row[index] = valeur
        lignes.append(row)
        bas.append(minimum)
        haut.append(maximum)

    for z, zone in enumerate(zones):
        for t in range(h):
            ajouter(
                {it(z, t + 1): 1, it(z, t): -alpha[zone], iu(z, t): -beta[zone]},
                gamma[zone] * exterieur,
                gamma[zone] * exterieur,
            )
            cible = cibles.get(zone, 20.0)
            ajouter({id_(z, t): 1, it(z, t + 1): -1}, -cible, np.inf)
            ajouter({id_(z, t): 1, it(z, t + 1): 1}, cible, np.inf)
            ajouter({is_(z, t): 1, iu(z, t): -1, it(z, t): 1}, 0, np.inf)
            ajouter({is_(z, t): 1, iu(z, t): 1, it(z, t): -1}, 0, np.inf)

    kwh_cycle = 0.0
    possibles: list[int] = []
    if charge:
        kwh_cycle = float(charge["kwh"])
        possibles = list(charge["heures"])
    for t in range(h):
        if t not in possibles:
            ajouter({ix(t): 1}, 0, 0)
    if possibles:
        ajouter({ix(t): 1 for t in possibles}, 1, 1)

    energie = {iv: -1}
    for z in range(n_z):
        for t in range(h):
            energie[is_(z, t)] = 70 / 1000
    for t in range(h):
        energie[ix(t)] = kwh_cycle
    ajouter(energie, -np.inf, budget_restant - base_kwh - n_z * h * 35 / 1000)

    c = np.zeros(n)
    echelle = max(1, n_z * h)
    for z in range(n_z):
        for t in range(h):
            c[id_(z, t)] = poids_confort * 8 / echelle
            c[is_(z, t)] = poids_energie * 70 / 1000
    for t in range(h):
        c[ix(t)] = poids_energie * kwh_cycle
    c[iv] = 40

    integrality = np.zeros(n)
    integrality[n_u + n_t + n_d + n_s:iv] = 1
    resultat = milp(
        c,
        integrality=integrality,
        bounds=Bounds(lb, ub),
        constraints=LinearConstraint(np.vstack(lignes), bas, haut),
        options={"time_limit": 2.0},
    )
    temps_ms = round((time.perf_counter() - debut) * 1000, 1)
    if resultat.x is None:
        return {"ok": False, "raison": "Le solveur n'a pas trouvé de point.", "temps_ms": temps_ms}
    x = resultat.x
    consignes = {
        zone: [round(float(x[iu(z, t)]), 2) for t in range(h)]
        for z, zone in enumerate(zones)
    }
    violation = round(float(x[iv]), 3)
    depart = next((t for t in possibles if x[ix(t)] > 0.5), None)
    ecart = float(sum(x[id_(z, t)] for z in range(n_z) for t in range(h)) / echelle)
    return {
        "ok": True,
        "solveur": "scipy.milp/HiGHS",
        "succes": bool(resultat.success),
        "temps_ms": temps_ms,
        "consignes": consignes,
        "premiere": {zone: valeurs[0] for zone, valeurs in consignes.items()},
        "depart_heure": depart,
        "violation_budget_kwh": violation,
        "incompatible": violation > 0.05 or (charge is not None and not possibles),
        "ecart_moyen": round(ecart, 3),
        "message": resultat.message,
    }
