"""Prévision : énergie par appareil, météo, et courbe simulée sur deux heures."""

from __future__ import annotations

from simulate import derouler, lire_meteo


class Previsionneur:
    def __init__(self, memoire, twin):
        self.memoire = memoire
        self.twin = twin

    def estimer(self) -> dict:
        meteo = lire_meteo()
        equipements = self.twin.liste()
        futur = derouler(equipements, [], meteo["exterieur_c"])
        temperature = self.twin.temperature_salon()
        deja = float(self.twin.maison["deja_kwh"])
        budget = float(self.twin.maison["budget_kwh"])
        jour = round(deja + futur["kwh"], 2)
        appareils = []
        for equipement in equipements:
            watts = float(equipement["etat"].get("power_w", 0) or 0)
            if watts <= 0:
                continue
            appareils.append({
                "id": equipement["id"],
                "nom": equipement["nom"],
                "watts": round(watts, 1),
                "kwh_2h": round(watts / 1000 * 2, 2),
                "reportable": equipement["deferrable"],
                "fin_avant_heure": equipement.get("fin_avant_heure"),
            })
        appareils.sort(key=lambda item: item["watts"], reverse=True)
        presents = [
            o["nom"] for o in self.twin.occupants
            if o.get("probabilite", 0) >= 0.45 and o.get("zone_id")
        ]
        from thermique import identifier_zones
        return {
            "horizon_minutes": 120,
            "temperature_actuelle": None if temperature is None else round(temperature, 1),
            "temperature_estimee": futur["temperature"],
            "puissance_w": self.twin.puissance_totale(),
            "energie_kwh_2h": futur["kwh"],
            "energie_jour_kwh": jour,
            "budget_kwh": budget,
            "deja_kwh": deja,
            "depasse": jour > budget,
            "meteo": meteo,
            "courbe": futur["courbe"],
            "appareils": appareils,
            "presents": presents,
            "modele": identifier_zones(),
        }
