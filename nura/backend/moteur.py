"""Le planificateur ne choisit plus une recette. Il compare des futurs simulés."""

from __future__ import annotations

from datetime import datetime, timedelta

from simulate import derouler, lire_meteo


def choisir(twin, garde, intention: dict, maintenant: datetime) -> dict:
    from optimiser import chercher
    decision = chercher(twin, garde, intention, maintenant)
    if decision is not None:
        return decision
    meteo = lire_meteo()
    reference = derouler(twin.liste(), [], meteo["exterieur_c"])
    return _decision([], "libre", reference, [], meteo, intention, 0.3, twin, maintenant, [])


def choisir_regles(twin, garde, intention: dict, maintenant: datetime) -> dict:
    objectif = intention.get("objectif") or {}
    equipements = twin.liste()
    meteo = lire_meteo()
    reference = derouler(equipements, [], meteo["exterieur_c"])
    candidats = _candidats(twin, garde, intention, objectif, maintenant)
    if not candidats:
        return _decision(
            [], "libre", reference, [], meteo, intention, 0.3, twin, maintenant, [],
        )

    notes = []
    for candidat in candidats:
        futur = derouler(equipements, candidat["actions"], meteo["exterieur_c"])
        score, details = _score(twin, maintenant, garde, futur, candidat)
        notes.append({**candidat, "futur": futur, "score": score, "details": details})
    notes.sort(key=lambda item: item["score"], reverse=True)
    ecart = notes[0]["score"] - (notes[1]["score"] if len(notes) > 1 else notes[0]["score"] - 0.2)
    confiance = min(float(intention.get("confiance") or 0.5), round(0.45 + max(0, ecart) * 2, 2))
    return _decision(
        notes[0]["actions"],
        notes[0]["nom"],
        reference,
        notes,
        meteo,
        intention,
        confiance,
        twin,
        maintenant,
        notes[0].get("reports") or [],
    )


def _decision(actions, nom, reference, notes, meteo, intention, confiance, twin, maintenant, reports) -> dict:
    seuil = float(twin.maison.get("seuil_confiance") or 0.52)
    retenu = notes[0] if notes else None
    refuses = notes[1:] if notes else []
    statut = "en_cours" if confiance >= seuil and actions else "propose"
    if intention.get("type") == "libre":
        statut = "propose"
    raison = _phrase(nom, retenu, refuses, reference, meteo, intention, confiance, statut, maintenant, twin)
    return {
        "actions": actions,
        "reports": reports if statut == "en_cours" else [],
        "statut": statut,
        "raison": raison,
        "mesures": {
            "retenu": nom,
            "confiance": round(confiance, 2),
            "meteo": meteo,
            "courbe": (retenu or {}).get("futur", reference)["courbe"],
            "reference": reference,
            "scores": None if retenu is None else retenu["details"],
            "alternatives": [
                {
                    "nom": item["nom"],
                    "score": round(item["score"], 2),
                    "kwh": item["futur"]["kwh"],
                    "temperature": item["futur"]["temperature"],
                }
                for item in refuses
            ],
            "contrefactuel": (
                f"Sans action, dans 2 h : {reference['temperature']} °C et {reference['kwh']} kWh."
            ),
        },
    }


def _phrase(nom, retenu, refuses, reference, meteo, intention, confiance, statut, maintenant, twin) -> str:
    if retenu is None:
        return (
            f"La phrase « {intention.get('texte_source', '')} » n'a pas assez de contraintes pour un plan. "
            f"Confiance {round(confiance * 100)} %. Aucune commande envoyée."
        )
    futur = retenu["futur"]
    verbe = "proposé, pas encore envoyé" if statut == "propose" else "retenu et envoyé"
    texte = (
        f"Objectif « {intention.get('texte_source', '')} ». "
        f"Plan {nom} {verbe} (confiance {round(confiance * 100)} %). "
        f"Dans 2 h : {futur['temperature']} °C, {futur['kwh']} kWh. "
        f"Dehors {meteo['exterieur_c']} °C ({meteo['source']}). "
        f"Score confort {retenu['details']['confort']}, énergie {retenu['details']['energie']}, "
        f"calme {retenu['details']['calme']}."
    )
    if refuses:
        autre = refuses[0]
        delta = round(autre["futur"]["kwh"] - futur["kwh"], 2)
        texte += (
            f" Écarté : {autre['nom']} ({autre['futur']['temperature']} °C, {autre['futur']['kwh']} kWh, "
            f"{delta:+.2f} kWh par rapport au plan retenu)."
        )
    texte += f" Sans action : {reference['temperature']} °C et {reference['kwh']} kWh."
    absents = [o["nom"] for o in twin.occupants if o.get("probabilite", 0) < 0.45]
    if absents:
        prefs = ", ".join(
            f"{o['nom']} {o['temperature_preferee']} °C" for o in twin.occupants if o["nom"] in absents
        )
        texte += f" Si {', '.join(absents)} était présent, la consigne viserait {prefs}."
    coupes = [a for a in (retenu["actions"] if retenu else []) if a["capacite"] == "power" and a["valeur"] == 0]
    if coupes:
        noms = []
        for action in coupes:
            equipement = next((e for e in twin.liste() if e["id"] == action["equipement_id"]), None)
            if equipement and equipement.get("deferrable"):
                noms.append(equipement["nom"])
        if noms:
            texte += f" Si le budget n'était pas en cause, {', '.join(noms)} resterait en marche."
    if statut == "propose":
        texte += " Confiance trop basse pour commander les appareils."
    return texte


def _score(twin, maintenant, garde, futur, candidat) -> tuple[float, dict]:
    maison = twin.maison
    if candidat.get("objectif", {}).get("maison_vide"):
        cible = 17.0
    else:
        cible = _cible(twin, candidat.get("zone"))
    ecart = abs(futur["temperature"] - cible)
    confort = round(max(0, 1 - ecart / 8), 2)
    reste = max(0.4, float(maison["budget_kwh"]) - float(maison["deja_kwh"]))
    energie = round(max(0, 1 - futur["kwh"] / reste), 2)
    calme = 1.0
    if garde.heures_calmes(maison["heures_calmes"], maintenant.hour, maintenant.minute):
        if any(a["capacite"] == "brightness" and a["valeur"] > 30 for a in candidat["actions"]):
            calme = 0.15
    details = {"confort": confort, "energie": energie, "calme": calme}
    score = (
        float(maison.get("poids_confort") or 0.45) * confort
        + float(maison.get("poids_energie") or 0.35) * energie
        + float(maison.get("poids_calme") or 0.2) * calme
    )
    return round(score, 3), details


def _cible(twin, zone: str | None) -> float:
    zone = zone or "salon"
    presents = [o for o in twin.occupants if o.get("zone_id") == zone and o.get("probabilite", 0) >= 0.45]
    if not presents:
        return 20.0
    return round(sum(o["temperature_preferee"] for o in presents) / len(presents), 1)


def _candidats(twin, garde, intention, objectif, maintenant) -> list[dict]:
    genre = intention.get("type")
    if genre == "libre":
        return []
    if genre == "absence":
        return [
            _paquet(twin, "économie", _actions_depart(twin, 17, True), objectif, maintenant),
            _paquet(twin, "confort", _actions_depart(twin, 19, True), objectif, maintenant),
            _paquet(twin, "minimal", _actions_depart(twin, None, False), objectif, maintenant),
        ]
    if genre == "sommeil":
        return [
            _paquet(twin, "nuit fraîche", _actions_sommeil(twin, 18), objectif, maintenant),
            _paquet(twin, "nuit douce", _actions_sommeil(twin, _cible(twin, "chambre")), objectif, maintenant),
        ]
    if genre == "soiree":
        plafond = 30 if garde.heures_calmes(twin.maison["heures_calmes"], maintenant.hour, maintenant.minute) else 80
        return [
            _paquet(twin, "soirée tenue", _actions_soiree(twin, min(40, plafond), 21), objectif, maintenant, "salon"),
            _paquet(twin, "soirée vive", _actions_soiree(twin, plafond, _cible(twin, "salon")), objectif, maintenant, "salon"),
        ]
    if genre == "economiser":
        return [
            _paquet(twin, "report", _actions_economie(twin, maintenant, True), objectif, maintenant),
            _paquet(twin, "coupure", _actions_economie(twin, maintenant, False), objectif, maintenant),
        ]
    if genre == "confort":
        return [
            _paquet(twin, "présents", _actions_confort(twin), objectif, maintenant, "salon"),
            _paquet(twin, "tempéré", _actions_confort(twin, force=21), objectif, maintenant, "salon"),
        ]
    if genre == "retour":
        return [
            _paquet(twin, "accueil", _actions_retour(twin), objectif, maintenant),
            _paquet(twin, "rien", [], objectif, maintenant),
        ]
    return []


def _paquet(twin, nom, construit, objectif, maintenant, zone="salon") -> dict:
    actions, reports = construit if isinstance(construit, tuple) else (construit, [])
    return {"nom": nom, "actions": actions, "reports": reports, "zone": zone, "objectif": objectif}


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


def _actions_depart(twin, consigne: float | None, couper: bool):
    actions = []
    reports = []
    for equipement in twin.liste():
        if _capable(equipement, "power") and not equipement["essential"] and couper:
            if float(equipement["etat"].get("power", 0)) != 0:
                actions.append(_commande(equipement, "power", 0))
        if consigne is not None and _capable(equipement, "setpoint"):
            if float(equipement["etat"].get("setpoint", consigne)) != consigne:
                actions.append(_commande(equipement, "setpoint", consigne))
        if _capable(equipement, "lock") and float(equipement["etat"].get("lock", 0)) != 1:
            actions.append(_commande(equipement, "lock", 1))
    return actions, reports


def _actions_sommeil(twin, consigne: float):
    actions = []
    for equipement in twin.liste():
        if equipement["zone_id"] != "chambre" and _capable(equipement, "power") and not equipement["essential"]:
            if float(equipement["etat"].get("power", 0)) != 0:
                actions.append(_commande(equipement, "power", 0))
        if equipement["zone_id"] == "chambre" and _capable(equipement, "setpoint"):
            actions.append(_commande(equipement, "setpoint", consigne))
        if _capable(equipement, "lock") and float(equipement["etat"].get("lock", 0)) != 1:
            actions.append(_commande(equipement, "lock", 1))
    return actions


def _actions_soiree(twin, luminosite: float, consigne: float):
    actions = []
    for equipement in twin.liste():
        if equipement["zone_id"] != "salon":
            continue
        if _capable(equipement, "brightness"):
            actions.append(_commande(equipement, "power", 1))
            actions.append(_commande(equipement, "brightness", luminosite))
        if _capable(equipement, "setpoint"):
            actions.append(_commande(equipement, "setpoint", consigne))
    return actions


def _actions_economie(twin, maintenant: datetime, reporter: bool):
    actions = []
    reports = []
    for equipement in twin.liste():
        if equipement["deferrable"] and _capable(equipement, "power") and float(equipement["etat"].get("power", 0)) == 1:
            if reporter and equipement.get("fin_avant_heure"):
                debut = _prochain_demarrage(maintenant, int(equipement["fin_avant_heure"]), int(equipement.get("duree_cycle_min") or 60))
                if debut and debut > maintenant:
                    actions.append(_commande(equipement, "power", 0))
                    reports.append({
                        "equipement_id": equipement["id"],
                        "capacite": "power",
                        "valeur": 1,
                        "quand": debut,
                    })
                    continue
            actions.append(_commande(equipement, "power", 0))
        if _capable(equipement, "setpoint") and float(equipement["etat"].get("setpoint", 17)) > 18:
            actions.append(_commande(equipement, "setpoint", 18))
    return actions, reports


def _actions_confort(twin, force: float | None = None):
    actions = []
    for occupant in twin.occupants:
        if occupant.get("probabilite", 0) < 0.45 or not occupant.get("zone_id"):
            continue
        cible = force if force is not None else occupant["temperature_preferee"]
        for equipement in twin.liste():
            if equipement["zone_id"] == occupant["zone_id"] and _capable(equipement, "setpoint"):
                actions.append(_commande(equipement, "setpoint", cible))
    return actions


def _actions_retour(twin):
    actions = []
    for equipement in twin.liste():
        if equipement["zone_id"] in {"entree", "salon"} and _capable(equipement, "brightness"):
            actions.append(_commande(equipement, "power", 1))
            actions.append(_commande(equipement, "brightness", 45))
        if equipement["zone_id"] == "salon" and _capable(equipement, "setpoint"):
            actions.append(_commande(equipement, "setpoint", _cible(twin, "salon")))
        if _capable(equipement, "lock") and float(equipement["etat"].get("lock", 1)) != 0:
            actions.append(_commande(equipement, "lock", 0))
    return actions


def _prochain_demarrage(maintenant: datetime, fin_heure: int, duree_min: int) -> datetime | None:
    fin = maintenant.replace(hour=fin_heure, minute=0, second=0, microsecond=0)
    if fin <= maintenant:
        fin += timedelta(days=1)
    debut = fin - timedelta(minutes=duree_min)
    if debut <= maintenant:
        return None
    return debut
