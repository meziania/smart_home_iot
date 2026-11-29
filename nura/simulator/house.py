"""Banc de simulation. Il parle le même MQTT qu'un équipement réel."""

from __future__ import annotations

import json
import threading
import time

import paho.mqtt.client as mqtt

from catalog import DEVICES, TOPIC_ROOT


class Appareil:
    def __init__(self, fiche: dict):
        self.id = fiche["id"]
        self.nominal_w = float(fiche.get("nominal_w", 10))
        self.etat = {cle: valeur for cle, valeur in fiche.get("etat", {}).items()}
        self.commandables = {c["nom"] for c in fiche["capacites"] if c.get("commandable", True)}

    def appliquer(self, capacite: str, valeur: float) -> None:
        if capacite not in self.commandables and capacite not in self.etat:
            return
        self.etat[capacite] = float(valeur)
        if capacite == "power":
            if valeur == 0:
                self.etat["power_w"] = 0
                if "brightness" in self.etat:
                    self.etat["brightness"] = 0
            else:
                if "brightness" in self.etat and float(self.etat.get("brightness", 0)) == 0:
                    self.etat["brightness"] = 70
                    self.etat["power_w"] = round(self.nominal_w * 0.7, 1)
                else:
                    niveau = float(self.etat.get("brightness", 100)) if "brightness" in self.etat else 100
                    self.etat["power_w"] = round(self.nominal_w * niveau / 100, 1)
        elif capacite == "brightness":
            self.etat["power"] = 1 if valeur > 0 else 0
            self.etat["power_w"] = round(self.nominal_w * max(valeur, 0) / 100, 1)
        elif capacite == "setpoint":
            ecart = abs(float(valeur) - float(self.etat.get("temperature", valeur)))
            self.etat["power_w"] = round(min(900, 40 + ecart * 80), 1)
        elif capacite == "alert":
            self.etat["power_w"] = self.nominal_w if valeur else 0

    def deriver(self) -> None:
        if "temperature" in self.etat:
            self.etat["temperature"] = round(float(self.etat["temperature"]) + 0.002, 3)


class Banc:
    def __init__(self):
        self.appareils = {
            fiche["id"]: Appareil(fiche)
            for fiche in DEVICES
            if not fiche.get("miroir_presence")
        }
        self.verrou = threading.Lock()
        self.actif = False
        try:
            self.client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="nura-banc")
        except AttributeError:
            self.client = mqtt.Client(client_id="nura-banc")
        self.client.on_message = self._message
        self.client.on_connect = self._connect

    def demarrer(self) -> None:
        self.actif = True
        self.client.connect("127.0.0.1", 1883, 60)
        self.client.loop_start()
        threading.Thread(target=self._boucle, daemon=True).start()

    def _connect(self, client, _userdata, _flags, reason_code, _properties=None) -> None:
        if reason_code not in (0, "Success") and getattr(reason_code, "is_failure", False):
            return
        client.subscribe(f"{TOPIC_ROOT}/devices/+/command")
        client.subscribe(f"{TOPIC_ROOT}/devices/register")
        client.subscribe(f"{TOPIC_ROOT}/lab/inject")
        self._publier_tous()

    def _boucle(self) -> None:
        while self.actif:
            time.sleep(2)
            with self.verrou:
                for appareil in self.appareils.values():
                    appareil.deriver()
            self._publier_tous()

    def _message(self, _client, _userdata, message) -> None:
        try:
            payload = json.loads(message.payload.decode("utf-8"))
        except json.JSONDecodeError:
            return
        sujet = message.topic
        with self.verrou:
            if sujet.endswith("/register"):
                if payload.get("origine") == "esp32":
                    return
                self.appareils[payload["id"]] = Appareil(payload)
                appareil = self.appareils[payload["id"]]
            elif sujet.endswith("/inject"):
                appareil = self.appareils.get(payload["device_id"])
                if appareil is None:
                    return
                for cle, valeur in payload.get("etat", {}).items():
                    appareil.etat[cle] = valeur
            elif sujet.endswith("/command"):
                equipement_id = sujet.split("/")[-2]
                appareil = self.appareils.get(equipement_id)
                if appareil is None:
                    return
                appareil.appliquer(payload["capacite"], float(payload["valeur"]))
            else:
                return
            self._publier(appareil)

    def _publier_tous(self) -> None:
        with self.verrou:
            appareils = list(self.appareils.values())
        for appareil in appareils:
            self._publier(appareil)

    def _publier(self, appareil: Appareil) -> None:
        self.client.publish(
            f"{TOPIC_ROOT}/devices/{appareil.id}/telemetry",
            json.dumps({"joignable": True, "etat": appareil.etat}),
            qos=0,
        )

    def arreter(self) -> None:
        self.actif = False
        self.client.loop_stop()
        self.client.disconnect()
