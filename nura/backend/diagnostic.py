"""Écarts entre le prédit et l'observé, capteurs muets, commandes sans effet."""

from __future__ import annotations


class Diagnosticien:
    def __init__(self) -> None:
        self._attendu: dict[str, dict] = {}
        self.anomalies: list[dict] = []

    def noter_commande(self, equipement_id: str, capacite: str, valeur: float) -> None:
        self._attendu[f"{equipement_id}:{capacite}"] = {"valeur": valeur, "vues": 0}

    def observer(self, equipement_id: str, etat: dict, joignable: bool, prediction: float | None, mesure: float | None) -> None:
        self.anomalies = [item for item in self.anomalies if item["equipement_id"] != equipement_id]
        if not joignable:
            self._ajouter(equipement_id, "deconnecte", "L'équipement ne répond plus.")
            return
        if prediction is not None and mesure is not None and abs(prediction - mesure) > 1.2:
            self._ajouter(
                equipement_id,
                "ecart_modele",
                f"Prédit {prediction:.1f} °C, observé {mesure:.1f} °C.",
            )
        for capacite, valeur in etat.items():
            cle = f"{equipement_id}:{capacite}"
            attendu = self._attendu.get(cle)
            if attendu is None or capacite not in {"power", "lock", "water_valve", "setpoint"}:
                continue
            attendu["vues"] += 1
            if attendu["vues"] >= 2 and abs(float(valeur) - float(attendu["valeur"])) > 0.2:
                self._ajouter(
                    equipement_id,
                    "commande_sans_effet",
                    f"{capacite} reste à {valeur}, ordre {attendu['valeur']}.",
                )

    def _ajouter(self, equipement_id: str, type_anomalie: str, message: str) -> None:
        self.anomalies.append({
            "equipement_id": equipement_id,
            "type": type_anomalie,
            "message": message,
        })

    def etat(self) -> list[dict]:
        return list(self.anomalies)


DIAGNOSTIC = Diagnosticien()
