import os
import asyncio
import time
import datetime
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import List, Dict, Any, Optional

import pandas as pd
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

# =========================================================================
# CONFIGURATION & INITIALISATION
# =========================================================================
app = FastAPI(
    title="AURA Smart Home IoT Backend & Expert System",
    description="Backend FastAPI avec IA XGBoost, persistance PostgreSQL et alertes Mailpit SMTP",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =========================================================================
# GESTIONNAIRE DE CONNEXIONS WEBSOCKET
# =========================================================================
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

# =========================================================================
# MODÈLE DE DONNÉES TÉLÉMÉTRIQUES
# =========================================================================
class SensorTelemetry(BaseModel):
    utc: int = int(time.time())
    temperature: float
    humidity: float
    tvoc: float
    eco2: float
    raw_h2: float = 12500.0
    fire_alarm: int = 0
    room: str = "Cuisine"

# =========================================================================
# MODÈLE PRÉDICTIF XGBOOST
# =========================================================================
xgb_model = None
MODEL_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "model_xgb.json")

def load_xgb_model():
    global xgb_model
    if os.path.exists(MODEL_PATH):
        try:
            from xgboost import XGBClassifier
            xgb_model = XGBClassifier()
            xgb_model.load_model(MODEL_PATH)
            print(f"[IA-XGBOOST] ✅ Modèle chargé avec succès depuis : {MODEL_PATH}")
        except Exception as e:
            print(f"[IA-XGBOOST] ⚠️ Erreur lors du chargement de {MODEL_PATH} : {e}")
            xgb_model = None
    else:
        print(f"[IA-XGBOOST] ℹ️ Modèle non trouvé à {MODEL_PATH}. Exécutez train_model.py d'abord.")

def predict_fire_risk_score(data: SensorTelemetry) -> float:
    """Calcule la probabilité de risque d'incendie (en %) avec le modèle XGBoost."""
    if xgb_model is not None:
        try:
            sample = pd.DataFrame([{
                "Temperature_C": float(data.temperature),
                "Humidity_pct": float(data.humidity),
                "TVOC_ppb": float(data.tvoc),
                "eCO2_ppm": float(data.eco2),
                "Raw_H2": float(data.raw_h2)
            }])
            proba = float(xgb_model.predict_proba(sample)[0, 1])
            return round(proba * 100.0, 1)
        except Exception:
            pass

    # Heuristique déterministe de secours si le modèle XGBoost est indisponible
    if data.fire_alarm == 1 or data.temperature > 50.0:
        return 99.8
    elif data.tvoc > 300 or data.eco2 > 1000:
        return 78.5
    elif data.temperature > 28.0:
        return 38.0
    return max(0.5, min(15.0, round((data.temperature / 35.0) * 8.0, 1)))

# =========================================================================
# BASE DE DONNÉES POSTGRESQL (SQLALCHEMY)
# =========================================================================
from sqlalchemy import create_engine, Column, Integer, Float, String, DateTime, text, desc
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://aura_user:aura_password@127.0.0.1:5433/aura_db")
Base = declarative_base()

class AlertLog(Base):
    __tablename__ = "alert_logs"
    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    status = Column(String(50), nullable=False)
    alert_level = Column(String(20), nullable=False)
    action = Column(String(100), nullable=False)
    message = Column(String(255), nullable=False)
    ai_risk_score = Column(Float, nullable=True)
    room = Column(String(50), default="Cuisine")
    temperature = Column(Float, nullable=True)
    humidity = Column(Float, nullable=True)
    tvoc = Column(Float, nullable=True)
    eco2 = Column(Float, nullable=True)

db_engine = None
SessionLocal = None

def init_db():
    global db_engine, SessionLocal
    try:
        db_engine = create_engine(
            DATABASE_URL,
            pool_pre_ping=True,
            connect_args={"connect_timeout": 3}
        )
        with db_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        Base.metadata.create_all(bind=db_engine)
        SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=db_engine)
        print(f"[POSTGRESQL] ✅ Connecté avec succès à PostgreSQL 16 (table 'alert_logs' initialisée).")
    except Exception as e:
        print(f"[POSTGRESQL] ℹ️ PostgreSQL non joignable ({e}). Mode mémoire local actif.")
        db_engine = None
        SessionLocal = None

def log_alert_to_db(data: SensorTelemetry, decision: Dict[str, Any]):
    """Enregistre l'alerte critique dans PostgreSQL si la base est joignable."""
    if SessionLocal is None:
        return
    try:
        db = SessionLocal()
        alert = AlertLog(
            status=decision.get("status", "UNKNOWN"),
            alert_level=decision.get("alert_level", "info"),
            action=decision.get("action", "AUCUNE"),
            message=decision.get("message", ""),
            ai_risk_score=decision.get("ai_risk_score", 0.0),
            room=data.room,
            temperature=data.temperature,
            humidity=data.humidity,
            tvoc=data.tvoc,
            eco2=data.eco2
        )
        db.add(alert)
        db.commit()
        db.close()
    except Exception as e:
        print(f"[POSTGRESQL] Erreur enregistrement alerte: {e}")

# =========================================================================
# ENVOI D'ALERTES EMAILS VIA SMTP (MAILPIT)
# =========================================================================
SMTP_HOST = os.getenv("SMTP_HOST", "localhost")
SMTP_PORT = int(os.getenv("SMTP_PORT", "1025"))
EMAIL_FROM = os.getenv("EMAIL_FROM", "aura-security@smarthome.local")
EMAIL_TO = os.getenv("EMAIL_TO", "security-desk@smarthome.local")

# Dictionnaire de temporisation pour éviter d'inonder Mailpit (anti-spam 10 secondes)
_last_email_sent: Dict[str, float] = {}

def send_email_alert_sync(status: str, data: SensorTelemetry, decision: Dict[str, Any]):
    """Envoie un email HTML formaté vers le serveur Mailpit via SMTP avec limitation de débit."""
    now = time.time()
    last_time = _last_email_sent.get(status, 0.0)
    if now - last_time < 10.0:
        return
    _last_email_sent[status] = now

    is_fire = status == "FIRE_EMERGENCY"
    subject = (
        f"🚨 [AURA ALERTE INCENDIE] Risque critique dans {data.room} !"
        if is_fire
        else f"⚠️ [AURA ALERTE GAZ] Risque d'intoxication dans {data.room} !"
    )

    color_primary = "#ef4444" if is_fire else "#ea580c"
    title_text = "🔥 INCENDIE CRITIQUE DÉTECTÉ" if is_fire else "⚠️ POLLUTION / FUITE DE GAZ DÉTECTÉE"

    body_html = f"""
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #f1f5f9; padding: 20px; margin: 0;">
      <div style="max-width: 600px; margin: auto; background: #ffffff; border-radius: 12px; border: 1px solid #cbd5e1; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08);">
        
        <div style="background: {color_primary}; padding: 20px; color: #ffffff;">
          <h2 style="margin: 0; font-size: 20px;">{title_text}</h2>
          <p style="margin: 4px 0 0 0; opacity: 0.9; font-size: 13px;">Système Expert AURA Smart Home • Détection & Réaction Immédiate</p>
        </div>

        <div style="padding: 24px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
            <div>
              <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold;">Zone Impactée</div>
              <div style="font-size: 16px; font-weight: bold; color: #0f172a;">{data.room}</div>
            </div>
            <div>
              <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold;">Prédiction Risque IA</div>
              <div style="font-size: 18px; font-weight: bold; color: {color_primary};">{decision.get('ai_risk_score', 0.0)} %</div>
            </div>
          </div>

          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
            <thead>
              <tr style="background: #f1f5f9; color: #475569; text-align: left;">
                <th style="padding: 10px; border: 1px solid #e2e8f0;">Grandeur Physique</th>
                <th style="padding: 10px; border: 1px solid #e2e8f0;">Relevé Capteur</th>
                <th style="padding: 10px; border: 1px solid #e2e8f0;">Seuil Tolérance</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding: 10px; border: 1px solid #e2e8f0;">🌡️ Température Ambiante</td>
                <td style="padding: 10px; border: 1px solid #e2e8f0; font-weight: bold; color: {'#ef4444' if data.temperature > 50 else '#0f172a'};">{data.temperature:.1f} °C</td>
                <td style="padding: 10px; border: 1px solid #e2e8f0; color: #64748b;">50.0 °C</td>
              </tr>
              <tr>
                <td style="padding: 10px; border: 1px solid #e2e8f0;">💨 Gaz Toxique (TVOC)</td>
                <td style="padding: 10px; border: 1px solid #e2e8f0; font-weight: bold; color: {'#ef4444' if data.tvoc > 300 else '#0f172a'};">{data.tvoc:.0f} ppb</td>
                <td style="padding: 10px; border: 1px solid #e2e8f0; color: #64748b;">300 ppb</td>
              </tr>
              <tr>
                <td style="padding: 10px; border: 1px solid #e2e8f0;">☁️ Dioxyde Carbone (eCO2)</td>
                <td style="padding: 10px; border: 1px solid #e2e8f0;">{data.eco2:.0f} ppm</td>
                <td style="padding: 10px; border: 1px solid #e2e8f0; color: #64748b;">1000 ppm</td>
              </tr>
              <tr>
                <td style="padding: 10px; border: 1px solid #e2e8f0;">💧 Humidité Relative</td>
                <td style="padding: 10px; border: 1px solid #e2e8f0;">{data.humidity:.1f} %</td>
                <td style="padding: 10px; border: 1px solid #e2e8f0; color: #64748b;">30-70 %</td>
              </tr>
            </tbody>
          </table>

          <div style="background: #eff6ff; border-left: 4px solid #0284c7; padding: 14px; border-radius: 4px;">
            <div style="font-size: 12px; font-weight: bold; color: #0369a1; text-transform: uppercase;">Actionneurs Automatisés Déclenchés :</div>
            <div style="font-size: 15px; font-weight: bold; color: #0f172a; margin-top: 4px;">
              ⚡ {decision.get('action', 'AUCUNE')}
            </div>
            <div style="font-size: 12px; color: #475569; margin-top: 4px;">
              Message système : {decision.get('message', '')}
            </div>
          </div>
        </div>

        <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 12px 24px; text-align: center; font-size: 12px; color: #94a3b8;">
          AURA Smart Home Simulator &copy; 2026–2027 • EMSI 5DSI • Interface Mailpit locale sur port 8025
        </div>
      </div>
    </body>
    </html>
    """

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = EMAIL_FROM
        msg["To"] = EMAIL_TO
        msg.attach(MIMEText(body_html, "html", "utf-8"))

        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=3) as server:
            server.sendmail(EMAIL_FROM, [EMAIL_TO], msg.as_string())
        print(f"[MAILPIT-SMTP] ✅ Email d'alerte '{status}' envoyé vers {SMTP_HOST}:{SMTP_PORT} (Visualisable sur http://localhost:8025)")
    except Exception as e:
        print(f"[MAILPIT-SMTP] ℹ️ Impossible d'envoyer l'email vers Mailpit ({SMTP_HOST}:{SMTP_PORT}) : {e}")

def trigger_alert_actions(data: SensorTelemetry, decision: Dict[str, Any]):
    """Déclenche en tâche de fond asynchrone la persistance PostgreSQL et l'envoi d'email Mailpit."""
    status = decision.get("status")
    if status in ["FIRE_EMERGENCY", "GAS_LEAK", "OVERHEAT"]:
        asyncio.create_task(asyncio.to_thread(log_alert_to_db, data, decision))
    if status in ["FIRE_EMERGENCY", "GAS_LEAK"]:
        asyncio.create_task(asyncio.to_thread(send_email_alert_sync, status, data, decision))

# =========================================================================
# MOTEUR DE DÉCISION & RÈGLES
# =========================================================================
def evaluate_rules(data: SensorTelemetry) -> Dict[str, Any]:
    ai_risk = predict_fire_risk_score(data)

    decision = {
        "status": "NORMAL",
        "action": "AUCUNE",
        "alert_level": "info",
        "message": "Conditions normales",
        "ai_risk_score": ai_risk
    }

    # Règle 1: Détection d'incendie (Dataset flag ou température élevée)
    if data.fire_alarm == 1 or data.temperature > 50.0:
        decision = {
            "status": "FIRE_EMERGENCY",
            "action": "ALARME_ACTIVE + EVACUATION",
            "alert_level": "danger",
            "message": f"Incendie critique détecté dans {data.room} !",
            "ai_risk_score": max(ai_risk, 98.0)
        }
    # Règle 2: Fuite de gaz / Fumée (TVOC ou eCO2 élevés)
    elif data.tvoc > 300 or data.eco2 > 1000:
        decision = {
            "status": "GAS_LEAK",
            "action": "FERMETURE_VANNE + VENTILATION_ON",
            "alert_level": "warning",
            "message": f"Pollution ou fuite de gaz dans {data.room}",
            "ai_risk_score": ai_risk
        }
    # Règle 3: Surchauffe simple
    elif data.temperature > 28.0:
        decision = {
            "status": "OVERHEAT",
            "action": "CLIMATISATION_ON",
            "alert_level": "warning",
            "message": f"Température élevée ({data.temperature:.1f}°C)",
            "ai_risk_score": ai_risk
        }

    return decision

# =========================================================================
# ENDPOINTS REST & WEBSOCKETS
# =========================================================================
@app.on_event("startup")
def startup_event():
    load_xgb_model()
    init_db()

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

@app.post("/api/telemetry")
async def receive_telemetry(data: SensorTelemetry):
    decision = evaluate_rules(data)
    payload = {
        "sensor_data": data.model_dump() if hasattr(data, 'model_dump') else data.dict(),
        "decision": decision
    }
    await manager.broadcast(payload)
    trigger_alert_actions(data, decision)
    return {"status": "success", "processed_decision": decision}

@app.get("/api/alerts")
def get_recent_alerts(limit: int = 50):
    """Retourne les alertes enregistrées dans la base PostgreSQL."""
    if SessionLocal is None:
        return {"status": "db_offline", "alerts": []}
    try:
        db = SessionLocal()
        alerts = db.query(AlertLog).order_by(desc(AlertLog.timestamp)).limit(limit).all()
        result = [
            {
                "id": a.id,
                "timestamp": a.timestamp.isoformat(),
                "status": a.status,
                "alert_level": a.alert_level,
                "action": a.action,
                "message": a.message,
                "ai_risk_score": a.ai_risk_score,
                "room": a.room,
                "temperature": a.temperature,
                "tvoc": a.tvoc,
                "eco2": a.eco2
            }
            for a in alerts
        ]
        db.close()
        return {"status": "success", "count": len(result), "alerts": result}
    except Exception as e:
        return {"status": "error", "message": str(e), "alerts": []}

@app.get("/api/ai/status")
def get_ai_status():
    """Statut du modèle XGBoost chargé."""
    return {
        "loaded": xgb_model is not None,
        "model_path": MODEL_PATH,
        "features": ["Temperature_C", "Humidity_pct", "TVOC_ppb", "eCO2_ppm", "Raw_H2"]
    }

# =========================================================================
# MOTEUR REPLAYER CSV EMBARQUÉ
# =========================================================================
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
        possible_paths = [
            os.path.join(os.path.dirname(__file__), "data", "smoke_detection_iot.csv"),
            os.path.join(os.path.dirname(__file__), "..", "data", "smoke_detection_iot.csv"),
        ]
        for csv_path in possible_paths:
            if os.path.exists(csv_path):
                try:
                    self.df = pd.read_csv(csv_path)
                    self.df.columns = [c.strip() for c in self.df.columns]
                    print(f"[REPLAYER] ✅ Dataset chargé avec succès ({len(self.df):,} lignes) depuis {csv_path}")
                    return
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
                    trigger_alert_actions(telemetry, decision)
                    self.current_index += 1
                except Exception as e:
                    print(f"[REPLAYER] Erreur de diffusion : {e}")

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
