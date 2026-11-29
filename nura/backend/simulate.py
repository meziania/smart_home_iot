"""Simulation locale du jumeau sur deux heures. Aucune commande n'est envoyée."""

from __future__ import annotations

import json
import time
import urllib.request


_METEO = {"quand": 0.0, "exterieur_c": 18.0, "source": "locale"}


def lire_meteo() -> dict:
    if time.time() - _METEO["quand"] < 1800 and _METEO["quand"]:
        return {"exterieur_c": _METEO["exterieur_c"], "source": _METEO["source"]}
    try:
        url = (
            "https://api.open-meteo.com/v1/forecast?latitude=33.59&longitude=-7.62"
            "&current=temperature_2m"
        )
        with urllib.request.urlopen(url, timeout=1.2) as reponse:
            data = json.load(reponse)
        _METEO["exterieur_c"] = float(data["current"]["temperature_2m"])
        _METEO["source"] = "Casablanca"
    except Exception:
        _METEO["source"] = "locale"
    _METEO["quand"] = time.time()
    return {"exterieur_c": round(_METEO["exterieur_c"], 1), "source": _METEO["source"]}


def derouler(
    equipements: list[dict],
    actions: list[dict],
    exterieur: float,
    pas: int = 8,
    modele: dict | None = None,
    plus_tard: list[dict] | None = None,
    cibles: dict | None = None,
) -> dict:
    gain_consigne = 0.28 if not modele else float(modele["a"])
    gain_exterieur = 0.06 if not modele else float(modele["b"])
    etat = {e["id"]: dict(e["etat"]) for e in equipements}
    fiches = {e["id"]: e for e in equipements}
    for action in actions:
        _appliquer(etat, fiches, action)
    plus_tard = plus_tard or []

    temperature = _temperature(etat)
    if temperature is None:
        temperature = 21.0
    kwh = 0.0
    fenetre: list[float] = []
    pic = 0.0
    somme_ecart = 0.0
    n_ecart = 0
    parts: dict[str, float] = {}
    courbe = [{"minute": 0, "temperature": round(temperature, 1), "kwh": 0.0}]
    for index in range(pas):
        for action in plus_tard:
            if int(action["pas"]) == index:
                _appliquer(etat, fiches, action)
        for fiche in equipements:
            courant = etat[fiche["id"]]
            if "temperature" not in courant and "setpoint" not in courant:
                continue
            consigne = float(courant.get("setpoint", exterieur))
            ambiance = float(courant.get("temperature", temperature))
            zone = (modele or {}).get("zones", {}).get(fiche["zone_id"]) or {}
            gain_piece = float(zone.get("a", gain_consigne))
            gain_dehors = float(zone.get("b", gain_exterieur))
            ambiance += (consigne - ambiance) * gain_piece + (exterieur - ambiance) * gain_dehors
            courant["temperature"] = ambiance
            _ajuster_puissance(fiche, courant)
            if cibles and fiche["zone_id"] in cibles:
                somme_ecart += abs(ambiance - float(cibles[fiche["zone_id"]]))
                n_ecart += 1
        temperature = _temperature(etat) or temperature
        puissance = sum(float(etat[e["id"]].get("power_w", 0) or 0) for e in equipements)
        pas_kwh = puissance / 1000 * 0.25
        kwh += pas_kwh
        for fiche in equipements:
            parts[fiche["id"]] = parts.get(fiche["id"], 0.0) + float(etat[fiche["id"]].get("power_w", 0) or 0) / 1000 * 0.25
        fenetre.append(pas_kwh)
        if len(fenetre) > 8:
            fenetre.pop(0)
        pic = max(pic, sum(fenetre))
        courbe.append({
            "minute": (index + 1) * 15,
            "temperature": round(temperature, 1),
            "kwh": round(kwh, 2),
        })
    return {
        "courbe": courbe,
        "kwh": round(kwh, 2),
        "temperature": round(temperature, 1),
        "pic_2h": round(pic, 2),
        "ecart": round(somme_ecart / n_ecart, 2) if n_ecart else 0.0,
        "inconfort_ch": round(somme_ecart * 0.25, 2),
        "par_appareil": {cle: round(valeur, 3) for cle, valeur in parts.items() if valeur > 0.001},
    }


def _appliquer(etat: dict, fiches: dict, action: dict) -> None:
    courant = etat.get(action["equipement_id"])
    if courant is None:
        return
    courant[action["capacite"]] = float(action["valeur"])
    _ajuster_puissance(fiches[action["equipement_id"]], courant)


def _temperature(etat: dict) -> float | None:
    salon = etat.get("salon-climatisation")
    if salon and "temperature" in salon:
        return float(salon["temperature"])
    for courant in etat.values():
        if "temperature" in courant:
            return float(courant["temperature"])
    return None


def _ajuster_puissance(fiche: dict, courant: dict) -> None:
    if "setpoint" in courant and "temperature" in courant:
        ecart = abs(float(courant["setpoint"]) - float(courant["temperature"]))
        courant["power_w"] = round(min(900, 35 + ecart * 70), 1)
        return
    if "power" in courant and float(courant.get("power", 0)) == 0:
        courant["power_w"] = 0
        return
    if "brightness" in courant and "power" in courant:
        courant["power_w"] = round(float(fiche.get("nominal_w", 10)) * float(courant.get("brightness", 0)) / 100, 1)
        return
    if "power" in courant and float(courant.get("power", 0)) == 1:
        courant["power_w"] = float(fiche.get("nominal_w", courant.get("power_w", 0)) or 0)
