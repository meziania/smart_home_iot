"""API NURA. Elle expose le jumeau, les intentions et le journal. Elle ne décide pas."""

from __future__ import annotations

import asyncio
import sys
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

RACINE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RACINE))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from bus import demarrer_broker_local
from core import Nura
from simulator.house import Banc

nura = Nura(RACINE / "data" / "nura.sqlite")
banc = Banc()


class Hub:
    def __init__(self):
        self.clients: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.clients.append(websocket)

    def retirer(self, websocket: WebSocket) -> None:
        if websocket in self.clients:
            self.clients.remove(websocket)

    async def diffuser(self, message: dict) -> None:
        morts = []
        for client in self.clients:
            try:
                await client.send_json(message)
            except Exception:
                morts.append(client)
        for client in morts:
            self.retirer(client)


hub = Hub()


async def boucle_ingestion() -> None:
    while True:
        topic, payload = await nura.bus.queue.get()
        with nura.lock:
            nura.ingerer(topic, payload)
            photo = nura.snapshot()
        await hub.diffuser({"type": "etat", "etat": photo})


async def boucle_horloge() -> None:
    while True:
        await asyncio.sleep(1)
        with nura.lock:
            if not nura.tick():
                continue
            photo = nura.snapshot()
        await hub.diffuser({"type": "etat", "etat": photo})


@asynccontextmanager
async def duree_de_vie(_app: FastAPI):
    await demarrer_broker_local()
    await asyncio.sleep(0.4)
    nura.bus.connecter(asyncio.get_running_loop())
    with nura.lock:
        nura.proposer_routines()
    banc.demarrer()
    await asyncio.sleep(0.6)
    with nura.lock:
        nura.publier_presences()
    taches = [
        asyncio.create_task(boucle_ingestion()),
        asyncio.create_task(boucle_horloge()),
    ]
    yield
    for tache in taches:
        tache.cancel()
    banc.arreter()
    nura.bus.arreter()


app = FastAPI(title="NURA", version="1.0.0", lifespan=duree_de_vie)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class TexteIn(BaseModel):
    texte: str


class ArbitrageIn(BaseModel):
    choix: str


class RoutineIn(BaseModel):
    statut: str
    libelle: str | None = None
    heure: int | None = None
    minute: int | None = None


class PresenceIn(BaseModel):
    zone_id: str | None = None


class HorlogeIn(BaseModel):
    mode: str
    iso: str | None = None


class InjectIn(BaseModel):
    equipement_id: str
    etat: dict


class ContraintesIn(BaseModel):
    budget_kwh: float | None = None
    regle_arbitrage: str | None = None
    heures_calmes: str | None = None
    poids_confort: float | None = None
    poids_energie: float | None = None
    poids_calme: float | None = None


class EquipementIn(BaseModel):
    nom: str
    zone_id: str
    capacites: list[str] = Field(default_factory=list)
    essential: bool = False
    deferrable: bool = False


def _appeler(fonction, *args):
    try:
        with nura.lock:
            return fonction(*args)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(404, "Élément introuvable.") from exc


@app.get("/api/etat")
def etat():
    with nura.lock:
        return nura.snapshot()


@app.post("/api/intentions")
async def intentions(body: TexteIn):
    plan = _appeler(nura.declarer_intention, body.texte)
    await _diffuser()
    return plan


class AutonomieIn(BaseModel):
    niveau: str


class ExplorerIn(BaseModel):
    zone_id: str = "salon"
    consigne: float = 21
    lave: bool = False
    delta_exterieur: float = 0


class PreferenceIn(BaseModel):
    temperature: float


class ApprentissageIn(BaseModel):
    actif: bool


@app.post("/api/autonomie")
async def autonomie(body: AutonomieIn):
    niveau = _appeler(nura.definir_autonomie, body.niveau)
    await _diffuser()
    return {"niveau": niveau}


@app.post("/api/assistant")
async def assistant(body: TexteIn):
    reponse = _appeler(nura.repondre, body.texte)
    await _diffuser()
    return reponse


@app.post("/api/futurs")
async def futurs(body: ExplorerIn):
    return _appeler(nura.explorer, body.zone_id, body.consigne, body.lave, body.delta_exterieur)


@app.put("/api/occupants/{occupant_id}/preference")
async def preference(occupant_id: str, body: PreferenceIn):
    valeur = _appeler(nura.definir_preference, occupant_id, body.temperature)
    await _diffuser()
    return {"temperature": valeur}


@app.post("/api/apprentissage")
async def apprentissage(body: ApprentissageIn):
    actif = _appeler(nura.definir_apprentissage, body.actif)
    await _diffuser()
    return {"actif": actif}


@app.post("/api/plans/{plan_id}/appliquer")
async def appliquer(plan_id: str):
    plan = _appeler(nura.appliquer_plan_propose, plan_id)
    await _diffuser()
    return plan


@app.post("/api/plans/{plan_id}/annuler")
async def annuler(plan_id: str):
    plan = _appeler(nura.annuler_plan, plan_id)
    await _diffuser()
    return plan


@app.post("/api/plans/{plan_id}/arbitrage")
async def arbitrage(plan_id: str, body: ArbitrageIn):
    plan = _appeler(nura.arbitrer, plan_id, body.choix)
    await _diffuser()
    return plan


@app.post("/api/routines/{routine_id}")
async def routine(routine_id: str, body: RoutineIn):
    resultat = _appeler(nura.traiter_routine, routine_id, body.statut, body.libelle, body.heure, body.minute)
    await _diffuser()
    return resultat


@app.post("/api/occupants/{occupant_id}/presence")
async def presence(occupant_id: str, body: PresenceIn):
    _appeler(nura.definir_presence, occupant_id, body.zone_id)
    await _diffuser()
    return {"ok": True}


@app.post("/api/horloge")
async def horloge(body: HorlogeIn):
    resultat = _appeler(nura.regler_horloge, body.mode, body.iso)
    await _diffuser()
    return resultat


@app.post("/api/lab/inject")
async def inject(body: InjectIn):
    _appeler(nura.injecter, body.equipement_id, body.etat)
    return {"ok": True}


@app.post("/api/lab/annoncer")
async def annoncer():
    ok = _appeler(
        nura.accueillir_materiel,
        {
            "origine": "esp32",
            "id": "esp-prise",
            "nom": "Prise ESP32",
            "zone_id": "salon",
            "essential": False,
            "deferrable": False,
            "nominal_w": 40,
            "capacites": ["power"],
        },
    )
    await _diffuser()
    return {"ok": bool(ok)}


@app.put("/api/contraintes")
async def contraintes(body: ContraintesIn):
    resultat = _appeler(
        nura.maj_contraintes,
        body.budget_kwh,
        body.regle_arbitrage,
        body.heures_calmes,
        {
            "poids_confort": body.poids_confort,
            "poids_energie": body.poids_energie,
            "poids_calme": body.poids_calme,
        },
    )
    await _diffuser()
    return resultat


@app.post("/api/equipements")
async def equipements(body: EquipementIn):
    resultat = _appeler(
        nura.declarer_equipement, body.nom, body.zone_id, body.capacites, body.essential, body.deferrable
    )
    await _diffuser()
    return resultat


@app.websocket("/ws")
async def websocket(websocket: WebSocket):
    await hub.connect(websocket)
    with nura.lock:
        photo = nura.snapshot()
    await websocket.send_json({"type": "etat", "etat": photo})
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        hub.retirer(websocket)


async def _diffuser() -> None:
    with nura.lock:
        photo = nura.snapshot()
    await hub.diffuser({"type": "etat", "etat": photo})


if __name__ == "__main__":
    import os
    import uvicorn
    # 127.0.0.1 par défaut : l'API n'a pas d'authentification. NURA_HOST=0.0.0.0 l'ouvre au réseau local.
    uvicorn.run(app, host=os.environ.get("NURA_HOST", "127.0.0.1"), port=int(os.environ.get("NURA_PORT", "8000")))
