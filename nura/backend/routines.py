"""Habitudes probabilistes : semaine contre weekend, heure moyenne et écart."""

from __future__ import annotations

import statistics
import uuid
from collections import defaultdict
from datetime import date


def datetime_weekday(jour: str) -> int:
    annee, mois, jour_mois = [int(partie) for partie in jour.split("-")]
    return date(annee, mois, jour_mois).weekday()


class ApprenantRoutines:
    def __init__(self, memoire, twin):
        self.memoire = memoire
        self.twin = twin

    def proposer(self) -> list[dict]:
        self.memoire.oublier_proposees()
        creees = []
        for weekend, lignes in self._separees().items():
            for routine in self._groupes(weekend, lignes):
                if self.memoire.routine_par_signature(routine["signature"]):
                    continue
                creees.append(self.memoire.sauver_routine(routine))
        return creees

    def resume(self) -> dict:
        separees = self._separees()
        return {
            "semaine": self._resume_bloc(False, separees[False]),
            "weekend": self._resume_bloc(True, separees[True]),
        }

    def _separees(self) -> dict[bool, list[dict]]:
        blocs = {False: [], True: []}
        for observation in self.memoire.observations():
            blocs[datetime_weekday(observation["jour"]) >= 5].append(observation)
        return blocs

    def _groupes(self, weekend: bool, lignes: list[dict]) -> list[dict]:
        if not lignes:
            return []
        paquets: dict[tuple, list[dict]] = defaultdict(list)
        for ligne in lignes:
            paquets[(ligne["equipement_id"], ligne["capacite"], ligne["valeur"])].append(ligne)
        centres = []
        for cle, items in paquets.items():
            minutes = [item["heure"] * 60 + item["minute"] for item in items]
            if len({item["jour"] for item in items}) < 2:
                continue
            moyenne = statistics.mean(minutes)
            ecart = statistics.pstdev(minutes) if len(minutes) > 1 else 0
            centres.append((moyenne, ecart, cle, items))
        centres.sort()
        regroupes: list[list] = []
        for centre in centres:
            if regroupes and abs(centre[0] - regroupes[-1][0][0]) <= 30:
                regroupes[-1].append(centre)
            else:
                regroupes.append([centre])
        routines = []
        for bloc in regroupes:
            moyenne = statistics.mean(item[0] for item in bloc)
            ecart = max(item[1] for item in bloc)
            jours = {obs["jour"] for item in bloc for obs in item[3]}
            confiance = round(min(0.95, (len(jours) / 5) * max(0.45, 1 - ecart / 60)), 2)
            heure, minute = divmod(int(round(moyenne)), 60)
            actions = []
            for _, _, cle, _ in bloc:
                actions.append({"equipement_id": cle[0], "capacite": cle[1], "valeur": cle[2]})
            nom = "Weekend" if weekend else "Semaine"
            routines.append({
                "id": uuid.uuid4().hex[:12],
                "libelle": f"{nom} vers {heure:02d}:{minute:02d} ± {int(round(ecart))} min — {self._detail(actions)}",
                "recurrence": "weekend" if weekend else "jour de semaine",
                "confiance": confiance,
                "statut": "proposee",
                "heure": heure % 24,
                "minute": minute,
                "signature": f"{'we' if weekend else 'sem'}:{heure:02d}:{minute:02d}:" + ",".join(
                    f"{a['equipement_id']}:{a['capacite']}:{a['valeur']}" for a in actions
                ),
                "actions": actions,
            })
        return routines

    def _resume_bloc(self, weekend: bool, lignes: list[dict]) -> dict:
        jours = {ligne["jour"] for ligne in lignes}
        if len(jours) < 2:
            return {
                "confiance": 0.15,
                "message": "Pas assez de jours pour une habitude de weekend." if weekend else "Habitude de semaine encore mince.",
            }
        minutes = [ligne["heure"] * 60 + ligne["minute"] for ligne in lignes]
        ecart = statistics.pstdev(minutes) if len(minutes) > 1 else 0
        confiance = round(min(0.95, (len(jours) / 5) * max(0.45, 1 - ecart / 60)), 2)
        return {
            "confiance": confiance,
            "jours": len(jours),
            "ecart_min": round(ecart),
            "message": f"{'Weekend' if weekend else 'Semaine'} : {len(jours)} jours, écart {round(ecart)} min.",
        }

    def _detail(self, actions: list[dict]) -> str:
        noms = {e["id"]: e["nom"] for e in self.twin.liste()}
        allumages = [
            noms.get(a["equipement_id"], a["equipement_id"])
            for a in actions if a["capacite"] == "power" and a["valeur"] == 1
        ]
        if allumages:
            return "allumer " + ", ".join(allumages)
        if any(a["capacite"] == "lock" and a["valeur"] == 1 for a in actions):
            return "quitter la maison"
        return "reproduire la séquence"
