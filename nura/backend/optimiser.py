"""Horizon glissant : on cherche les consignes et le départ des charges, on n'applique que le début."""

from __future__ import annotations

import itertools
import time
from datetime import datetime, timedelta

from simulate import derouler, lire_meteo
from thermique import identifier_zones

PAS_HORIZON = 96


def chercher(twin, garde, intention: dict, maintenant: datetime) -> dict | None:
    if intention.get("type") == "libre":
        return None
    try:
        decision = _chercher_solveur(twin, garde, intention, maintenant)
    except Exception:
        decision = None
    if decision is not None:
        return decision
    objectif = intention.get("objectif") or {}
    modele = identifier_zones()
    meteo = lire_meteo()
    cibles = _cibles(twin, objectif) or {"salon": 20.0}
    grilles = [_valeurs(cible, bool(objectif.get("maison_vide"))) for cible in cibles.values()]
    decalages = _decalages(twin, maintenant)
    equipements = twin.liste()
    reference = derouler(equipements, [], meteo["exterieur_c"], pas=8)
    notes = []
    debut = time.perf_counter()
    zones = list(cibles)
    from moteur import _decision, _score
    for valeurs in itertools.product(*grilles):
        consignes = dict(zip(zones, valeurs))
        for suite in (-1, 0, 1):
            apres = {
                zone: min(24, max(16, valeur + suite))
                for zone, valeur in consignes.items()
            }
            for decalage in decalages:
                actions, reports, plus_tard = _actions(
                    twin, garde, intention, objectif, maintenant, consignes, decalage, apres,
                )
                futur = derouler(
                    equipements, actions, meteo["exterieur_c"],
                    pas=PAS_HORIZON, modele=modele, plus_tard=plus_tard, cibles=cibles,
                )
                apercu = _apercu(futur)
                score, details = _score(
                    twin, maintenant, garde, apercu,
                    {"actions": actions, "objectif": objectif, "zone": zones[0]},
                )
                notes.append({
                    "nom": _nom(consignes, decalage) + ("" if suite == 0 else f", puis {suite:+d} °C"),
                    "actions": actions,
                    "reports": reports,
                    "plus_tard": plus_tard,
                    "futur": apercu,
                    "long": futur,
                    "score": score,
                    "details": details,
                    "cout": _cout(twin, futur, details["calme"]),
                    "objectif": objectif,
                    "zone": zones[0],
                })
    temps_ms = round((time.perf_counter() - debut) * 1000, 1)
    notes.sort(key=lambda item: item["cout"])
    meilleur = notes[0]
    ecart = (notes[1]["cout"] - meilleur["cout"]) if len(notes) > 1 else 0.3
    confiance = min(float(intention.get("confiance") or 0.5), round(min(0.95, 0.5 + ecart), 2))
    bande = []
    for delta in (-2.0, 2.0):
        futur_incertain = derouler(
            equipements, meilleur["actions"], meteo["exterieur_c"] + delta,
            pas=PAS_HORIZON, modele=modele, plus_tard=meilleur["plus_tard"], cibles=cibles,
        )
        bande.append(futur_incertain["kwh"])
    if max(bande) - min(bande) > 2.5:
        confiance = min(confiance, 0.45)
    decision = _decision(
        meilleur["actions"], meilleur["nom"], reference, notes[:3], meteo, intention,
        confiance, twin, maintenant, meilleur.get("reports") or [],
    )
    decision["mesures"]["methode"] = "mpc"
    decision["mesures"]["horizon_h"] = 24
    decision["mesures"]["temps_ms"] = temps_ms
    decision["mesures"]["kwh_24h"] = meilleur["long"]["kwh"]
    decision["mesures"]["ecart_c"] = meilleur["long"]["ecart"]
    decision["mesures"]["pic_2h"] = meilleur["long"]["pic_2h"]
    decision["mesures"]["modele"] = modele
    decision["mesures"]["candidats"] = len(notes)
    decision["mesures"]["pareto"] = _pareto(notes)
    decision["mesures"]["incertitude_kwh"] = [round(min(bande), 2), round(max(bande), 2)]
    decision["mesures"]["reports"] = [
        {
            "equipement_id": item["equipement_id"],
            "capacite": item["capacite"],
            "valeur": item["valeur"],
            "quand": item["quand"].isoformat(),
        }
        for item in (meilleur.get("reports") or [])
    ]
    salon = modele["zones"]["salon"]
    chambre = modele["zones"]["chambre"]
    decision["raison"] += (
        f" Optimisation glissante sur 24 h ({len(notes)} futurs, {temps_ms} ms). "
        f"Seule la première tranche est envoyée, la suite est recalculée. "
        f"Écart moyen {meilleur['long']['ecart']} °C, "
        f"{meilleur['long']['kwh']} kWh, pic 2 h {meilleur['long']['pic_2h']} kWh. "
        f"Si l'extérieur bouge de ±2 °C, la journée va de {min(bande):.2f} à {max(bande):.2f} kWh. "
        f"Modèle par pièce, jeu simulé : salon a={salon['a']} erreur {salon['rmse']} °C, "
        f"chambre a={chambre['a']} erreur {chambre['rmse']} °C."
    )
    return decision


def _chercher_solveur(twin, garde, intention, maintenant):
    from mpc import resoudre
    from incertitude import estimer_risque
    from rls import modele_courant
    from moteur import _decision, _score

    objectif = intention.get("objectif") or {}
    secours = identifier_zones()
    modele = modele_courant(secours)
    meteo = lire_meteo()
    cibles = _cibles(twin, objectif) or {"salon": 20.0}
    temperatures = {}
    coefficients = {}
    for zone in cibles:
        climat = next((e for e in twin.liste() if e["zone_id"] == zone and _capable(e, "setpoint")), None)
        if climat is None:
            continue
        temperatures[zone] = float(climat["etat"].get("temperature", 21))
        coefficients[zone] = (modele.get("zones") or {}).get(zone) or {"a": modele.get("a", 0.28), "b": modele.get("b", 0.06)}
    if not temperatures:
        return None
    vide = bool(objectif.get("maison_vide"))
    base_w = 0.0
    for equipement in twin.liste():
        if _capable(equipement, "setpoint") or equipement.get("deferrable"):
            continue
        if vide and not equipement["essential"]:
            continue
        base_w += float(equipement["etat"].get("power_w", 0) or 0)
    charge = None
    for equipement in twin.liste():
        if not (equipement.get("deferrable") and float(equipement["etat"].get("power", 0) or 0) == 1 and equipement.get("fin_avant_heure")):
            continue
        fin = maintenant.replace(hour=int(equipement["fin_avant_heure"]), minute=0, second=0, microsecond=0)
        if fin <= maintenant:
            fin += timedelta(days=1)
        delai_h = (fin - maintenant).total_seconds() / 3600
        duree_h = int(equipement.get("duree_cycle_min") or 60) / 60
        heures = [t for t in range(24) if t + duree_h <= delai_h + 1e-6]
        charge = {
            "kwh": float(equipement.get("nominal_w", 0) or 0) / 1000 * duree_h,
            "heures": heures,
            "equipement": equipement,
            "echeance_impossible": not heures,
        }
        break
    budget = float(twin.maison["budget_kwh"]) - float(twin.maison["deja_kwh"])
    solution = resoudre(
        temperatures, coefficients, {z: cibles[z] for z in temperatures}, meteo["exterieur_c"],
        float(twin.maison.get("poids_confort") or 0.45),
        float(twin.maison.get("poids_energie") or 0.35),
        budget, base_w / 1000 * 24,
        None if charge is None else {"kwh": charge["kwh"], "heures": charge["heures"]},
    )
    if not solution.get("ok"):
        return None
    decalage = int(solution["depart_heure"] or 0) * 4
    actions, reports, plus_tard = _actions(
        twin, garde, intention, objectif, maintenant, solution["premiere"], decalage, None,
    )
    if charge and charge["echeance_impossible"]:
        reports = [item for item in reports if item["equipement_id"] != charge["equipement"]["id"]]
        plus_tard = [item for item in plus_tard if item["equipement_id"] != charge["equipement"]["id"]]
    equipements = twin.liste()
    futur = derouler(
        equipements, actions, meteo["exterieur_c"], pas=96, modele=modele, plus_tard=plus_tard, cibles=cibles,
    )
    apercu = _apercu(futur)
    score, details = _score(twin, maintenant, garde, apercu, {"actions": actions, "objectif": objectif, "zone": next(iter(cibles))})
    note = {
        "nom": "solveur " + ", ".join(f"{z} {v:g} °C" for z, v in solution["premiere"].items()),
        "actions": actions, "reports": reports, "futur": apercu, "score": score, "details": details,
    }
    reference = derouler(equipements, [], meteo["exterieur_c"], pas=8)
    risque = estimer_risque(equipements, actions, plus_tard, meteo["exterieur_c"], modele, cibles, max(0.1, budget))
    confiance = float(intention.get("confiance") or 0.5)
    if solution["incompatible"] or risque["probabilite_budget"] >= 0.5:
        confiance = min(confiance, 0.4)
    decision = _decision(
        actions, note["nom"], reference, [note], meteo, intention, confiance, twin, maintenant, reports,
    )
    decision["mesures"]["methode"] = "milp-highs"
    decision["mesures"]["horizon_h"] = 24
    decision["mesures"]["temps_ms"] = solution["temps_ms"]
    decision["mesures"]["kwh_24h"] = futur["kwh"]
    decision["mesures"]["ecart_c"] = futur["ecart"]
    decision["mesures"]["inconfort_ch"] = futur.get("inconfort_ch")
    decision["mesures"]["pic_2h"] = futur["pic_2h"]
    decision["mesures"]["modele"] = modele
    decision["mesures"]["sequence"] = [
        {"heure": index, "consignes": {zone: valeurs[index] for zone, valeurs in solution["consignes"].items()}}
        for index in range(0, 24, 3)
    ]
    decision["mesures"]["incertitude"] = risque
    decision["mesures"]["incertitude_kwh"] = [risque["kwh_p10"], risque["kwh_p90"]]
    decision["mesures"]["violation_budget_kwh"] = solution["violation_budget_kwh"]
    decision["mesures"]["incompatible"] = solution["incompatible"] or bool(charge and charge["echeance_impossible"])
    decision["mesures"]["pareto"] = _front_poids(twin, garde, intention, maintenant, temperatures, coefficients, cibles, meteo, budget, base_w / 1000 * 24, charge, modele)
    decision["mesures"]["reports"] = [
        {"equipement_id": item["equipement_id"], "capacite": item["capacite"], "valeur": item["valeur"], "quand": item["quand"].isoformat()}
        for item in reports
    ]
    conflit = ""
    if decision["mesures"]["incompatible"]:
        conflit = (
            f" Conflit : le budget restant est {budget:.2f} kWh et le plan le moins cher le dépasse de "
            f"{solution['violation_budget_kwh']} kWh. Aucune solution faisable n'est envoyée sans accord."
        )
    decision["raison"] += (
        f" Solveur {solution['solveur']} en {solution['temps_ms']} ms, horizon glissant 24 h, "
        f"seule la première heure est retenue. "
        f"Monte-Carlo {risque['tirages']} tirages : {risque['kwh_p10']} à {risque['kwh_p90']} kWh, "
        f"probabilité de dépasser le budget {int(risque['probabilite_budget'] * 100)} %."
        + conflit
    )
    return decision


def _front_poids(twin, garde, intention, maintenant, temperatures, coefficients, cibles, meteo, budget, base_kwh, charge, modele):
    from mpc import resoudre
    points = []
    charge_solveur = None if charge is None else {"kwh": charge["kwh"], "heures": charge["heures"]}
    for confort, energie in ((0.25, 0.75), (0.5, 0.5), (0.75, 0.25)):
        solution = resoudre(
            temperatures, coefficients, {z: cibles[z] for z in temperatures}, meteo["exterieur_c"],
            confort, energie, budget, base_kwh, charge_solveur,
        )
        if not solution.get("ok"):
            continue
        decalage = int(solution["depart_heure"] or 0) * 4
        actions, _, plus_tard = _actions(
            twin, garde, intention, intention.get("objectif") or {}, maintenant, solution["premiere"], decalage, None,
        )
        futur = derouler(twin.liste(), actions, meteo["exterieur_c"], pas=96, modele=modele, plus_tard=plus_tard, cibles=cibles)
        points.append({"kwh": futur["kwh"], "ecart": futur["ecart"], "nom": f"confort {confort}"})
    return _pareto([{"long": point, "nom": point["nom"]} for point in points]) if points else []


def _pareto(notes: list[dict]) -> list[dict]:
    points = [
        {"kwh": item["long"]["kwh"], "ecart": item["long"]["ecart"], "nom": item["nom"]}
        for item in notes
    ]
    front = []
    for point in points:
        domine = any(
            autre["kwh"] <= point["kwh"] and autre["ecart"] <= point["ecart"]
            and (autre["kwh"] < point["kwh"] or autre["ecart"] < point["ecart"])
            for autre in points
        )
        if not domine:
            front.append(point)
    front.sort(key=lambda point: point["kwh"])
    return front[:12]


def _apercu(futur: dict) -> dict:
    courbe = [point for point in futur["courbe"] if point["minute"] <= 120]
    return {**futur, "courbe": courbe, "kwh": courbe[-1]["kwh"] if courbe else futur["kwh"]}


def _cout(twin, futur: dict, calme: float) -> float:
    maison = twin.maison
    return round(
        float(maison.get("poids_confort") or 0.45) * float(futur["ecart"])
        + float(maison.get("poids_energie") or 0.35) * (float(futur["kwh"]) + float(futur["pic_2h"]))
        + float(maison.get("poids_calme") or 0.2) * (0 if calme >= 0.9 else 2),
        3,
    )


def _nom(consignes: dict, decalage: int) -> str:
    texte = ", ".join(f"{zone} {valeur:g} °C" for zone, valeur in consignes.items())
    if decalage:
        return f"{texte}, charge +{decalage * 15} min"
    return texte


def _cibles(twin, objectif: dict) -> dict:
    zones = []
    for equipement in twin.liste():
        if any(c["nom"] == "setpoint" and c["commandable"] for c in equipement["capacites"]):
            if equipement["zone_id"] not in zones:
                zones.append(equipement["zone_id"])
    cibles = {}
    for zone in zones:
        if objectif.get("maison_vide"):
            cibles[zone] = 17.0
            continue
        presents = [
            o for o in twin.occupants
            if o.get("zone_id") == zone and o.get("probabilite", 0) >= 0.45
        ]
        if presents:
            cibles[zone] = round(sum(o["temperature_preferee"] for o in presents) / len(presents), 1)
        else:
            cibles[zone] = 18.0
    if objectif.get("zone") and objectif["zone"] not in cibles:
        cibles[objectif["zone"]] = 21.0
    return cibles


def _valeurs(cible: float, maison_vide: bool) -> tuple[int, ...]:
    if maison_vide:
        return (17, 19)
    brut = {min(24, max(16, int(round(cible + delta)))) for delta in (-2, 0, 1)}
    return tuple(sorted(brut))


def _decalages(twin, maintenant: datetime) -> list[int]:
    charges = [
        e for e in twin.liste()
        if e.get("deferrable") and float(e["etat"].get("power", 0) or 0) == 1 and e.get("fin_avant_heure")
    ]
    if not charges:
        return [0]
    charge = max(charges, key=lambda e: float(e["etat"].get("power_w", 0) or 0))
    fin = maintenant.replace(hour=int(charge["fin_avant_heure"]), minute=0, second=0, microsecond=0)
    if fin <= maintenant:
        fin += timedelta(days=1)
    duree = int(charge.get("duree_cycle_min") or 60)
    marge = int((fin - maintenant).total_seconds() / 60) - duree
    if marge < 15:
        return [0]
    choix = [0]
    for heures in (2, 4, 6):
        pas = heures * 4
        if pas * 15 <= marge and pas < PAS_HORIZON:
            choix.append(pas)
    return choix


def _actions(twin, garde, intention, objectif, maintenant, consignes, decalage: int, apres: dict | None = None):
    actions = []
    reports = []
    plus_tard = []
    genre = intention.get("type")
    vide = bool(objectif.get("maison_vide")) or genre == "sommeil"
    plafond = 30 if garde.heures_calmes(twin.maison["heures_calmes"], maintenant.hour, maintenant.minute) else 70
    for equipement in twin.liste():
        if _capable(equipement, "setpoint") and equipement["zone_id"] in consignes:
            valeur = float(consignes[equipement["zone_id"]])
            if float(equipement["etat"].get("setpoint", valeur)) != valeur:
                actions.append(_commande(equipement, "setpoint", valeur))
            if apres and abs(float(apres.get(equipement["zone_id"], valeur)) - valeur) >= 1:
                plus_tard.append({
                    "pas": 8,
                    "equipement_id": equipement["id"],
                    "capacite": "setpoint",
                    "valeur": float(apres[equipement["zone_id"]]),
                })
        if _capable(equipement, "power") and not equipement["essential"] and not equipement.get("deferrable"):
            if vide and equipement["zone_id"] != ("chambre" if genre == "sommeil" else ""):
                if float(equipement["etat"].get("power", 0) or 0) != 0:
                    actions.append(_commande(equipement, "power", 0))
            elif genre == "soiree" and equipement["zone_id"] == "salon" and _capable(equipement, "brightness"):
                actions.append(_commande(equipement, "power", 1))
                actions.append(_commande(equipement, "brightness", plafond if plafond < 70 else min(80, plafond)))
        if objectif.get("verrouiller") and _capable(equipement, "lock"):
            if float(equipement["etat"].get("lock", 0) or 0) != 1:
                actions.append(_commande(equipement, "lock", 1))
        if genre == "retour" and _capable(equipement, "lock") and float(equipement["etat"].get("lock", 1) or 0) != 0:
            actions.append(_commande(equipement, "lock", 0))
        if genre == "retour" and equipement["zone_id"] in {"entree", "salon"} and _capable(equipement, "brightness"):
            actions.append(_commande(equipement, "power", 1))
            actions.append(_commande(equipement, "brightness", 45))
        if equipement.get("deferrable") and _capable(equipement, "power") and float(equipement["etat"].get("power", 0) or 0) == 1:
            duree = int(equipement.get("duree_cycle_min") or 60)
            pas_cycle = max(1, round(duree / 15))
            fin_cycle = decalage + pas_cycle
            if decalage > 0:
                actions.append(_commande(equipement, "power", 0))
                plus_tard.append({"pas": decalage, "equipement_id": equipement["id"], "capacite": "power", "valeur": 1})
                reports.append({
                    "equipement_id": equipement["id"], "capacite": "power", "valeur": 1,
                    "quand": maintenant + timedelta(minutes=15 * decalage),
                })
            plus_tard.append({"pas": fin_cycle, "equipement_id": equipement["id"], "capacite": "power", "valeur": 0})
            reports.append({
                "equipement_id": equipement["id"], "capacite": "power", "valeur": 0,
                "quand": maintenant + timedelta(minutes=15 * fin_cycle),
            })
    return actions, reports, plus_tard


def _commande(equipement, capacite, valeur) -> dict:
    precedente = equipement["etat"].get(capacite)
    return {
        "equipement_id": equipement["id"],
        "capacite": capacite,
        "valeur": float(valeur),
        "valeur_precedente": None if precedente is None else float(precedente),
    }


def _capable(equipement, nom) -> bool:
    return any(c["nom"] == nom and c["commandable"] for c in equipement["capacites"])
