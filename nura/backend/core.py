"""Composition des couches NURA. L'écran et les équipements ne décident pas."""

from __future__ import annotations

import json
import math
import re
import threading
import time
import unicodedata
import uuid
from datetime import datetime
from pathlib import Path

from bus import Bus
from forecast import Previsionneur
from guard import GardeContraintes
from horloge import Horloge
from parser import ParseurIntention
from planner import Planificateur
from routines import ApprenantRoutines
from store import Memoire
from twin import Jumeau
from catalog import CAPACITES, TOPIC_ROOT
from diagnostic import DIAGNOSTIC
from preferences import etat as etat_preferences
from rls import etat_zones

AXES = ("confort", "energie", "calme")
NOMS_AXES = {"confort": "confort", "energie": "énergie", "calme": "calme"}
PAS_POIDS = 0.06


def ajuster_poids(poids: dict, scores: dict, renforcer: bool) -> dict | None:
    if not scores or any(axe not in scores for axe in AXES):
        return None
    dominant = max(AXES, key=lambda axe: float(scores[axe]))
    if sum(1 for axe in AXES if float(scores[axe]) == float(scores[dominant])) > 1:
        return None
    signe = 1 if renforcer else -1
    suivant = {axe: float(poids.get(axe) or 0) for axe in AXES}
    for axe in AXES:
        if axe == dominant:
            suivant[axe] += signe * PAS_POIDS
        else:
            suivant[axe] -= signe * (PAS_POIDS / 2)
    for _ in range(2):
        for axe in AXES:
            suivant[axe] = min(0.7, max(0.12, suivant[axe]))
        total = sum(suivant.values()) or 1
        suivant = {axe: valeur / total for axe, valeur in suivant.items()}
    arrondi = {axe: round(suivant[axe], 2) for axe in AXES}
    ecart = round(1 - sum(arrondi.values()), 2)
    if ecart:
        arrondi[dominant] = round(arrondi[dominant] + ecart, 2)
    if all(abs(arrondi[axe] - round(float(poids.get(axe) or 0), 2)) < 0.005 for axe in AXES):
        return None
    return arrondi


def _scores_plan(plan: dict) -> dict | None:
    brut = ((plan.get("trace") or {}).get("mesures") or "")
    if not str(brut).startswith("{"):
        return None
    try:
        data = json.loads(brut)
    except json.JSONDecodeError:
        return None
    scores = data.get("scores") or {}
    if any(axe not in scores for axe in AXES):
        return None
    return {axe: float(scores[axe]) for axe in AXES}


class Nura:
    def __init__(self, db_path: Path):
        self.lock = threading.Lock()
        self.memoire = Memoire(db_path)
        self.twin = Jumeau()
        self.horloge = Horloge()
        self.bus = Bus()
        self.garde = GardeContraintes()
        self.parseur = ParseurIntention()
        self.previsionneur = Previsionneur(self.memoire, self.twin)
        self.apprenant = ApprenantRoutines(self.memoire, self.twin)
        self.planificateur = Planificateur(self.memoire, self.twin, self.bus, self.garde)
        self.deja_routines: set[str] = set()
        self.energie_faite = False
        self.energie_depuis: float | None = None
        self._horloge_prev = None
        self._presence_sig = None
        self._puissance = None
        self._dernier_replan = 0.0
        self.autonomie = "copilote"
        self.apprentissage = True
        self.planificateur.autonomie = self.autonomie
        self._recharger()
        self.planificateur.clore_session_precedente()

    def _recharger(self) -> None:
        self.twin.charger_structure(
            self.memoire.maison(),
            self.memoire.zones(),
            self.memoire.occupants(),
            self.memoire.equipements(),
        )
        self.twin._aligner_presences()

    def proposer_routines(self) -> None:
        self.apprenant.proposer()

    def publier_presences(self) -> None:
        self.twin._aligner_presences()
        for equipement in self.twin.liste():
            if equipement.get("miroir_presence"):
                self.bus.publier(
                    f"{TOPIC_ROOT}/devices/{equipement['id']}/telemetry",
                    {"joignable": True, "etat": {"presence": equipement["etat"].get("presence", 0)}},
                )

    def ingerer(self, topic: str, payload: dict) -> bool:
        if topic.endswith("/register"):
            return self.accueillir_materiel(payload)
        if not topic.endswith("/telemetry"):
            return False
        equipement_id = topic.split("/")[-2]
        etat = payload.get("etat", {})
        if not self.twin.appliquer_telemetrie(equipement_id, etat, payload.get("joignable", True)):
            return False
        instant = datetime.now().isoformat(timespec="seconds")
        for grandeur in ("temperature", "power_w", "leak", "smoke"):
            if grandeur in etat:
                self.memoire.ajouter_releve(equipement_id, grandeur, float(etat[grandeur]), instant)
        self.planificateur.appliquer_garde(maintenant=self.horloge.now())
        self._observer_physique(equipement_id)
        return True

    def _observer_physique(self, equipement_id: str) -> None:
        from diagnostic import DIAGNOSTIC
        from rls import observer
        from simulate import lire_meteo
        from thermique import PIECES

        equipement = self.twin.equipements.get(equipement_id)
        if equipement is None:
            return
        etat = equipement["etat"]
        mesure = etat.get("temperature")
        precedente = getattr(self, "_temperatures", {}).get(equipement_id)
        if not hasattr(self, "_temperatures"):
            self._temperatures = {}
        prediction = None
        if mesure is not None and precedente is not None and "setpoint" in etat:
            zone = equipement["zone_id"]
            physique = PIECES.get(zone, {"a": 0.28, "b": 0.06})
            consigne = float(etat.get("setpoint", mesure))
            dehors = lire_meteo()["exterieur_c"]
            prediction = precedente + physique["a"] * (consigne - precedente) + physique["b"] * (dehors - precedente)
            observer(zone, physique["a"], physique["b"], consigne - precedente, dehors - precedente, float(mesure) - precedente)
        DIAGNOSTIC.observer(equipement_id, etat, bool(equipement.get("joignable", True)), prediction, None if mesure is None else float(mesure))
        if mesure is not None:
            self._temperatures[equipement_id] = float(mesure)

    def tick(self) -> bool:
        if not self.twin.pret:
            return False
        if self.energie_depuis is None:
            self.energie_depuis = time.monotonic()
        maintenant = self.horloge.now()
        change = self.planificateur.echeances(maintenant)
        if self._decroitre(maintenant):
            change = True
        if self._reevaluer(maintenant):
            change = True
        for routine in self.memoire.routines():
            if routine["statut"] != "confirmee":
                continue
            cible = routine["heure"] * 60 + routine["minute"]
            courant = maintenant.hour * 60 + maintenant.minute
            if abs(cible - courant) > 12:
                continue
            cle = f"{maintenant.date().isoformat()}:{routine['id']}"
            if cle in self.deja_routines:
                continue
            self.deja_routines.add(cle)
            if not self.garde.actives(self.twin):
                self.planificateur.appliquer_routine(routine, maintenant)
                change = True
        if not self.energie_faite and time.monotonic() - self.energie_depuis < 20:
            prevision = self.previsionneur.estimer()
            if prevision["depasse"]:
                plan = self.planificateur.appliquer_prevision(prevision, maintenant)
                self.energie_faite = True
                change = plan is not None
        elif not self.energie_faite:
            self.energie_faite = True
        return change or self.horloge.mode == "acceleree"

    def declarer_intention(self, texte: str) -> dict:
        compris = self.parseur.comprendre(texte)
        intention = {
            "id": uuid.uuid4().hex[:12],
            "type": compris["type"],
            "debut": self.horloge.now().isoformat(timespec="seconds"),
            "duree_minutes": compris["duree_minutes"],
            "jusqua_heure": compris["jusqua_heure"],
            "texte_source": compris["texte_source"],
            "confiance": compris.get("confiance", 0.5),
            "objectif": compris.get("objectif") or {},
        }
        self.memoire.sauver_intention({
            "id": intention["id"],
            "type": intention["type"],
            "debut": intention["debut"],
            "duree_minutes": intention["duree_minutes"],
            "jusqua_heure": intention["jusqua_heure"],
            "texte_source": intention["texte_source"],
        })
        return self.planificateur.composer(intention, self.horloge.now())

    def definir_autonomie(self, niveau: str) -> str:
        if niveau not in {"manuel", "conseiller", "copilote", "autonome"}:
            raise ValueError("Niveau d'autonomie inconnu.")
        self.autonomie = niveau
        self.planificateur.autonomie = niveau
        return niveau

    def simuler_intention(self, texte: str) -> dict:
        if self.garde.actives(self.twin):
            return {"statut": "bloque", "trace": {"raison": "La garde est active. La simulation n'envoie rien et ne remplace pas l'alerte."}}
        compris = self.parseur.comprendre(texte)
        intention = {
            "id": uuid.uuid4().hex[:12],
            "type": compris["type"],
            "debut": self.horloge.now().isoformat(timespec="seconds"),
            "duree_minutes": compris["duree_minutes"],
            "jusqua_heure": compris["jusqua_heure"],
            "texte_source": compris["texte_source"],
            "confiance": compris.get("confiance", 0.5),
            "objectif": compris.get("objectif") or {},
            "simulation": True,
        }
        self.memoire.sauver_intention({
            "id": intention["id"], "type": intention["type"], "debut": intention["debut"],
            "duree_minutes": intention["duree_minutes"], "jusqua_heure": intention["jusqua_heure"],
            "texte_source": intention["texte_source"],
        })
        return self.planificateur.composer(intention, self.horloge.now())

    def explorer(self, zone_id: str, consigne: float, lave: bool, delta_exterieur: float) -> dict:
        from simulate import derouler, lire_meteo
        if zone_id not in {z["id"] for z in self.twin.zones}:
            raise ValueError("Pièce inconnue.")
        equipements = self.twin.liste()
        actions = []
        for equipement in equipements:
            if equipement["zone_id"] == zone_id and any(c["nom"] == "setpoint" and c["commandable"] for c in equipement["capacites"]):
                actions.append({"equipement_id": equipement["id"], "capacite": "setpoint", "valeur": float(consigne)})
            if equipement.get("deferrable") and not lave and float(equipement["etat"].get("power", 0) or 0) == 1:
                actions.append({"equipement_id": equipement["id"], "capacite": "power", "valeur": 0})
        meteo = lire_meteo()
        dehors = meteo["exterieur_c"] + float(delta_exterieur)
        cibles = {zone_id: float(consigne)}
        budget = float(self.twin.maison["budget_kwh"])
        deja = float(self.twin.maison["deja_kwh"])
        reste = budget - deja
        temperatures = {
            e["id"]: round(float(e["etat"]["temperature"]), 2)
            for e in equipements if e["zone_id"] == zone_id and e["etat"].get("temperature") is not None
        }
        depart = {
            "horloge": self.horloge.now().isoformat(),
            "zone_id": zone_id,
            "budget_kwh": budget,
            "deja_kwh": deja,
            "reste_kwh": round(reste, 2),
            "exterieur_base_c": meteo["exterieur_c"],
            "meteo_source": meteo["source"],
            "delta_exterieur": float(delta_exterieur),
            "exterieur_c": round(dehors, 1),
            "cible_c": float(consigne),
            "temperatures_zone": temperatures,
            "temperature_courbe_c": None,
            "reportables_allumes": [
                e["nom"] for e in equipements
                if e.get("deferrable") and float(e["etat"].get("power", 0) or 0) == 1
            ],
            "actions_simulees": [dict(a) for a in actions],
            "pas": 96,
            "pas_minutes": 15,
        }
        futur = derouler(equipements, actions, dehors, pas=96, cibles=cibles)
        if futur.get("courbe"):
            depart["temperature_courbe_c"] = futur["courbe"][0]["temperature"]
        return {
            "simulation": True,
            "mqtt": False,
            "exterieur_c": round(dehors, 1),
            "kwh": futur["kwh"],
            "inconfort_ch": futur.get("inconfort_ch"),
            "marge_kwh": round(reste - futur["kwh"], 2),
            "respecte_budget": futur["kwh"] <= reste,
            "par_appareil": futur.get("par_appareil", {}),
            "courbe": futur.get("courbe") or [],
            "portee": "Température du salon et kWh cumulés sur 24 h simulées. Ce n'est pas une commande.",
            "depart": depart,
        }

    def repondre(self, texte: str) -> dict:
        from dialogue import classe
        genre = classe(texte)
        if genre == "explication":
            plans = self.memoire.plans(5)
            plan = next((p for p in plans if p.get("trace")), None)
            raison = plan["trace"]["raison"] if plan else "Aucune décision récente à expliquer."
            return {"genre": genre, "texte": raison, "plan": plan}
        if genre == "prevision":
            prevision = self.previsionneur.estimer()
            return {
                "genre": genre,
                "texte": (
                    f"Aujourd'hui, {prevision.get('deja_kwh')} kWh sont comptés et les deux prochaines heures ajoutent {prevision['energie_kwh_2h']} kWh, "
                    f"soit {prevision['energie_jour_kwh']} kWh sur un budget de {prevision['budget_kwh']} kWh. "
                    f"Au-delà de deux heures, la journée n'est pas encore prévue. "
                    f"Météo {prevision['meteo']['source']}, {prevision['meteo']['exterieur_c']} °C."
                ),
                "prevision": prevision,
            }
        if genre == "simulation":
            plan = self.simuler_intention(texte)
            raison = (plan.get("trace") or {}).get("raison") or "Simulation terminée."
            return {"genre": genre, "texte": "Simulation : aucun équipement ne sera modifié. " + raison, "plan": plan}
        if genre == "priorite":
            self.maj_contraintes(None, None, None, {"poids_confort": 0.25, "poids_energie": 0.6, "poids_calme": 0.15})
            return {"genre": genre, "texte": "Priorité énergie pour les prochains plans : confort 0,25, énergie 0,60, calme 0,15. Aucun appareil n'a été commandé."}
        plan = self.declarer_intention(texte)
        raison = (plan.get("trace") or {}).get("raison") or ""
        return {"genre": "intention", "texte": raison, "plan": plan}

    def appliquer_plan_propose(self, plan_id: str) -> dict:
        avant = self.memoire.plan(plan_id)
        self.planificateur.appliquer_propose(plan_id)
        self._restaurer_reports(avant)
        self._apprendre(avant, renforcer=True)
        return self.memoire.plan(plan_id)

    def annuler_plan(self, plan_id: str) -> dict:
        avant = self.memoire.plan(plan_id)
        self.planificateur.annuler(plan_id)
        if avant["source"] in {"intention", "prevision"} and avant["statut"] in {"en_cours", "propose"}:
            self._apprendre(avant, renforcer=False)
        return self.memoire.plan(plan_id)

    def _apprendre(self, plan: dict, renforcer: bool) -> None:
        if not self.apprentissage:
            return
        profils = self._profils(plan, renforcer)
        if not profils:
            return
        raison = ((plan.get("trace") or {}).get("raison") or "") + " " + " ".join(profils)
        self.memoire.maj_trace(plan["id"], raison)

    def _restaurer_reports(self, plan: dict) -> None:
        brut = ((plan.get("trace") or {}).get("mesures") or "")
        if not str(brut).startswith("{"):
            return
        try:
            data = json.loads(brut)
        except json.JSONDecodeError:
            return
        for item in data.get("reports") or []:
            self.planificateur.reports.append({
                "equipement_id": item["equipement_id"],
                "capacite": item["capacite"],
                "valeur": item["valeur"],
                "quand": datetime.fromisoformat(item["quand"]),
                "plan_id": plan["id"],
            })

    def _profils(self, plan: dict, renforcer: bool) -> list[str]:
        from preferences import comparer

        brut = ((plan.get("trace") or {}).get("mesures") or "")
        if not str(brut).startswith("{"):
            return []
        try:
            data = json.loads(brut)
        except json.JSONDecodeError:
            return []
        retenu = {"confort": float(data.get("ecart_c") or 0), "energie": float(data.get("kwh_24h") or 0)}
        reference = data.get("reference") or {}
        inaction = {"confort": 0.0, "energie": float(reference.get("kwh") or retenu["energie"])}
        if renforcer:
            cout_retenu, cout_ecarte = retenu, inaction
            sens = "préfère ce plan à l'inaction"
        else:
            cout_retenu, cout_ecarte = inaction, retenu
            sens = "préfère l'inaction à ce plan"
        lignes = []
        for occupant in self.twin.occupants:
            if occupant.get("probabilite", 0) < 0.45 or not occupant.get("zone_id"):
                continue
            profil = comparer(occupant["id"], cout_retenu, cout_ecarte)
            lignes.append(
                f"{occupant['nom']} {sens} "
                f"(confort {profil['poids']['confort']}, énergie {profil['poids']['energie']}, "
                f"{profil['comparaisons']} comparaisons). Température préférée inchangée."
            )
        return lignes

    def arbitrer(self, plan_id: str, choix: str) -> dict:
        return self.planificateur.arbitrer(plan_id, choix)

    def traiter_routine(self, routine_id: str, statut: str, libelle: str | None, heure: int | None, minute: int | None) -> dict:
        if statut not in {"confirmee", "rejetee", "proposee"}:
            raise ValueError("Statut de routine inconnu.")
        champs: dict = {"statut": statut}
        if libelle:
            champs["libelle"] = libelle
        if heure is not None:
            champs["heure"] = heure
        if minute is not None:
            champs["minute"] = minute
        return self.memoire.maj_routine(routine_id, **champs)

    def definir_preference(self, occupant_id: str, temperature: float) -> float:
        valeur = self.memoire.maj_preference(occupant_id, temperature)
        self.twin.occupants = self.memoire.occupants()
        return valeur

    def definir_apprentissage(self, actif: bool) -> bool:
        self.apprentissage = bool(actif)
        return self.apprentissage

    def definir_presence(self, occupant_id: str, zone_id: str | None) -> None:
        if zone_id is not None and zone_id not in {z["id"] for z in self.twin.zones}:
            raise ValueError("Pièce inconnue.")
        self.memoire.maj_occupant(occupant_id, zone_id)
        self.twin.occupants = self.memoire.occupants()
        self.publier_presences()

    def accueillir_materiel(self, payload: dict) -> bool:
        if payload.get("origine") != "esp32":
            return False
        identifiant = str(payload.get("id") or "")
        if not identifiant or identifiant in self.twin.equipements:
            return False
        zone_id = payload.get("zone_id") or "salon"
        if zone_id not in {z["id"] for z in self.twin.zones}:
            return False
        noms = [
            nom for nom in (payload.get("capacites") or ["power"])
            if nom in CAPACITES and CAPACITES[nom]["commandable"]
        ]
        if not noms:
            return False
        fiche_caps = [{"nom": nom, **CAPACITES[nom]} for nom in noms]
        etat = {nom: 0 for nom in noms}
        if "power" in noms:
            etat["power_w"] = 0
        equipement = self.memoire.ajouter_equipement({
            "id": identifiant,
            "nom": str(payload.get("nom") or "Prise ESP32"),
            "zone_id": zone_id,
            "essential": bool(payload.get("essential", False)),
            "deferrable": bool(payload.get("deferrable", False)),
            "nominal_w": float(payload.get("nominal_w") or 40),
            "capacites": fiche_caps,
        })
        self.twin.ajouter(equipement, etat)
        return True

    def regler_horloge(self, mode: str, iso: str | None) -> dict:
        return self.horloge.regler(mode, iso)

    def injecter(self, equipement_id: str, etat: dict) -> None:
        if equipement_id not in self.twin.equipements:
            raise KeyError(equipement_id)
        self.bus.injecter(equipement_id, etat)

    def maj_contraintes(self, budget_kwh: float | None, regle: str | None, heures: str | None, poids: dict | None = None) -> dict:
        if regle is not None and regle not in {"demander", "compromis"}:
            raise ValueError("Règle d'arbitrage inconnue.")
        if budget_kwh is not None and not (math.isfinite(budget_kwh) and 0 < budget_kwh <= 100):
            raise ValueError("Le budget doit être un nombre de kWh strictement positif, au plus 100.")
        for cle, valeur in (poids or {}).items():
            if valeur is not None and not (math.isfinite(valeur) and 0 <= valeur <= 1):
                raise ValueError(f"{cle} doit être compris entre 0 et 1.")
        champs = {"budget_kwh": budget_kwh, "regle_arbitrage": regle, "heures_calmes": heures}
        if poids:
            champs.update(poids)
        self.memoire.maj_maison(**champs)
        self.twin.maison = self.memoire.maison()
        return self.twin.maison

    def _decroitre(self, maintenant) -> bool:
        if self._horloge_prev is None:
            self._horloge_prev = maintenant
            return False
        minutes = (maintenant - self._horloge_prev).total_seconds() / 60
        self._horloge_prev = maintenant
        if minutes < 1:
            return False
        self.memoire.decroitre_presences(math.exp(-minutes / 90))
        self.twin.occupants = self.memoire.occupants()
        self.publier_presences()
        return True

    def _reevaluer(self, maintenant) -> bool:
        signature = tuple(sorted(
            (o["id"], o.get("zone_id"), round(float(o.get("probabilite", 0)), 1))
            for o in self.twin.occupants
        ))
        puissance = self.twin.puissance_totale()
        if self._presence_sig is None:
            self._presence_sig = signature
            self._puissance = puissance
            return False
        mouvement = signature != self._presence_sig or (self._puissance is not None and puissance - self._puissance > 300)
        self._presence_sig = signature
        self._puissance = puissance
        if not mouvement or time.monotonic() - self._dernier_replan < 25:
            return False
        actifs = [
            plan for plan in self.memoire.plans(10)
            if plan["statut"] == "en_cours" and plan["source"] == "intention" and plan.get("intention")
        ]
        if not actifs:
            return False
        self._dernier_replan = time.monotonic()
        self.planificateur.annuler(actifs[0]["id"])
        self.declarer_intention(actifs[0]["intention"]["texte_source"])
        return True

    def declarer_equipement(self, nom: str, zone_id: str, capacites: list[str], essential: bool, deferrable: bool) -> dict:
        if zone_id not in {z["id"] for z in self.twin.zones}:
            raise ValueError("Pièce inconnue.")
        if not capacites:
            raise ValueError("Déclarez au moins une capacité.")
        for nom_cap in capacites:
            if nom_cap not in CAPACITES:
                raise ValueError(f"Capacité inconnue : {nom_cap}")
        identifiant = self._identifiant(nom)
        fiche_caps = [{"nom": nom_cap, **CAPACITES[nom_cap]} for nom_cap in capacites]
        etat = {nom_cap: 0 for nom_cap in capacites}
        if "power" in capacites:
            etat["power_w"] = 0
        equipement = self.memoire.ajouter_equipement({
            "id": identifiant,
            "nom": nom.strip(),
            "zone_id": zone_id,
            "essential": essential,
            "deferrable": deferrable,
            "nominal_w": 40 if "power" in capacites else 0,
            "capacites": fiche_caps,
        })
        self.twin.ajouter(equipement, etat)
        self.bus.enregistrer_equipement({**equipement, "nominal_w": equipement["nominal_w"], "etat": etat, "capacites": fiche_caps})
        return equipement

    def _identifiant(self, nom: str) -> str:
        normalise = unicodedata.normalize("NFD", nom.strip().lower())
        ascii_nom = "".join(c for c in normalise if unicodedata.category(c) != "Mn")
        base = re.sub(r"[^a-z0-9]+", "-", ascii_nom).strip("-") or "equipement"
        identifiant = base
        index = 2
        while identifiant in self.twin.equipements:
            identifiant = f"{base}-{index}"
            index += 1
        return identifiant

    def snapshot(self) -> dict:
        noms = {e["id"]: e["nom"] for e in self.twin.liste()}
        plans = self.memoire.plans()
        for plan in plans:
            for action in plan["actions"]:
                action["equipement_nom"] = noms.get(action["equipement_id"], action["equipement_id"])
        routines = self.memoire.routines()
        for routine in routines:
            for action in routine["actions"]:
                action["equipement_nom"] = noms.get(action["equipement_id"], action["equipement_id"])
        return {
            "clock": self.horloge.etat(),
            "maison": self.twin.maison,
            "zones": self.twin.zones,
            "occupants": self.twin.occupants,
            "equipements": self.twin.liste(),
            "plans": plans,
            "routines": routines,
            "prevision": self.previsionneur.estimer(),
            "habitudes": self.apprenant.resume(),
            "contraintes": self.garde.actives(self.twin),
            "contexte": self.twin.obtenir_contexte(),
            "autonomie": self.autonomie,
            "apprentissage": self.apprentissage,
            "diagnostic": DIAGNOSTIC.etat(),
            "preferences": etat_preferences(),
            "identification": etat_zones(),
        }
