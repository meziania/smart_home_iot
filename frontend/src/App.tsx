import React, { useEffect, useState } from "react";
import { 
  Flame, 
  Wind, 
  Thermometer, 
  Droplets, 
  ShieldAlert, 
  CheckCircle2, 
  Fan, 
  Activity, 
  AlertTriangle 
} from "lucide-react";

interface SensorData {
  utc: number;
  temperature: number;
  humidity: number;
  tvoc: number;
  eco2: number;
  raw_h2: number;
  fire_alarm: number;
  room: string;
}

interface Decision {
  status: string;
  action: string;
  alert_level: "info" | "warning" | "danger";
  message: string;
}

interface TelemetryMessage {
  sensor_data: SensorData;
  decision: Decision;
}

export default function App() {
  const [telemetry, setTelemetry] = useState<TelemetryMessage | null>(null);
  const [history, setHistory] = useState<TelemetryMessage[]>([]);
  const [connected, setConnected] = useState<boolean>(false);

  useEffect(() => {
    const ws = new WebSocket("ws://127.0.0.1:8000/ws");

    ws.onopen = () => {
      setConnected(true);
      console.log("Connecté au WebSocket IoT");
    };

    ws.onmessage = (event) => {
      try {
        const msg: TelemetryMessage = JSON.parse(event.data);
        setTelemetry(msg);
        setHistory((prev) => [msg, ...prev.slice(0, 19)]); // garder les 20 dernières
      } catch (err) {
        console.error("Erreur de parsing:", err);
      }
    };

    ws.onclose = () => {
      setConnected(false);
      console.log("WebSocket déconnecté");
    };

    return () => ws.close();
  }, []);

  const data = telemetry?.sensor_data;
  const decision = telemetry?.decision;

  const isFire = decision?.status === "FIRE_EMERGENCY" || data?.fire_alarm === 1;
  const isGas = decision?.status === "GAS_LEAK";
  const isOverheat = decision?.status === "OVERHEAT";

  return (
    <div style={{ backgroundColor: "#0f172a", color: "#f8fafc", minHeight: "100vh", padding: "24px", fontFamily: "sans-serif" }}>
      {/* Header */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #334155", paddingBottom: "16px", marginBottom: "24px" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "24px", fontWeight: "bold", display: "flex", alignItems: "center", gap: "10px" }}>
            🏠 Smart Home IoT Simulator
          </h1>
          <p style={{ margin: "4px 0 0 0", color: "#94a3b8", fontSize: "14px" }}>
            Surveillance en temps réel & Prise de décision automatisée
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "#1e293b", padding: "8px 16px", borderRadius: "8px", border: "1px solid #334155" }}>
          <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: connected ? "#22c55e" : "#ef4444" }}></div>
          <span style={{ fontSize: "14px", color: connected ? "#86efac" : "#fca5a5" }}>
            {connected ? "Système Connecté (FastAPI WS)" : "Déconnecté"}
          </span>
        </div>
      </header>

      {/* Bannière d'Alerte / Décision */}
      {decision && (
        <div style={{
          backgroundColor: isFire ? "rgba(239, 68, 68, 0.2)" : isGas || isOverheat ? "rgba(245, 158, 11, 0.2)" : "rgba(34, 197, 94, 0.15)",
          border: `1px solid ${isFire ? "#ef4444" : isGas || isOverheat ? "#f59e0b" : "#22c55e"}`,
          borderRadius: "12px",
          padding: "16px",
          marginBottom: "24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {isFire ? <ShieldAlert size={32} color="#ef4444" /> : isGas || isOverheat ? <AlertTriangle size={32} color="#f59e0b" /> : <CheckCircle2 size={32} color="#22c55e" />}
            <div>
              <div style={{ fontWeight: "bold", fontSize: "18px", color: isFire ? "#f87171" : isGas || isOverheat ? "#fbbf24" : "#4ade80" }}>
                {decision.status} — {decision.message}
              </div>
              <div style={{ fontSize: "14px", color: "#cbd5e1" }}>
                Action Déclenchée : <strong style={{ color: "#fff" }}>{decision.action}</strong>
              </div>
            </div>
          </div>
          <div style={{ fontSize: "12px", color: "#94a3b8" }}>
            Chambre cible: <strong>{data?.room || "Général"}</strong>
          </div>
        </div>
      )}

      {/* Layout Principal: Floorplan à gauche + Données à droite */}
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "24px" }}>
        
        {/* Floorplan 2D Interactif */}
        <div style={{ backgroundColor: "#1e293b", padding: "20px", borderRadius: "16px", border: "1px solid #334155" }}>
          <h2 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
            📍 Plan 2D Interactif de l'Habitation
          </h2>

          <div style={{
            position: "relative",
            width: "100%",
            height: "420px",
            background: "#0b1329",
            borderRadius: "12px",
            border: "2px dashed #475569",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gridTemplateRows: "1fr 1fr",
            gap: "12px",
            padding: "12px"
          }}>
            {/* Pièce 1: Cuisine (Zone des capteurs critiques) */}
            <div style={{
              backgroundColor: isFire ? "#7f1d1d" : isGas ? "#78350f" : "#1e293b",
              borderRadius: "8px",
              border: `2px solid ${isFire ? "#ef4444" : isGas ? "#f59e0b" : "#3b82f6"}`,
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              transition: "all 0.3s ease"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ fontSize: "16px" }}>🍳 Cuisine</strong>
                <span style={{ fontSize: "11px", background: "#334155", padding: "2px 8px", borderRadius: "4px" }}>Capteurs Gaz & Fumée</span>
              </div>

              <div>
                <p style={{ margin: "4px 0", fontSize: "13px" }}>🌡️ Temp: <strong>{data?.temperature.toFixed(1) || "--"} °C</strong></p>
                <p style={{ margin: "4px 0", fontSize: "13px" }}>💨 TVOC: <strong>{data?.tvoc || "--"} ppb</strong></p>
                <p style={{ margin: "4px 0", fontSize: "13px" }}>⚠️ CO2: <strong>{data?.eco2 || "--"} ppm</strong></p>
              </div>

              {/* État des Actionneurs Virtuels */}
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
                <span style={{
                  fontSize: "11px",
                  padding: "4px 8px",
                  borderRadius: "4px",
                  backgroundColor: isFire || isGas ? "#ef4444" : "#10b981",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px"
                }}>
                  🔒 Vanne Gaz: {isFire || isGas ? "FERMÉE" : "OUVERTE"}
                </span>

                <span style={{
                  fontSize: "11px",
                  padding: "4px 8px",
                  borderRadius: "4px",
                  backgroundColor: isGas || isFire ? "#3b82f6" : "#64748b",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px"
                }}>
                  <Fan size={14} className={isGas || isFire ? "animate-spin" : ""} />
                  Ventilation: {isGas || isFire ? "ACTIVE" : "VEILLE"}
                </span>
              </div>
            </div>

            {/* Pièce 2: Salon */}
            <div style={{ backgroundColor: isOverheat ? "#451a03" : "#1e293b", borderRadius: "8px", border: "1px solid #475569", padding: "16px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <strong>🛋️ Salon</strong>
                <span style={{ fontSize: "11px", background: "#334155", padding: "2px 6px", borderRadius: "4px" }}>Confort</span>
              </div>
              <div style={{ fontSize: "13px", color: "#94a3b8" }}>
                <p>Humidité: <strong>{data?.humidity.toFixed(1) || "--"}%</strong></p>
                <p>Éclairage: <strong>Auto</strong></p>
              </div>
              <span style={{ fontSize: "11px", padding: "4px 8px", borderRadius: "4px", backgroundColor: isOverheat ? "#f59e0b" : "#475569" }}>
                ❄️ Clim: {isOverheat ? "ON (Rafraîchissement)" : "OFF"}
              </span>
            </div>

            {/* Pièce 3: Chambre */}
            <div style={{ backgroundColor: "#1e293b", borderRadius: "8px", border: "1px solid #475569", padding: "16px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <strong>🛏️ Chambre Principale</strong>
              <div style={{ fontSize: "13px", color: "#94a3b8" }}>
                <p>Présence: <strong>Inoccupée</strong></p>
                <p>Mode: <strong>Surveillance Nuit</strong></p>
              </div>
              <span style={{ fontSize: "11px", padding: "4px 8px", borderRadius: "4px", backgroundColor: "#334155" }}>
                🚪 Détecteur Porte: Armé
              </span>
            </div>

            {/* Pièce 4: Entrée / Couloir */}
            <div style={{ backgroundColor: "#1e293b", borderRadius: "8px", border: "1px solid #475569", padding: "16px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <strong>🚪 Hall d'Entrée</strong>
              <div style={{ fontSize: "13px", color: "#94a3b8" }}>
                <p>Sirène Incendie: <strong style={{ color: isFire ? "#ef4444" : "#10b981" }}>{isFire ? "🚨 DÉCLENCHÉE" : "SILENCIEUSE"}</strong></p>
              </div>
              <span style={{ fontSize: "11px", padding: "4px 8px", borderRadius: "4px", backgroundColor: isFire ? "#ef4444" : "#10b981" }}>
                🔔 Alarme Générale: {isFire ? "ACTIVE" : "STANDBY"}
              </span>
            </div>
          </div>
        </div>

        {/* Panneau de Télémesure & Historique */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          
          {/* Métriques Clés */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <div style={{ backgroundColor: "#1e293b", padding: "16px", borderRadius: "12px", border: "1px solid #334155" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#94a3b8", fontSize: "13px" }}>
                <Thermometer size={16} /> Température
              </div>
              <div style={{ fontSize: "24px", fontWeight: "bold", marginTop: "4px" }}>
                {data ? `${data.temperature.toFixed(2)} °C` : "--"}
              </div>
            </div>

            <div style={{ backgroundColor: "#1e293b", padding: "16px", borderRadius: "12px", border: "1px solid #334155" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#94a3b8", fontSize: "13px" }}>
                <Droplets size={16} /> Humidité
              </div>
              <div style={{ fontSize: "24px", fontWeight: "bold", marginTop: "4px" }}>
                {data ? `${data.humidity.toFixed(2)} %` : "--"}
              </div>
            </div>

            <div style={{ backgroundColor: "#1e293b", padding: "16px", borderRadius: "12px", border: "1px solid #334155" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#94a3b8", fontSize: "13px" }}>
                <Wind size={16} /> Gaz TVOC
              </div>
              <div style={{ fontSize: "24px", fontWeight: "bold", marginTop: "4px" }}>
                {data ? `${data.tvoc} ppb` : "--"}
              </div>
            </div>

            <div style={{ backgroundColor: "#1e293b", padding: "16px", borderRadius: "12px", border: "1px solid #334155" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#94a3b8", fontSize: "13px" }}>
                <Flame size={16} /> Fire Alarm Flag
              </div>
              <div style={{ fontSize: "24px", fontWeight: "bold", marginTop: "4px", color: data?.fire_alarm === 1 ? "#ef4444" : "#10b981" }}>
                {data ? (data.fire_alarm === 1 ? "DANGER (1)" : "SAFE (0)") : "--"}
              </div>
            </div>
          </div>

          {/* Journal des Événements & Décisions */}
          <div style={{ backgroundColor: "#1e293b", padding: "16px", borderRadius: "12px", border: "1px solid #334155", flexGrow: 1 }}>
            <h3 style={{ fontSize: "15px", margin: "0 0 12px 0", display: "flex", alignItems: "center", gap: "6px" }}>
              <Activity size={16} /> Journal des Décisions (Temps Réel)
            </h3>
            
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "200px", overflowY: "auto" }}>
              {history.length === 0 ? (
                <div style={{ fontSize: "13px", color: "#64748b" }}>En attente du flux du simulateur...</div>
              ) : (
                history.map((h, i) => (
                  <div key={i} style={{
                    fontSize: "12px",
                    padding: "8px 12px",
                    borderRadius: "6px",
                    background: "#0f172a",
                    borderLeft: `3px solid ${h.decision.alert_level === "danger" ? "#ef4444" : h.decision.alert_level === "warning" ? "#f59e0b" : "#22c55e"}`
                  }}>
                    <span style={{ color: "#94a3b8", marginRight: "8px" }}>UTC {h.sensor_data.utc}:</span>
                    <strong>{h.decision.status}</strong> ➔ {h.decision.action}
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}