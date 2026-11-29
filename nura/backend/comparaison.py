"""Même maison, deux cerveaux. Les chiffres servent à la comparaison, pas à un rapport."""

from __future__ import annotations

import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from catalog import DEVICES, MAISON, OCCUPANTS, ZONES
from guard import GardeContraintes
from moteur import choisir, choisir_regles
from parser import ParseurIntention
from simulate import derouler, lire_meteo
from thermique import identifier_zones
from twin import Jumeau

PHRASES = ["je pars trois heures", "confort", "économiser jusqu'à 19 h"]


def maison() -> Jumeau:
    twin = Jumeau()
    twin.charger_structure(MAISON, ZONES, OCCUPANTS, DEVICES)
    for equipement in twin.liste():
        equipement["joignable"] = True
    return twin


def evaluer(twin: Jumeau, actions: list[dict], exterieur: float, cibles: dict, plus_tard: list[dict]) -> dict:
    futur = derouler(twin.liste(), actions, exterieur, pas=96, cibles=cibles, plus_tard=plus_tard)
    return {"kwh": futur["kwh"], "ecart": futur["ecart"], "temperature": futur["temperature"]}


def agenda(reports: list[dict], maintenant: datetime) -> list[dict]:
    plus_tard = []
    for item in reports:
        quand = item.get("quand")
        if not isinstance(quand, datetime):
            continue
        pas = int(round((quand - maintenant).total_seconds() / 60 / 15))
        plus_tard.append({
            "pas": pas,
            "equipement_id": item["equipement_id"],
            "capacite": item["capacite"],
            "valeur": item["valeur"],
        })
    return plus_tard


def main() -> None:
    twin = maison()
    garde = GardeContraintes()
    parseur = ParseurIntention()
    maintenant = datetime(2026, 11, 24, 16, 0)
    exterieur = lire_meteo()["exterieur_c"]
    modele = identifier_zones()
    print(
        f"modèle {modele['source']} erreur moyenne {modele['rmse']} °C | "
        f"salon a={modele['zones']['salon']['a']} erreur {modele['zones']['salon']['rmse']} | "
        f"chambre a={modele['zones']['chambre']['a']} erreur {modele['zones']['chambre']['rmse']}"
    )
    for phrase in PHRASES:
        compris = parseur.comprendre(phrase)
        intention = {
            "type": compris["type"],
            "texte_source": compris["texte_source"],
            "confiance": compris["confiance"],
            "objectif": compris["objectif"],
        }
        debut = time.perf_counter()
        regles = choisir_regles(twin, garde, intention, maintenant)
        temps_regles = round((time.perf_counter() - debut) * 1000, 1)
        debut = time.perf_counter()
        optimal = choisir(twin, garde, intention, maintenant)
        temps_optimal = optimal["mesures"].get("temps_ms", round((time.perf_counter() - debut) * 1000, 1))
        cibles = {"salon": 17.0, "chambre": 17.0} if compris["objectif"].get("maison_vide") else {"salon": 22.0, "chambre": 18.0}
        physique_regles = evaluer(twin, regles["actions"], exterieur, cibles, agenda(regles.get("reports") or [], maintenant))
        physique_optimal = evaluer(twin, optimal["actions"], exterieur, cibles, agenda(optimal.get("reports") or [], maintenant))
        print(
            f"{phrase} | recettes {physique_regles['kwh']} kWh, écart {physique_regles['ecart']} °C, {temps_regles} ms"
            f" | optimisation {optimal['mesures'].get('kwh_24h')} kWh, écart {optimal['mesures'].get('ecart_c')} °C, "
            f"{temps_optimal} ms, {optimal['statut']}"
        )


if __name__ == "__main__":
    main()
