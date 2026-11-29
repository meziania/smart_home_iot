"""Trois contrôleurs, un seul modèle physique, les mêmes conditions initiales.

Le protocole sépare deux lectures :
- commandes brutes : on applique exactement ce que chaque contrôleur envoie ;
- cycle commun : la charge reportable est arrêtée au bout de son cycle pour tous,
  afin de ne pas confondre une consigne thermique avec un appareil laissé allumé.
"""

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
from twin import Jumeau


def maison() -> Jumeau:
    twin = Jumeau()
    twin.charger_structure(MAISON, ZONES, OCCUPANTS, DEVICES)
    for equipement in twin.liste():
        equipement["joignable"] = True
    return twin


def classiques(twin: Jumeau) -> list[dict]:
    actions = []
    for equipement in twin.liste():
        if any(c["nom"] == "setpoint" and c["commandable"] for c in equipement["capacites"]):
            if float(equipement["etat"].get("setpoint", 21)) != 21:
                actions.append({
                    "equipement_id": equipement["id"],
                    "capacite": "setpoint",
                    "valeur": 21.0,
                    "valeur_precedente": equipement["etat"].get("setpoint"),
                })
    return actions


def depuis_reports(reports, maintenant: datetime) -> list[dict]:
    plus = []
    for item in reports or []:
        quand = item.get("quand")
        if isinstance(quand, str):
            quand = datetime.fromisoformat(quand)
        if not isinstance(quand, datetime):
            continue
        pas = int(round((quand - maintenant).total_seconds() / 60 / 15))
        plus.append({
            "pas": pas,
            "equipement_id": item["equipement_id"],
            "capacite": item["capacite"],
            "valeur": item["valeur"],
        })
    return plus


def arreter_cycle(twin: Jumeau, actions: list[dict]) -> list[dict]:
    plus = []
    coupés = {a["equipement_id"] for a in actions if a["capacite"] == "power" and a["valeur"] == 0}
    for equipement in twin.liste():
        if not equipement.get("deferrable"):
            continue
        if equipement["id"] in coupés:
            continue
        if float(equipement["etat"].get("power", 0) or 0) != 1:
            continue
        pas = max(1, round(int(equipement.get("duree_cycle_min") or 90) / 15))
        plus.append({"pas": pas, "equipement_id": equipement["id"], "capacite": "power", "valeur": 0})
    return plus


def mesurer(twin, actions, plus_tard, exterieur, cibles) -> dict:
    futur = derouler(twin.liste(), actions, exterieur, pas=96, plus_tard=plus_tard, cibles=cibles)
    return {
        "kwh": futur["kwh"],
        "inconfort_ch": futur.get("inconfort_ch", 0),
        "ecart": futur["ecart"],
        "par_appareil": futur.get("par_appareil", {}),
    }


def main() -> None:
    twin = maison()
    garde = GardeContraintes()
    parseur = ParseurIntention()
    maintenant = datetime(2026, 11, 24, 16, 0)
    exterieur = lire_meteo()["exterieur_c"]
    phrase = "confort"
    compris = parseur.comprendre(phrase)
    intention = {
        "type": compris["type"],
        "texte_source": compris["texte_source"],
        "confiance": compris["confiance"],
        "objectif": compris["objectif"],
    }
    cibles = {"salon": 22.0, "chambre": 18.0}
    debut = time.perf_counter()
    regles = choisir_regles(twin, garde, intention, maintenant)
    temps_regles = round((time.perf_counter() - debut) * 1000, 1)
    debut = time.perf_counter()
    optimal = choisir(twin, garde, intention, maintenant)
    temps_optimal = optimal["mesures"].get("temps_ms")
    plans = {
        "classique": classiques(twin),
        "recettes": regles["actions"],
        "predictif": optimal["actions"],
    }
    agendas = {
        "classique": [],
        "recettes": depuis_reports(regles.get("reports"), maintenant),
        "predictif": depuis_reports(optimal["mesures"].get("reports"), maintenant),
    }
    print(f"extérieur {exterieur} °C, horizon 24 h, pas 15 min, modèle physique a=0.28 b=0.06")
    print(f"solveur {optimal['mesures'].get('methode')} en {temps_optimal} ms, recettes en {temps_regles} ms, statut {optimal['statut']}")
    print("lecture brute : commandes immédiates et commandes déjà programmées")
    for nom, actions in plans.items():
        resultat = mesurer(twin, actions, agendas[nom], exterieur, cibles)
        laveur = resultat["par_appareil"].get("cuisine-lave-vaisselle", 0)
        print(f"  {nom}: {resultat['kwh']} kWh, inconfort {resultat['inconfort_ch']} °C·h, lave-vaisselle {laveur} kWh")
    print("lecture à cycle commun : la charge reportable s'arrête après 90 min pour les trois")
    for nom, actions in plans.items():
        resultat = mesurer(twin, actions, arreter_cycle(twin, actions), exterieur, cibles)
        laveur = resultat["par_appareil"].get("cuisine-lave-vaisselle", 0)
        print(f"  {nom}: {resultat['kwh']} kWh, inconfort {resultat['inconfort_ch']} °C·h, lave-vaisselle {laveur} kWh")
    incertitude = optimal["mesures"].get("incertitude") or {}
    if incertitude:
        print(
            f"monte-carlo du prédictif : {incertitude.get('kwh_p10')} à {incertitude.get('kwh_p90')} kWh, "
            f"P(budget) {incertitude.get('probabilite_budget')}"
        )


if __name__ == "__main__":
    main()
