"""Jumeau numérique : projection courante de la maison."""

from __future__ import annotations

import copy

from catalog import DEVICES


class Jumeau:
    def __init__(self):
        self.maison: dict = {}
        self.zones: list[dict] = []
        self.occupants: list[dict] = []
        self.equipements: dict[str, dict] = {}
        self.vus: set[str] = set()

    def charger_structure(self, maison: dict, zones: list[dict], occupants: list[dict], equipements: list[dict]) -> None:
        self.maison = maison
        self.zones = zones
        self.occupants = occupants
        connus = {d["id"]: d for d in DEVICES}
        for equipement in equipements:
            courant = self.equipements.get(equipement["id"])
            etat = {} if courant is None else courant["etat"]
            if not etat and equipement["id"] in connus:
                etat = copy.deepcopy(connus[equipement["id"]]["etat"])
            joignable = False if courant is None else courant["joignable"]
            self.equipements[equipement["id"]] = {**equipement, "etat": etat, "joignable": joignable}

    def ajouter(self, equipement: dict, etat: dict) -> None:
        self.equipements[equipement["id"]] = {**equipement, "etat": etat, "joignable": False}

    def appliquer_telemetrie(self, equipement_id: str, etat: dict, joignable: bool = True) -> bool:
        equipement = self.equipements.get(equipement_id)
        if equipement is None:
            return False
        equipement["etat"] = {**equipement["etat"], **etat}
        equipement["joignable"] = joignable
        self.vus.add(equipement_id)
        self._aligner_presences()
        return True

    def _aligner_presences(self) -> None:
        for equipement in self.equipements.values():
            if not equipement.get("miroir_presence"):
                continue
            present = any(o["zone_id"] == equipement["zone_id"] for o in self.occupants)
            equipement["etat"]["presence"] = 1 if present else 0
            equipement["joignable"] = True
            self.vus.add(equipement["id"])

    @property
    def pret(self) -> bool:
        if not self.equipements:
            return False
        return all(equipement["joignable"] or equipement.get("miroir_presence") for equipement in self.equipements.values())

    def par_id(self, equipement_id: str) -> dict:
        return self.equipements[equipement_id]

    def liste(self) -> list[dict]:
        return list(self.equipements.values())

    def obtenir_contexte(self) -> dict:
        return {
            "maison": self.maison["nom"],
            "zones": [
                {
                    "id": zone["id"],
                    "nom": zone["nom"],
                    "occupants": [o["nom"] for o in self.occupants if o["zone_id"] == zone["id"]],
                    "equipements": [e["nom"] for e in self.equipements.values() if e["zone_id"] == zone["id"]],
                }
                for zone in self.zones
            ],
        }

    def a_capacite(self, equipement: dict, nom: str, commandable: bool | None = None) -> bool:
        for cap in equipement["capacites"]:
            if cap["nom"] != nom:
                continue
            if commandable is None or cap["commandable"] == commandable:
                return True
        return False

    def puissance_totale(self) -> float:
        return round(sum(float(e["etat"].get("power_w", 0) or 0) for e in self.equipements.values()), 1)

    def temperature_salon(self) -> float | None:
        climatisation = self.equipements.get("salon-climatisation")
        if climatisation is None:
            for equipement in self.equipements.values():
                if "temperature" in equipement["etat"]:
                    return float(equipement["etat"]["temperature"])
            return None
        valeur = climatisation["etat"].get("temperature")
        return None if valeur is None else float(valeur)
