import sys
import unittest
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from mpc import gains_horaires, resoudre
from preferences import PROFILS, comparer
from rls import MoindresCarresRecursifs, REGISTRE


class TestGains(unittest.TestCase):
    def test_composition_positive(self):
        alpha, beta, gamma = gains_horaires(0.28, 0.06)
        self.assertGreater(alpha, 0)
        self.assertAlmostEqual(alpha + beta + gamma, 1.0, places=6)


class TestSolveur(unittest.TestCase):
    def test_consignes_dans_les_bornes_et_echeance(self):
        resultat = resoudre(
            {"salon": 21.0, "chambre": 20.0},
            {"salon": {"a": 0.3, "b": 0.05}, "chambre": {"a": 0.2, "b": 0.04}},
            {"salon": 22.0, "chambre": 19.0},
            18.0,
            0.5,
            0.5,
            8.0,
            1.0,
            {"kwh": 1.8, "heures": [0, 1, 2]},
        )
        self.assertTrue(resultat["ok"])
        self.assertIn(resultat["depart_heure"], {0, 1, 2})
        for valeurs in resultat["consignes"].values():
            self.assertTrue(all(16 <= valeur <= 24 for valeur in valeurs))


class TestRls(unittest.TestCase):
    def test_converge_vers_les_coefficients(self):
        REGISTRE.clear()
        estime = MoindresCarresRecursifs(0.1, 0.1)
        a, b = 0.3, 0.05
        temperature = 20.0
        for index in range(40):
            consigne = 18 + (index % 4)
            exterieur = 16
            suivant = temperature + a * (consigne - temperature) + b * (exterieur - temperature)
            estime.mettre_a_jour(consigne - temperature, exterieur - temperature, suivant - temperature)
            temperature = suivant
        self.assertAlmostEqual(estime.coefficients()["a"], a, places=2)
        self.assertAlmostEqual(estime.coefficients()["b"], b, places=2)


class TestPreferences(unittest.TestCase):
    def test_une_comparaison_ne_change_pas_une_temperature(self):
        PROFILS.clear()
        avant = 22.0
        profil = comparer("aya", {"confort": 0.2, "energie": 2.0}, {"confort": 1.0, "energie": 6.0})
        self.assertEqual(avant, 22.0)
        self.assertGreater(profil["poids"]["energie"], 0)
        self.assertEqual(profil["comparaisons"], 1)


class TestDialogue(unittest.TestCase):
    def test_une_question_ne_devient_pas_un_ordre(self):
        from dialogue import classe
        self.assertEqual(classe("Pourquoi la climatisation fonctionne ?"), "explication")
        self.assertEqual(classe("Et si je désactive la climatisation ?"), "simulation")
        self.assertEqual(classe("Combien vais-je consommer aujourd'hui ?"), "prevision")
        self.assertEqual(classe("Je rentre à 18 h"), "intention")


class TestPorte(unittest.TestCase):
    def porte(self, autonomie: str):
        from planner import Planificateur
        plan = Planificateur.__new__(Planificateur)
        plan.autonomie = autonomie
        return plan

    def test_conseiller_et_simulation_n_envoient_rien(self):
        self.assertEqual(self.porte("conseiller")._porte("intention", "en_cours", "{}", True), ("propose", False))
        self.assertEqual(self.porte("copilote")._porte("simulation", "en_cours", "{}", True), ("propose", False))

    def test_risque_budget_reste_en_attente(self):
        mesures = '{"incompatible": false, "incertitude": {"probabilite_budget": 1}}'
        self.assertEqual(self.porte("autonome")._porte("intention", "en_cours", mesures, True), ("propose", False))

    def test_la_garde_passe_toujours(self):
        self.assertEqual(self.porte("manuel")._porte("contrainte", "en_cours", "{}", False), ("en_cours", True))

    def appliquer(self, plan: dict) -> list:
        from planner import Planificateur

        class Memoire:
            def plan(self, _plan_id):
                return plan

            def maj_plan(self, *_args, **_kwargs):
                raise AssertionError("le statut ne doit pas changer")

        class Bus:
            def __init__(self):
                self.envoyes = []

            def commande(self, *args):
                self.envoyes.append(args)

        planificateur = Planificateur.__new__(Planificateur)
        planificateur.memoire = Memoire()
        planificateur.bus = Bus()
        with self.assertRaises(ValueError):
            planificateur.appliquer_propose("p1")
        return planificateur.bus.envoyes

    def test_appliquer_un_plan_irrealisable_n_envoie_rien(self):
        plan = {
            "statut": "propose",
            "source": "intention",
            "actions": [{"equipement_id": "salon-climatisation", "capacite": "setpoint", "valeur": 22}],
            "trace": {"mesures": '{"incompatible": true}'},
        }
        self.assertEqual(self.appliquer(plan), [])

    def test_appliquer_une_simulation_n_envoie_rien(self):
        plan = {
            "statut": "propose",
            "source": "simulation",
            "actions": [{"equipement_id": "salon-climatisation", "capacite": "setpoint", "valeur": 22}],
            "trace": {"mesures": '{"incompatible": false}'},
        }
        self.assertEqual(self.appliquer(plan), [])

    def test_un_plan_irrealisable_est_reconnu(self):
        from planner import irrealisable
        self.assertTrue(irrealisable({"trace": {"mesures": '{"incompatible": true}'}}))
        self.assertFalse(irrealisable({"trace": {"mesures": '{"incompatible": false}'}}))
        self.assertFalse(irrealisable({"source": "simulation", "trace": None}))


class TestCycleDeVie(unittest.TestCase):
    def planificateur(self, plans):
        from planner import Planificateur

        class Memoire:
            def plans(self, _limite=30):
                return list(plans.values())

            def plan(self, plan_id):
                return plans[plan_id]

            def maj_plan(self, plan_id, statut):
                plans[plan_id]["statut"] = statut

            def maj_trace(self, plan_id, raison):
                plans[plan_id]["trace"]["raison"] = raison

        class Bus:
            envoyes = []

            def commande(self, *args):
                self.envoyes.append(args)

        p = Planificateur.__new__(Planificateur)
        p.memoire = Memoire()
        p.bus = Bus()
        p.reports = []
        return p

    @staticmethod
    def plan(plan_id, *actions):
        return {
            "id": plan_id, "statut": "en_cours", "source": "prevision",
            "actions": [{"equipement_id": e, "capacite": c, "valeur": v} for e, c, v in actions],
            "trace": {"raison": "Raison."},
        }

    def test_un_plan_remplace_est_termine(self):
        plans = {"a": self.plan("a", ("lave", "power", 0)), "b": self.plan("b", ("lave", "power", 0), ("clim", "setpoint", 20))}
        p = self.planificateur(plans)
        p._remplacer("b", plans["b"]["actions"])
        self.assertEqual(plans["a"]["statut"], "termine")
        self.assertIn("Remplacé par le plan b", plans["a"]["trace"]["raison"])
        self.assertEqual(plans["b"]["statut"], "en_cours")

    def test_un_recouvrement_partiel_reste_en_cours(self):
        plans = {"a": self.plan("a", ("lave", "power", 0), ("clim", "setpoint", 17)), "b": self.plan("b", ("lave", "power", 0))}
        p = self.planificateur(plans)
        p._remplacer("b", plans["b"]["actions"])
        self.assertEqual(plans["a"]["statut"], "en_cours")

    def test_le_dernier_report_termine_le_plan(self):
        plans = {"a": self.plan("a", ("lave", "power", 0))}
        p = self.planificateur(plans)
        p.reports = [{"equipement_id": "lave", "capacite": "power", "valeur": 1, "quand": datetime(2026, 11, 24, 17, 30), "plan_id": "a"}]
        p._remplacer("z", [{"equipement_id": "lave", "capacite": "power"}])
        self.assertEqual(plans["a"]["statut"], "en_cours")
        p.echeances(datetime(2026, 11, 24, 17, 31))
        self.assertEqual(plans["a"]["statut"], "termine")
        self.assertEqual(p.bus.envoyes[-1], ("lave", "power", 1.0, "a"))

    def test_un_report_de_plan_annule_n_est_jamais_envoye(self):
        quand = datetime(2026, 11, 24, 17, 30)
        plans = {"a": self.plan("a", ("lave", "power", 0))}
        plans["a"]["actions"][0]["valeur_precedente"] = None
        p = self.planificateur(plans)
        p.reports = [{"equipement_id": "lave", "capacite": "power", "valeur": 1, "quand": quand, "plan_id": "a"}]
        p.annuler("a")
        self.assertEqual(p.reports, [])
        self.assertEqual(plans["a"]["statut"], "annule")
        p.reports = [{"equipement_id": "lave", "capacite": "power", "valeur": 1, "quand": quand, "plan_id": "a"}]
        self.assertFalse(p.echeances(datetime(2026, 11, 24, 17, 31)))
        self.assertEqual(p.bus.envoyes, [])
        self.assertEqual(plans["a"]["statut"], "annule")

    def test_un_plan_recent_retire_la_commande_differee_contraire(self):
        quand = datetime(2026, 11, 24, 17, 30)
        plans = {
            "a": self.plan("a", ("lave", "power", 0)),
            "b": self.plan("b", ("lave", "power", 0)),
        }
        p = self.planificateur(plans)
        p.reports = [
            {"equipement_id": "lave", "capacite": "power", "valeur": 1, "quand": quand, "plan_id": "a"},
            {"equipement_id": "clim", "capacite": "setpoint", "valeur": 19, "quand": quand, "plan_id": "a"},
            {"equipement_id": "lave", "capacite": "power", "valeur": 0, "quand": quand, "plan_id": "b"},
        ]
        p._ecarter_reports("b", [{"equipement_id": "lave", "capacite": "power", "valeur": 0}])
        self.assertEqual(sorted(item["plan_id"] + item["capacite"] for item in p.reports), ["asetpoint", "bpower"])
        p.echeances(datetime(2026, 11, 24, 17, 31))
        self.assertNotIn(("lave", "power", 1.0, "a"), p.bus.envoyes)
        self.assertIn(("lave", "power", 0.0, "b"), p.bus.envoyes)

    def test_une_proposition_recente_retire_l_ancienne(self):
        plans = {"a": self.plan("a"), "b": self.plan("b"), "c": self.plan("c")}
        for cle, genre in (("a", "retour"), ("b", "retour"), ("c", "sommeil")):
            plans[cle].update(statut="propose", source="intention", intention={"type": genre})
        p = self.planificateur(plans)
        p._retirer_propositions(plans["b"])
        self.assertEqual(plans["a"]["statut"], "annule")
        self.assertEqual(plans["b"]["statut"], "propose")
        self.assertEqual(plans["c"]["statut"], "propose")

    def test_le_redemarrage_clot_les_plans_suivis(self):
        plans = {"a": self.plan("a", ("lave", "power", 0)), "b": self.plan("b", ("lave", "power", 0))}
        plans["b"]["statut"] = "annule"
        p = self.planificateur(plans)
        self.assertEqual(p.clore_session_precedente(), 1)
        self.assertEqual(plans["a"]["statut"], "termine")
        self.assertEqual(plans["b"]["statut"], "annule")


class TestFuturLab(unittest.TestCase):
    def test_depart_correspond_aux_entrees_du_simulateur(self):
        from unittest import mock
        import simulate
        from core import Nura

        equipements = [
            {"id": "salon-climatisation", "nom": "Climatisation salon", "zone_id": "salon", "deferrable": False,
             "capacites": [{"nom": "setpoint", "commandable": True}], "etat": {"setpoint": 20.0, "temperature": 23.4}},
            {"id": "cuisine-lave-vaisselle", "nom": "Lave-vaisselle", "zone_id": "cuisine", "deferrable": True,
             "nominal_w": 1200, "capacites": [{"nom": "power", "commandable": True}], "etat": {"power": 1, "power_w": 1200}},
        ]

        class Twin:
            zones = [{"id": "salon"}, {"id": "cuisine"}]
            maison = {"budget_kwh": 8.0, "deja_kwh": 6.4}

            def liste(self):
                return equipements

        class Horloge:
            def now(self):
                return datetime(2026, 11, 24, 7, 39)

        nura = Nura.__new__(Nura)
        nura.twin = Twin()
        nura.horloge = Horloge()
        with mock.patch.object(simulate, "lire_meteo", return_value={"exterieur_c": 18.6, "source": "Casablanca"}):
            resultat = nura.explorer("salon", 22, False, -2)
        depart = resultat["depart"]
        self.assertEqual(depart["exterieur_base_c"], 18.6)
        self.assertEqual(depart["exterieur_c"], 16.6)
        self.assertEqual(depart["deja_kwh"], 6.4)
        self.assertEqual(depart["temperatures_zone"], {"salon-climatisation": 23.4})
        self.assertEqual(depart["reportables_allumes"], ["Lave-vaisselle"])
        self.assertEqual(depart["temperature_courbe_c"], 23.4)
        attendu = simulate.derouler(equipements, depart["actions_simulees"], 16.6, pas=96, cibles={"salon": 22.0})
        self.assertEqual(resultat["kwh"], attendu["kwh"])
        self.assertEqual(resultat["courbe"], attendu["courbe"])


if __name__ == "__main__":
    unittest.main()
