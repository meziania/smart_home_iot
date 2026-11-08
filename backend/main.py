from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from typing import List, Dict, Any
import uvicorn
import asyncio

app = FastAPI(title="Smart Home IoT Backend")

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Gestion dyal les connexions WebSocket (Front/Dashboard)
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception:
                pass

manager = ConnectionManager()

# Modèle dyal la donnée reçue men simulateur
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

    # Règle 1: Détection d'incendie (Dataset flag wla température tal3a)
    if data.fire_alarm == 1 or data.temperature > 50.0:
        decision = {
            "status": "FIRE_EMERGENCY",
            "action": "ALARME_ACTIVE + EVACUATION",
            "alert_level": "danger",
            "message": f"Incendie détecté dans {data.room} !"
        }
    # Règle 2: Fuite de gaz / Fumée (TVOC wla eCO2 tal3in)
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
            "message": f"Température élevée ({data.temperature}°C)"
        }

    return decision

@app.post("/api/telemetry")
async def receive_telemetry(data: SensorTelemetry):
    # 1. Prise de décision
    decision = evaluate_rules(data)

    payload = {
        "sensor_data": data.dict(),
        "decision": decision
    }

    # 2. Diffusion en direct vers le dashboard via WebSocket
    await manager.broadcast(payload)

    return {"status": "success", "processed_decision": decision}

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)