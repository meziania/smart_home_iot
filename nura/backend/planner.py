"""Planificateur. Seul producteur d'actions. Il commande des capacités, pas des noms d'appareils."""

from __future__ import annotations

import json
import uuid
from datetime import datetime

from moteur import _prochain_demarrage, choisir

JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
LIBELLES = {
    "absence": "Absence",
    "sommeil": "Sommeil",
    "soiree": "Soirée",
    "economiser": "Économiser",
    "confort": "Confort",
}
ECO = 17.0


def irrealisable(plan: dict) -> bool:
    mesures = ((plan.get("trace") or {}).get("mesures") or "")
    if not isinstance(mesures, str) or not mesures.startswith("{"):
        return False
    try:
        return bool(json.loads(mesures).get("incompatible"))
    except json.JSONDecodeError:
        return False


class Planificateur:
    def __init__(self, memoire, twin, bus, garde):
        self.memoire = memoire
        self.twin = twin
        self.bus = bus
        self.garde = garde
        self.latch = False
        self.reports: list[dict] = []
        self.autonomie = "copilote"

    def composer(self, intention: dict, maintenant: datetime) -> dict:
        critiques = self.garde.actives(self.twin)
        if critiques:
            plan = self.appliquer_garde(critiques, maintenant)
            if plan:
                return plan
        if intention["type"] in {"confort", "soiree"} and self._conflit("salon"):
            if intention["type"] == "confort":
                return self._confort(intention, maintenant)
            return self._soiree(intention, maintenant)
        decision = choisir(self.twin, self.garde, intention, maintenant)
        source = "simulation" if intention.get("simulation") else "intention"
        plan = self._creer(
            decision["actions"],
            decision["raison"],
            source,
            decision["statut"],
            maintenant,
            intention["id"],
            mesures=json.dumps(decision["mesures"], ensure_ascii=False),
            envoyer=decision["statut"] == "en_cours",
        )
        if plan["statut"] == "en_cours" and decision["reports"]:
            nouveaux = [{**item, "plan_id": plan["id"]} for item in decision["reports"]]
            self._ecarter_reports(plan["id"], nouveaux)
            self.reports.extend(nouveaux)
        return plan

    def echeances(self, maintenant: datetime) -> bool:
        dues = [item for item in self.reports if item["quand"] <= maintenant]
        self.reports = [item for item in self.reports if item["quand"] > maintenant]
        envoyes = []
        for item in dues:
            if not self._report_suivi(item):
                continue
            self.bus.commande(item["equipement_id"], item["capacite"], float(item["valeur"]), item.get("plan_id") or "report")
            envoyes.append(item)
        attendus = {item.get("plan_id") for item in self.reports}
        for plan_id in {item.get("plan_id") for item in envoyes} - attendus - {None}:
            self._clore(plan_id, f"Dernière commande différée envoyée à {maintenant:%H:%M}.")
        return bool(envoyes)

    def _report_suivi(self, item: dict) -> bool:
        plan_id = item.get("plan_id")
        if not plan_id:
            return True
        try:
            plan = self.memoire.plan(plan_id)
        except KeyError:
            return False
        return plan.get("statut") == "en_cours"

    def _oublier_reports(self, plan_id: str) -> None:
        self.reports = [item for item in self.reports if item.get("plan_id") != plan_id]

    def _ecarter_reports(self, plan_id: str, actions: list[dict]) -> None:
        """Le plan le plus récent garde la main sur une capacité. L'ancienne commande différée ne part plus."""
        cles = {(action["equipement_id"], action["capacite"]) for action in actions}
        if not cles:
            return
        self.reports = [
            item for item in self.reports
            if item.get("plan_id") == plan_id or (item.get("equipement_id"), item.get("capacite")) not in cles
        ]

    def clore_session_precedente(self) -> int:
        """Au démarrage, les reports en mémoire sont perdus et le banc repart de son état initial."""
        clos = 0
        for plan in self.memoire.plans(80):
            if plan["statut"] == "en_cours":
                self._clore(plan["id"], "Service redémarré : ce plan n'est plus suivi et ses commandes différées sont abandonnées.")
                clos += 1
        return clos

    def _remplacer(self, plan_id: str, actions: list[dict]) -> None:
        commandees = {(a["equipement_id"], a["capacite"]) for a in actions}
        if not commandees:
            return
        for plan in self.memoire.plans(80):
            if plan["id"] == plan_id or plan["statut"] != "en_cours" or not plan["actions"]:
                continue
            if any(item.get("plan_id") == plan["id"] for item in self.reports):
                continue
            if {(a["equipement_id"], a["capacite"]) for a in plan["actions"]} <= commandees:
                self._clore(plan["id"], f"Remplacé par le plan {plan_id}, qui commande les mêmes équipements.")

    def _clore(self, plan_id: str, note: str) -> None:
        plan = self.memoire.plan(plan_id)
        self.memoire.maj_plan(plan_id, statut="termine")
        self.memoire.maj_trace(plan_id, ((plan.get("trace") or {}).get("raison") or "") + " " + note)

    def appliquer_garde(self, contraintes: list[dict] | None = None, maintenant: datetime | None = None) -> dict | None:
        if contraintes is None:
            contraintes = self.garde.actives(self.twin)
        if not contraintes:
            self.latch = False
            return None
        if self.latch:
            return None
        self.latch = True
        maintenant = maintenant or datetime.now()
        annulés = []
        for plan in self.memoire.plans(40):
            if plan["statut"] in {"en_cours", "arbitrage"}:
                self._oublier_reports(plan["id"])
                self.memoire.maj_plan(plan["id"], statut="annule")
                annulés.append(self._nom(plan))
        actions = []
        for equipement in self.twin.liste():
            if self._commandable(equipement, "water_valve") and float(equipement["etat"].get("water_valve", 1)) != 0:
                actions.append(self._brouillon(equipement, "water_valve", 0))
            if self._commandable(equipement, "alert") and float(equipement["etat"].get("alert", 0)) != 1:
                actions.append(self._brouillon(equipement, "alert", 1))
            if (
                self._commandable(equipement, "power")
                and not equipement["essential"]
                and float(equipement["etat"].get("power", 0)) != 0
            ):
                actions.append(self._brouillon(equipement, "power", 0))
        types = " et ".join("fuite d'eau" if c["type"] == "fuite_eau" else "fumée" for c in contraintes)
        raison = f"Contrainte {types}. "
        if annulés:
            raison += "Plan annulé : " + ", ".join(annulés) + ". "
        raison += "Vanne fermée, alerte activée, prises non essentielles coupées."
        return self._creer(actions, raison, "contrainte", "en_cours", maintenant, mesures=self._mesures())

    def appliquer_routine(self, routine: dict, maintenant: datetime) -> dict:
        if self.garde.actives(self.twin):
            plan = self.appliquer_garde(maintenant=maintenant)
            if plan:
                return plan
        actions = []
        for brute in routine["actions"]:
            equipement = self.twin.equipements.get(brute["equipement_id"])
            if equipement is None:
                continue
            actuel = equipement["etat"].get(brute["capacite"])
            if actuel is not None and float(actuel) == float(brute["valeur"]):
                continue
            actions.append(self._brouillon(equipement, brute["capacite"], brute["valeur"]))
        jour = JOURS[maintenant.weekday()]
        raison = (
            f"Routine confirmée « {routine['libelle']} » "
            f"(confiance {round(routine['confiance'] * 100)} %). "
            f"L'horloge du foyer indique {jour} {maintenant:%H:%M}."
        )
        statut = "en_cours"
        if not actions:
            raison += " L'état de la maison est déjà celui de la routine."
            statut = "termine"
        return self._creer(
            actions, raison, "routine", statut, maintenant,
            routine_id=routine["id"], mesures=self._mesures(),
        )

    def appliquer_prevision(self, prevision: dict, maintenant: datetime) -> dict | None:
        if self.garde.actives(self.twin) or not prevision["depasse"]:
            return None
        candidats = [
            e for e in self.twin.liste()
            if e["deferrable"] and self._commandable(e, "power") and float(e["etat"].get("power", 0)) == 1
        ]
        if not candidats:
            return None
        cible = max(candidats, key=lambda e: float(e["etat"].get("power_w", 0) or 0))
        debut = None
        if cible.get("fin_avant_heure"):
            debut = _prochain_demarrage(
                maintenant,
                int(cible["fin_avant_heure"]),
                int(cible.get("duree_cycle_min") or 60),
            )
        if debut:
            attente_h = max(0.25, (debut - maintenant).total_seconds() / 3600)
            evite = round(float(cible["etat"].get("power_w", 0) or 0) / 1000 * min(2, attente_h), 2)
            raison = (
                f"Prévision 2 h : {prevision['energie_jour_kwh']} kWh sur un budget de {prevision['budget_kwh']} kWh. "
                f"{cible['nom']} est reporté à {debut:%H:%M} pour finir avant {int(cible['fin_avant_heure'])} h. "
                f"Énergie évitée estimée : {evite} kWh. "
                f"S'il n'y avait pas de dépassement, il resterait en marche."
            )
        else:
            evite = round(float(cible["etat"].get("power_w", 0) or 0) / 1000 * 2, 2)
            raison = (
                f"Prévision 2 h : {prevision['energie_jour_kwh']} kWh sur un budget de {prevision['budget_kwh']} kWh. "
                f"{cible['nom']} est coupé. Énergie évitée estimée : {evite} kWh. "
                f"Sans ce dépassement, il resterait en marche."
            )
        plan = self._creer(
            [self._brouillon(cible, "power", 0)],
            raison, "prevision", "en_cours", maintenant, mesures=self._mesures(),
        )
        if debut and plan["statut"] == "en_cours":
            self._ecarter_reports(plan["id"], [{"equipement_id": cible["id"], "capacite": "power"}])
            self.reports.append({
                "equipement_id": cible["id"],
                "capacite": "power",
                "valeur": 1,
                "quand": debut,
                "plan_id": plan["id"],
            })
        return plan

    def arbitrer(self, plan_id: str, choix: str) -> dict:
        plan = self.memoire.plan(plan_id)
        if plan["statut"] != "arbitrage":
            raise ValueError("Ce plan n'attend pas d'arbitrage.")
        zone_id = self._zone_du_plan(plan)
        presents = [o for o in self.twin.occupants if o["zone_id"] == zone_id]
        if choix == "compromis":
            if not presents:
                raise ValueError("Personne n'est dans la pièce.")
            cible = round(sum(o["temperature_preferee"] for o in presents) / len(presents), 1)
            qui = "le compromis du foyer"
        else:
            occupant = next((o for o in presents if o["id"] == choix), None)
            if occupant is None:
                raise ValueError("Cet occupant n'est pas dans la pièce concernée.")
            cible = occupant["temperature_preferee"]
            qui = occupant["nom"]
        actions = [
            self._brouillon(e, "setpoint", cible)
            for e in self.twin.liste()
            if e["zone_id"] == zone_id and self._commandable(e, "setpoint")
        ]
        self._numeroter(actions)
        self.memoire.ajouter_actions(plan_id, actions)
        self.memoire.maj_plan(plan_id, statut="en_cours")
        raison = plan["trace"]["raison"] + f" Arbitrage retenu : {qui}, consigne {cible:g} °C."
        self.memoire.maj_trace(plan_id, raison)
        self._ecarter_reports(plan_id, actions)
        self._envoyer(plan_id, actions)
        self._remplacer(plan_id, actions)
        return self.memoire.plan(plan_id)

    def annuler(self, plan_id: str) -> dict:
        plan = self.memoire.plan(plan_id)
        if plan["statut"] not in {"en_cours", "arbitrage", "propose"}:
            raise ValueError("Ce plan n'est plus annulable.")
        if plan["source"] == "contrainte" and self.garde.actives(self.twin):
            raise ValueError("La garde reste active tant que la fuite ou la fumée n'est pas écartée.")
        self._oublier_reports(plan_id)
        if plan["statut"] == "en_cours":
            inverse = []
            for action in reversed(plan["actions"]):
                if action["valeur_precedente"] is None:
                    continue
                inverse.append({
                    "equipement_id": action["equipement_id"],
                    "capacite": action["capacite"],
                    "valeur": action["valeur_precedente"],
                    "valeur_precedente": action["valeur"],
                    "ordre": len(inverse),
                })
            self._envoyer(plan_id, inverse)
        self.memoire.maj_plan(plan_id, statut="annule")
        return self.memoire.plan(plan_id)

    def appliquer_propose(self, plan_id: str) -> dict:
        plan = self.memoire.plan(plan_id)
        if plan["statut"] != "propose":
            raise ValueError("Ce plan n'est pas en attente.")
        if plan.get("source") == "simulation":
            raise ValueError("Une simulation ne s'exécute pas. Aucune commande n'est envoyée.")
        if irrealisable(plan):
            raise ValueError("Ce plan est irréalisable. Revoyez les contraintes avant toute exécution.")
        self._ecarter_reports(plan_id, plan["actions"])
        self._envoyer(plan_id, plan["actions"])
        self.memoire.maj_plan(plan_id, statut="en_cours")
        self._remplacer(plan_id, plan["actions"])
        return self.memoire.plan(plan_id)

    def _absence(self, intention: dict, maintenant: datetime) -> dict:
        actions = []
        maintenus = []
        for equipement in self.twin.liste():
            if self._commandable(equipement, "power"):
                if equipement["essential"]:
                    if float(equipement["etat"].get("power", 0)) == 1:
                        maintenus.append(equipement["nom"])
                    continue
                if float(equipement["etat"].get("power", 0)) != 0:
                    actions.append(self._brouillon(equipement, "power", 0))
            if self._commandable(equipement, "setpoint") and float(equipement["etat"].get("setpoint", ECO)) != ECO:
                actions.append(self._brouillon(equipement, "setpoint", ECO))
            if self._commandable(equipement, "lock") and float(equipement["etat"].get("lock", 0)) != 1:
                actions.append(self._brouillon(equipement, "lock", 1))
        heures = int((intention.get("duree_minutes") or 60) / 60)
        raison = (
            f"Intention « {intention['texte_source']} » : absence de {heures} h. "
            "Les pièces sont quittées : prises non essentielles coupées, chauffage abaissé à 17 °C, serrure verrouillée."
        )
        if maintenus:
            raison += " Équipements essentiels maintenus : " + ", ".join(maintenus) + "."
        return self._creer(actions, raison, "intention", "en_cours", maintenant, intention["id"], mesures=self._mesures())

    def _sommeil(self, intention: dict, maintenant: datetime) -> dict:
        actions = []
        for equipement in self.twin.liste():
            if equipement["zone_id"] != "chambre" and self._commandable(equipement, "power") and not equipement["essential"]:
                if float(equipement["etat"].get("power", 0)) != 0:
                    actions.append(self._brouillon(equipement, "power", 0))
            if equipement["zone_id"] != "chambre" and self._commandable(equipement, "setpoint"):
                if float(equipement["etat"].get("setpoint", ECO)) != ECO:
                    actions.append(self._brouillon(equipement, "setpoint", ECO))
            if self._commandable(equipement, "lock") and float(equipement["etat"].get("lock", 0)) != 1:
                actions.append(self._brouillon(equipement, "lock", 1))
        presents = [o for o in self.twin.occupants if o["zone_id"] == "chambre"]
        cible = round(sum(o["temperature_preferee"] for o in presents) / len(presents), 1) if presents else 19
        for equipement in self.twin.liste():
            if equipement["zone_id"] == "chambre" and self._commandable(equipement, "setpoint"):
                if float(equipement["etat"].get("setpoint", cible)) != cible:
                    actions.append(self._brouillon(equipement, "setpoint", cible))
        raison = (
            f"Intention « {intention['texte_source']} ». "
            f"Lumières éteintes hors de la chambre, consigne chambre {cible:g} °C, serrure verrouillée."
        )
        return self._creer(actions, raison, "intention", "en_cours", maintenant, intention["id"], mesures=self._mesures())

    def _soiree(self, intention: dict, maintenant: datetime) -> dict:
        calme = self.garde.heures_calmes(self.twin.maison["heures_calmes"], maintenant.hour, maintenant.minute)
        luminosite = 30 if calme else 80
        actions = []
        for equipement in self.twin.liste():
            if equipement["zone_id"] != "salon":
                continue
            if self._commandable(equipement, "brightness"):
                actions.append(self._brouillon(equipement, "power", 1))
                actions.append(self._brouillon(equipement, "brightness", luminosite))
        zone = "salon"
        presents = self._conflit(zone)
        if presents and self.twin.maison["regle_arbitrage"] == "demander":
            noms = " et ".join(f"{o['nom']} ({o['temperature_preferee']:g} °C)" for o in presents)
            raison = (
                f"Intention « {intention['texte_source']} ». Lumière du salon réglée. "
                f"{noms} sont dans le salon. Aucune consigne de chauffage n'est envoyée tant que le foyer n'a pas arbitré."
            )
            if calme:
                raison += " Heures calmes : la lumière est limitée."
            return self._creer(
                actions, raison, "intention", "arbitrage", maintenant, intention["id"],
                mesures=self._mesures(zone), envoyer=True,
            )
        cible = self._consigne(zone, presents)
        for equipement in self.twin.liste():
            if equipement["zone_id"] == zone and self._commandable(equipement, "setpoint"):
                actions.append(self._brouillon(equipement, "setpoint", cible))
        raison = f"Intention « {intention['texte_source']} ». Salon éclairé, consigne {cible:g} °C."
        if calme:
            raison += " Heures calmes : la lumière reste basse."
        if presents and self.twin.maison["regle_arbitrage"] == "compromis":
            raison += " La règle du foyer a choisi le compromis."
        return self._creer(actions, raison, "intention", "en_cours", maintenant, intention["id"], mesures=self._mesures())

    def _economiser(self, intention: dict, maintenant: datetime) -> dict:
        actions = []
        coupes = []
        for equipement in self.twin.liste():
            if equipement["deferrable"] and self._commandable(equipement, "power") and float(equipement["etat"].get("power", 0)) != 0:
                actions.append(self._brouillon(equipement, "power", 0))
                coupes.append(equipement["nom"])
            if self._commandable(equipement, "setpoint") and float(equipement["etat"].get("setpoint", ECO)) != ECO:
                actions.append(self._brouillon(equipement, "setpoint", ECO))
        jusqua = intention.get("jusqua_heure")
        raison = "Intention « " + intention["texte_source"] + " ». "
        if jusqua is not None:
            raison += f"Économie tenue jusqu'à {jusqua} h. "
        raison += "Charges reportables coupées"
        if coupes:
            raison += " (" + ", ".join(coupes) + ")"
        raison += " et chauffage abaissé à 17 °C."
        return self._creer(actions, raison, "intention", "en_cours", maintenant, intention["id"], mesures=self._mesures())

    def _confort(self, intention: dict, maintenant: datetime) -> dict:
        zones = []
        for occupant in self.twin.occupants:
            if occupant["zone_id"] and occupant["zone_id"] not in zones:
                zones.append(occupant["zone_id"])
        for zone_id in zones:
            presents = self._conflit(zone_id)
            if presents and self.twin.maison["regle_arbitrage"] == "demander":
                noms = " et ".join(f"{o['nom']} ({o['temperature_preferee']:g} °C)" for o in presents)
                piece = self._nom_zone(zone_id)
                raison = (
                    f"Intention « {intention['texte_source']} ». {noms} sont dans {piece}. "
                    "Aucune consigne n'est envoyée tant que le foyer n'a pas arbitré."
                )
                return self._creer(
                    [], raison, "intention", "arbitrage", maintenant, intention["id"],
                    mesures=self._mesures(zone_id),
                )
        actions = []
        details = []
        for zone_id in zones:
            presents = [o for o in self.twin.occupants if o["zone_id"] == zone_id]
            cible = self._consigne(zone_id, presents if len(presents) >= 2 else [])
            if len(presents) == 1:
                cible = presents[0]["temperature_preferee"]
            for equipement in self.twin.liste():
                if equipement["zone_id"] == zone_id and self._commandable(equipement, "setpoint"):
                    if float(equipement["etat"].get("setpoint", cible)) != float(cible):
                        actions.append(self._brouillon(equipement, "setpoint", cible))
            details.append(f"{self._nom_zone(zone_id)} {cible:g} °C")
        raison = f"Intention « {intention['texte_source']} ». Consigne selon les personnes présentes : " + ", ".join(details) + "."
        if not details:
            raison = f"Intention « {intention['texte_source']} ». Personne n'est détecté dans une pièce : aucune consigne envoyée."
        return self._creer(actions, raison, "intention", "en_cours", maintenant, intention["id"], mesures=self._mesures())

    def _conflit(self, zone_id: str) -> list[dict]:
        presents = [
            o for o in self.twin.occupants
            if o["zone_id"] == zone_id and o.get("probabilite", 1) >= 0.6
        ]
        if len(presents) < 2:
            return []
        preferences = [o["temperature_preferee"] for o in presents]
        if max(preferences) - min(preferences) <= 1:
            return []
        return presents

    def _consigne(self, zone_id: str, presents_en_conflit: list[dict]) -> float:
        presents = presents_en_conflit or [o for o in self.twin.occupants if o["zone_id"] == zone_id]
        if not presents:
            return 20
        if len(presents) == 1:
            return float(presents[0]["temperature_preferee"])
        return round(sum(o["temperature_preferee"] for o in presents) / len(presents), 1)

    def _nom_zone(self, zone_id: str) -> str:
        for zone in self.twin.zones:
            if zone["id"] == zone_id:
                return zone["nom"]
        return zone_id

    def _nom(self, plan: dict) -> str:
        if plan.get("intention"):
            return LIBELLES.get(plan["intention"]["type"], plan["intention"]["type"])
        if plan.get("routine"):
            return plan["routine"]["libelle"]
        return plan["source"]

    def _commandable(self, equipement: dict, capacite: str) -> bool:
        return self.twin.a_capacite(equipement, capacite, commandable=True)

    def _brouillon(self, equipement: dict, capacite: str, valeur: float) -> dict:
        precedente = equipement["etat"].get(capacite)
        return {
            "equipement_id": equipement["id"],
            "capacite": capacite,
            "valeur": float(valeur),
            "valeur_precedente": None if precedente is None else float(precedente),
        }

    def _numeroter(self, actions: list[dict]) -> None:
        for index, action in enumerate(actions):
            action["ordre"] = index

    def _mesures(self, zone_id: str | None = None) -> str:
        temperature = self.twin.temperature_salon()
        texte = f"puissance={self.twin.puissance_totale()}W;temperature={temperature}"
        if zone_id:
            texte += f";zone={zone_id}"
        return texte

    def _zone_du_plan(self, plan: dict) -> str:
        mesures = (plan.get("trace") or {}).get("mesures") or ""
        for morceau in mesures.split(";"):
            if morceau.startswith("zone="):
                return morceau.split("=", 1)[1]
        return "salon"

    def _creer(
        self,
        actions: list[dict],
        raison: str,
        source: str,
        statut: str,
        maintenant: datetime,
        intention_id: str | None = None,
        routine_id: str | None = None,
        mesures: str = "",
        envoyer: bool | None = None,
    ) -> dict:
        self._numeroter(actions)
        statut, envoyer = self._porte(source, statut, mesures, envoyer)
        plan_id = uuid.uuid4().hex[:12]
        self.memoire.sauver_plan(
            {
                "id": plan_id,
                "intention_id": intention_id,
                "routine_id": routine_id,
                "cree_le": maintenant.isoformat(timespec="milliseconds"),
                "statut": statut,
                "source": source,
            },
            actions,
            {"raison": raison, "source": source, "mesures": mesures},
        )
        if (statut == "en_cours") if envoyer is None else envoyer:
            self._ecarter_reports(plan_id, actions)
            self._envoyer(plan_id, actions)
            self._remplacer(plan_id, actions)
        plan = self.memoire.plan(plan_id)
        if source == "intention" and plan.get("intention"):
            self._retirer_propositions(plan)
        return plan

    def _retirer_propositions(self, recent: dict) -> None:
        genre = recent["intention"]["type"]
        for plan in self.memoire.plans(80):
            if plan["id"] == recent["id"] or plan["statut"] != "propose" or plan["source"] != "intention":
                continue
            if (plan.get("intention") or {}).get("type") == genre:
                self.memoire.maj_plan(plan["id"], statut="annule")
                raison = ((plan.get("trace") or {}).get("raison") or "") + f" Remplacée par la proposition {recent['id']}, plus récente."
                self.memoire.maj_trace(plan["id"], raison)

    def _porte(self, source: str, statut: str, mesures: str, envoyer: bool | None) -> tuple[str, bool]:
        if source == "contrainte":
            return statut, True
        sensible = False
        if isinstance(mesures, str) and mesures.startswith("{"):
            try:
                data = json.loads(mesures)
            except json.JSONDecodeError:
                data = {}
            risque = (data.get("incertitude") or {}).get("probabilite_budget")
            sensible = bool(data.get("incompatible")) or (risque is not None and float(risque) >= 0.5)
        if source == "simulation" or self.autonomie in {"manuel", "conseiller"}:
            return "propose", False
        if sensible:
            return "propose", False
        if self.autonomie == "autonome" and statut == "propose":
            return "en_cours", True
        if envoyer is None:
            envoyer = statut == "en_cours"
        return statut, bool(envoyer)

    def _envoyer(self, plan_id: str, actions: list[dict]) -> None:
        for action in actions:
            self.bus.commande(action["equipement_id"], action["capacite"], float(action["valeur"]), plan_id)
            from diagnostic import DIAGNOSTIC
            DIAGNOSTIC.noter_commande(action["equipement_id"], action["capacite"], float(action["valeur"]))
