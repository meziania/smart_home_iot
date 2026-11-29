"""Garde de contraintes. Elle n'organise pas la journée : elle interdit ou elle force."""

from __future__ import annotations


class GardeContraintes:
    def actives(self, twin) -> list[dict]:
        contraintes = []
        for equipement in twin.liste():
            if float(equipement["etat"].get("leak", 0) or 0) >= 1:
                contraintes.append({
                    "type": "fuite_eau",
                    "gravite": "critique",
                    "active": True,
                    "zone_id": equipement["zone_id"],
                    "equipement": equipement["nom"],
                })
            if float(equipement["etat"].get("smoke", 0) or 0) >= 1:
                contraintes.append({
                    "type": "fumee",
                    "gravite": "critique",
                    "active": True,
                    "zone_id": equipement["zone_id"],
                    "equipement": equipement["nom"],
                })
        return contraintes

    def heures_calmes(self, plage: str, heure: int, minute: int) -> bool:
        try:
            debut, fin = plage.split("-")
            h1, m1 = [int(x) for x in debut.split(":")]
            h2, m2 = [int(x) for x in fin.split(":")]
        except ValueError:
            return False
        courant = heure * 60 + minute
        a = h1 * 60 + m1
        b = h2 * 60 + m2
        if a == b:
            return False
        if a < b:
            return a <= courant < b
        return courant >= a or courant < b
