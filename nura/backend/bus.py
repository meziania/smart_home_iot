"""Bus MQTT. Les équipements et le planificateur ne se parlent qu'ici."""

from __future__ import annotations

import asyncio
import json
import logging
import socket

import paho.mqtt.client as mqtt

from catalog import TOPIC_ROOT

logger = logging.getLogger("nura.bus")


def port_ouvert(host: str = "127.0.0.1", port: int = 1883) -> bool:
    try:
        with socket.create_connection((host, port), 0.4):
            return True
    except OSError:
        return False


async def demarrer_broker_local() -> None:
    if port_ouvert():
        logger.info("Courtier MQTT déjà présent sur 127.0.0.1:1883")
        return
    logging.getLogger("amqtt").setLevel(logging.WARNING)
    logging.getLogger("transitions").setLevel(logging.WARNING)
    from amqtt.broker import Broker

    broker = Broker({
        "listeners": {"default": {"type": "tcp", "bind": "127.0.0.1:1883"}},
        "plugins": {"amqtt.plugins.authentication.AnonymousAuthPlugin": {"allow_anonymous": True}},
    })
    await broker.start()
    logger.info("Courtier MQTT local démarré sur 127.0.0.1:1883")


class Bus:
    def __init__(self):
        self.queue: asyncio.Queue[tuple[str, dict]] = asyncio.Queue()
        self.loop: asyncio.AbstractEventLoop | None = None
        try:
            self.client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="nura-cerveau")
        except AttributeError:
            self.client = mqtt.Client(client_id="nura-cerveau")
        self.client.on_message = self._on_message

    def connecter(self, loop: asyncio.AbstractEventLoop) -> None:
        self.loop = loop
        self.client.connect("127.0.0.1", 1883, 60)
        self.client.subscribe(f"{TOPIC_ROOT}/devices/+/telemetry")
        self.client.subscribe(f"{TOPIC_ROOT}/devices/register")
        self.client.loop_start()

    def _on_message(self, _client, _userdata, message) -> None:
        if self.loop is None:
            return
        try:
            payload = json.loads(message.payload.decode("utf-8"))
        except json.JSONDecodeError:
            return
        self.loop.call_soon_threadsafe(self.queue.put_nowait, (message.topic, payload))

    def publier(self, topic: str, payload: dict) -> None:
        self.client.publish(topic, json.dumps(payload), qos=0)

    def commande(self, equipement_id: str, capacite: str, valeur: float, plan_id: str) -> None:
        self.publier(
            f"{TOPIC_ROOT}/devices/{equipement_id}/command",
            {"plan_id": plan_id, "capacite": capacite, "valeur": valeur},
        )

    def injecter(self, equipement_id: str, etat: dict) -> None:
        self.publier(f"{TOPIC_ROOT}/lab/inject", {"device_id": equipement_id, "etat": etat})

    def enregistrer_equipement(self, fiche: dict) -> None:
        self.publier(f"{TOPIC_ROOT}/devices/register", fiche)

    def arreter(self) -> None:
        self.client.loop_stop()
        self.client.disconnect()
