import os
import asyncio
from typing import List, Dict, Any, Optional
import pandas as pd
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

app = FastAPI(title="Smart Home IoT Backend & Replayer Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Gestion des connexions WebSocket
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception:
                pass

manager = ConnectionManager()

# Modèle de données télémétriques
class SensorTelemetry(BaseModel):
    utc: int
    temperature: float
    humidity: float
    tvoc: float
    eco2: float
    raw_h2: float
    fire_alarm: int
    room: str = "Cuisine"

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

# Moteur de décision (Rules Engine)
def evaluate_rules(data: SensorTelemetry) -> Dict[str, Any]:
    decision = {
        "status": "NORMAL",
        "action": "AUCUNE",
        "alert_level": "info",
        "message": "Conditions normales"
    }

    # Règle 1: Détection d'incendie (Dataset flag ou température élevée)
    if data.fire_alarm == 1 or data.temperature > 50.0:
        decision = {
            "status": "FIRE_EMERGENCY",
            "action": "ALARME_ACTIVE + EVACUATION",
            "alert_level": "danger",
            "message": f"Incendie critique détecté dans {data.room} !"
        }
    # Règle 2: Fuite de gaz / Fumée (TVOC ou eCO2 élevés)
    elif data.tvoc > 300 or data.eco2 > 1000:
        decision = {
            "status": "GAS_LEAK",
            "action": "FERMETURE_VANNE + VENTILATION_ON",
            "alert_level": "warning",
            "message": f"Pollution ou fuite de gaz dans {data.room}"
        }
    # Règle 3: Surchauffe simple
    elif data.temperature > 28.0:
        decision = {
            "status": "OVERHEAT",
            "action": "CLIMATISATION_ON",
            "alert_level": "warning",
            "message": f"Température élevée ({data.temperature:.1f}°C)"
        }

    return decision

@app.post("/api/telemetry")
async def receive_telemetry(data: SensorTelemetry):
    decision = evaluate_rules(data)
    payload = {
        "sensor_data": data.model_dump() if hasattr(data, 'model_dump') else data.dict(),
        "decision": decision
    }
    await manager.broadcast(payload)
    return {"status": "success", "processed_decision": decision}

# ================= MOTEUR REPLAYER CSV EMBARQUÉ =================
class ReplayerEngine:
    def __init__(self):
        self.df: Optional[pd.DataFrame] = None
        self.is_running: bool = False
        self.is_paused: bool = False
        self.current_index: int = 0
        self.speed: float = 1.0
        self.task: Optional[asyncio.Task] = None
        self._load_dataset()

    def _load_dataset(self):
        csv_path = os.path.join(os.path.dirname(__file__), "..", "data", "smoke_detection_iot.csv")
        if os.path.exists(csv_path):
            try:
                self.df = pd.read_csv(csv_path)
                self.df.columns = [c.strip() for c in self.df.columns]
                print(f"[REPLAYER] Dataset chargé avec succès : {len(self.df)} lignes.")
            except Exception as e:
                print(f"[REPLAYER] Erreur chargement dataset : {e}")

    def get_status(self):
        total = len(self.df) if self.df is not None else 0
        return {
            "is_running": self.is_running,
            "is_paused": self.is_paused,
            "current_index": self.current_index,
            "total_rows": total,
            "speed": self.speed
        }

    async def _loop(self):
        if self.df is None or len(self.df) == 0:
            return

        total = len(self.df)
        while self.is_running and self.current_index < total:
            if not self.is_paused:
                try:
                    row = self.df.iloc[self.current_index]
                    telemetry = SensorTelemetry(
                        utc=int(row["UTC"]),
                        temperature=float(row["Temperature[C]"]),
                        humidity=float(row["Humidity[%]"]),
                        tvoc=float(row["TVOC[ppb]"]),
                        eco2=float(row["eCO2[ppm]"]),
                        raw_h2=float(row["Raw H2"]),
                        fire_alarm=int(row["Fire Alarm"]),
                        room="Cuisine"
                    )
                    decision = evaluate_rules(telemetry)
                    payload = {
                        "sensor_data": telemetry.model_dump() if hasattr(telemetry, 'model_dump') else telemetry.dict(),
                        "decision": decision,
                        "replayer_meta": {
                            "index": self.current_index,
                            "total": total,
                            "speed": self.speed
                        }
                    }
                    await manager.broadcast(payload)
                    self.current_index += 1
                except Exception as e:
                    print(f"[REPLAYER] Erreur de diffusion: {e}")

            delay = max(0.04, 1.0 / self.speed)
            await asyncio.sleep(delay)

        self.is_running = False
        self.is_paused = False

    def start(self, start_index: int = 0, speed: float = 1.0):
        if self.task and not self.task.done():
            self.task.cancel()
        self.current_index = max(0, start_index)
        self.speed = max(0.1, speed)
        self.is_running = True
        self.is_paused = False
        self.task = asyncio.create_task(self._loop())

    def pause(self):
        self.is_paused = True

    def resume(self):
        self.is_paused = False

    def stop(self):
        self.is_running = False
        self.is_paused = False
        if self.task and not self.task.done():
            self.task.cancel()

    def set_speed(self, speed: float):
        self.speed = max(0.1, speed)

    def jump_to(self, index: int):
        if self.df is not None:
            self.current_index = max(0, min(index, len(self.df) - 1))

replayer = ReplayerEngine()

@app.get("/api/replayer/status")
async def get_replayer_status():
    return replayer.get_status()

@app.post("/api/replayer/start")
async def start_replayer(start_index: int = Query(0), speed: float = Query(1.0)):
    replayer.start(start_index=start_index, speed=speed)
    return {"status": "started", "info": replayer.get_status()}

@app.post("/api/replayer/pause")
async def pause_replayer():
    replayer.pause()
    return {"status": "paused", "info": replayer.get_status()}

@app.post("/api/replayer/resume")
async def resume_replayer():
    replayer.resume()
    return {"status": "resumed", "info": replayer.get_status()}

@app.post("/api/replayer/stop")
async def stop_replayer():
    replayer.stop()
    return {"status": "stopped", "info": replayer.get_status()}

@app.post("/api/replayer/speed")
async def update_speed(speed: float = Query(1.0)):
    replayer.set_speed(speed)
    return {"status": "speed_updated", "speed": speed}

@app.post("/api/replayer/jump")
async def jump_replayer(index: int = Query(...)):
    replayer.jump_to(index)
    return {"status": "jumped", "info": replayer.get_status()}

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
