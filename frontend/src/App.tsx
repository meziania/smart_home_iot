import React, { useEffect, useState, useRef } from "react";
import {
  Flame,
  Wind,
  Thermometer,
  Droplets,
  ShieldAlert,
  CheckCircle2,
  Fan,
  Activity,
  AlertTriangle,
  Play,
  Sliders,
  Zap,
  RotateCcw,
  Radio,
  Lock,
  Unlock,
  Bell,
  Snowflake,
  Lightbulb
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

  // Mode: "sandbox" (Jeu interactif) wla "dataset" (CSV Replayer)
  const [mode, setMode] = useState<"sandbox" | "dataset">("sandbox");

  // Valeurs de l'environnement (contrôlées par le joueur en mode Sandbox)
  const [simTemp, setSimTemp] = useState<number>(22.0);
  const [simHumidity, setSimHumidity] = useState<number>(48.0);
  const [simGas, setSimGas] = useState<number>(25);
  const [simEco2, setSimEco2] = useState<number>(410);
  const [simFire, setSimFire] = useState<number>(0);
  const [motionSalon, setMotionSalon] = useState<boolean>(false);

  const modeRef = useRef(mode);
  modeRef.current = mode;

  // Connexion WebSocket avec FastAPI
  useEffect(() => {
    const ws = new WebSocket("ws://127.0.0.1:8000/ws");

    ws.onopen = () => setConnected(true);
    ws.onmessage = (event) => {
      try {
        const msg: TelemetryMessage = JSON.parse(event.data);
        setTelemetry(msg);
        setHistory((prev) => [msg, ...prev.slice(0, 24)]);
      } catch (err) {
        console.error(err);
      }
    };
    ws.onclose = () => setConnected(false);

    return () => ws.close();
  }, []);

  // Envoi automatique au Backend quand on bouge les curseurs en mode Sandbox
  const sendSandboxTelemetry = async (
    temp = simTemp,
    hum = simHumidity,
    tvoc = simGas,
    eco2 = simEco2,
    fire = simFire
  ) => {
    const payload: SensorData = {
      utc: Math.floor(Date.now() / 1000),
      temperature: Number(temp),
      humidity: Number(hum),
      tvoc: Number(tvoc),
      eco2: Number(eco2),
      raw_h2: 12500,
      fire_alarm: Number(fire),
      room: "Cuisine"
    };

    try {
      await fetch("http://127.0.0.1:8000/api/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      console.error("Erreur d'envoi au backend:", e);
    }
  };

  // Scénarios Prédéfinis (Boutons d'événements du jeu)
  const triggerScenario = (type: "normal" | "overheat" | "gas" | "fire") => {
    setMode("sandbox");
    if (type === "normal") {
      setSimTemp(21.5);
      setSimHumidity(50.0);
      setSimGas(20);
      setSimEco2(400);
      setSimFire(0);
      sendSandboxTelemetry(21.5, 50.0, 20, 400, 0);
    } else if (type === "overheat") {
      setSimTemp(34.5);
      setSimHumidity(35.0);
      setSimGas(45);
      setSimEco2(450);
      setSimFire(0);
      sendSandboxTelemetry(34.5, 35.0, 45, 450, 0);
    } else if (type === "gas") {
      setSimTemp(24.0);
      setSimHumidity(48.0);
      setSimGas(680);
      setSimEco2(1450);
      setSimFire(0);
      sendSandboxTelemetry(24.0, 48.0, 680, 1450, 0);
    } else if (type === "fire") {
      setSimTemp(62.0);
      setSimHumidity(20.0);
      setSimGas(1200);
      setSimEco2(2500);
      setSimFire(1);
      sendSandboxTelemetry(62.0, 20.0, 1200, 2500, 1);
    }
  };

  const data = telemetry?.sensor_data;
  const decision = telemetry?.decision;

  const isFire = decision?.status === "FIRE_EMERGENCY" || data?.fire_alarm === 1;
  const isGas = decision?.status === "GAS_LEAK";
  const isOverheat = decision?.status === "OVERHEAT";

  return (
    <div style={{ backgroundColor: "#090d16", color: "#f8fafc", minHeight: "100vh", padding: "20px", fontFamily: "system-ui, sans-serif" }}>
      {/* Styles CSS pour les animations */}
      <style>{`
        @keyframes pulseDanger {
          0%, 100% { box-shadow: 0 0 15px rgba(239, 68, 68, 0.4); border-color: #ef4444; }
          50% { box-shadow: 0 0 35px rgba(239, 68, 68, 0.9); border-color: #fca5a5; }
        }
        @keyframes spinFan {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes radarWave {
          0% { transform: scale(1); opacity: 0.8; }
          100% { transform: scale(2.4); opacity: 0; }
        }
        .spin-anim { animation: spinFan 0.8s linear infinite; }
        .danger-room { animation: pulseDanger 1.2s infinite; }
      `}</style>

      {/* BARRE SUPÉRIEURE */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#111827", padding: "14px 20px", borderRadius: "12px", border: "1px solid #1f2937", marginBottom: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ background: "#2563eb", padding: "10px", borderRadius: "10px" }}>
            <Radio size={24} color="#fff" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>
              Smart Home Digital Twin — Simulateur IoT Interactif
            </h1>
            <span style={{ fontSize: "13px", color: "#9ca3af" }}>
              Manipulez l'environnement et observez les capteurs & décisions en temps réel
            </span>
          </div>
        </div>

        {/* Sélecteur de Mode */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ background: "#090d16", padding: "4px", borderRadius: "8px", border: "1px solid #374151", display: "flex", gap: "4px" }}>
            <button
              onClick={() => setMode("sandbox")}
              style={{
                padding: "8px 14px",
                borderRadius: "6px",
                border: "none",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "13px",
                background: mode === "sandbox" ? "#2563eb" : "transparent",
                color: mode === "sandbox" ? "#fff" : "#9ca3af"
              }}
            >
              🎮 Mode Interactif (Sandbox)
            </button>
            <button
              onClick={() => setMode("dataset")}
              style={{
                padding: "8px 14px",
                borderRadius: "6px",
                border: "none",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "13px",
                background: mode === "dataset" ? "#2563eb" : "transparent",
                color: mode === "dataset" ? "#fff" : "#9ca3af"
              }}
            >
              📊 Flux CSV (Replayer)
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "#1f2937", padding: "8px 14px", borderRadius: "8px" }}>
            <div style={{ width: "9px", height: "9px", borderRadius: "50%", backgroundColor: connected ? "#22c55e" : "#ef4444" }} />
            <span style={{ fontSize: "12px", fontWeight: 600, color: connected ? "#86efac" : "#fca5a5" }}>
              {connected ? "WS Live" : "Offline"}
            </span>
          </div>
        </div>
      </header>

      {/* GRILLE PRINCIPALE: 3 COLONNES (Contrôles du Jeu | Maison Interactive | Décisions & Logs) */}
      <div style={{ display: "grid", gridTemplateColumns: "330px 1fr 340px", gap: "20px", alignItems: "start" }}>

        {/* ================= COLONNE 1 : CONTRÔLEUR D'ENVIRONNEMENT (LE JEU) ================= */}
        <div style={{ background: "#111827", borderRadius: "14px", border: "1px solid #1f2937", padding: "18px", display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ borderBottom: "1px solid #1f2937", paddingBottom: "10px" }}>
            <h2 style={{ margin: 0, fontSize: "16px", display: "flex", alignItems: "center", gap: "8px", color: "#60a5fa" }}>
              <Sliders size={18} /> Simulateur d'Environnement
            </h2>
            <p style={{ margin: "4px 0 0 0", fontSize: "12px", color: "#9ca3af" }}>
              Créez des incidents dans la maison pour tester la réaction des capteurs.
            </p>
          </div>

          {/* Boutons de Scénarios Rapides */}
          <div>
            <label style={{ fontSize: "12px", fontWeight: 600, color: "#cbd5e1", display: "block", marginBottom: "8px" }}>
              ⚡ LANCER UN SCÉNARIO D'INCIDENT :
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <button
                onClick={() => triggerScenario("normal")}
                style={{ padding: "10px", borderRadius: "8px", border: "1px solid #059669", background: "rgba(16, 185, 129, 0.15)", color: "#34d399", cursor: "pointer", fontWeight: 600, fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
              >
                <RotateCcw size={14} /> État Normal
              </button>

              <button
                onClick={() => triggerScenario("overheat")}
                style={{ padding: "10px", borderRadius: "8px", border: "1px solid #d97706", background: "rgba(245, 158, 11, 0.15)", color: "#fbbf24", cursor: "pointer", fontWeight: 600, fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
              >
                <Thermometer size={14} /> Surchauffe (34°C)
              </button>

              <button
                onClick={() => triggerScenario("gas")}
                style={{ padding: "10px", borderRadius: "8px", border: "1px solid #ea580c", background: "rgba(234, 88, 12, 0.18)", color: "#fb923c", cursor: "pointer", fontWeight: 600, fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
              >
                <Wind size={14} /> Fuite de Gaz
              </button>

              <button
                onClick={() => triggerScenario("fire")}
                style={{ padding: "10px", borderRadius: "8px", border: "1px solid #dc2626", background: "rgba(239, 68, 68, 0.2)", color: "#f87171", cursor: "pointer", fontWeight: 600, fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
              >
                <Flame size={14} /> Incendie Critique
              </button>
            </div>
          </div>

          {/* Sliders Manuels en Direct */}
          <div style={{ display: "flex", flexDirection: "column", gap: "14px", background: "#090d16", padding: "14px", borderRadius: "10px", border: "1px solid #1f2937" }}>
            <div style={{ fontSize: "12px", fontWeight: 600, color: "#9ca3af" }}>
              🎛️ AJUSTER LES PARAMÈTRES PHYSIQUES :
            </div>

            {/* Slider Température */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "4px" }}>
                <span>🌡️ Température Ambiante</span>
                <strong style={{ color: simTemp > 28 ? "#f59e0b" : "#38bdf8" }}>{simTemp} °C</strong>
              </div>
              <input
                type="range"
                min="-5"
                max="75"
                step="0.5"
                value={simTemp}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setSimTemp(val);
                  sendSandboxTelemetry(val, simHumidity, simGas, simEco2, simFire);
                }}
                style={{ width: "100%", cursor: "pointer" }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#6b7280" }}>
                <span>-5°C</span>
                <span>Seuil Clim: 28°C</span>
                <span>Feu: 50°C+</span>
              </div>
            </div>

            {/* Slider Gaz TVOC */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "4px" }}>
                <span>💨 Concentration Gaz (TVOC)</span>
                <strong style={{ color: simGas > 300 ? "#ef4444" : "#34d399" }}>{simGas} ppb</strong>
              </div>
              <input
                type="range"
                min="0"
                max="1500"
                step="10"
                value={simGas}
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  setSimGas(val);
                  sendSandboxTelemetry(simTemp, simHumidity, val, simEco2, simFire);
                }}
                style={{ width: "100%", cursor: "pointer" }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#6b7280" }}>
                <span>0 ppb</span>
                <span>Seuil Alerte: 300 ppb</span>
                <span>1500 ppb</span>
              </div>
            </div>

            {/* Slider CO2 */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "4px" }}>
                <span>☁️ Niveau eCO2</span>
                <strong style={{ color: simEco2 > 1000 ? "#f59e0b" : "#a78bfa" }}>{simEco2} ppm</strong>
              </div>
              <input
                type="range"
                min="400"
                max="3000"
                step="25"
                value={simEco2}
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  setSimEco2(val);
                  sendSandboxTelemetry(simTemp, simHumidity, simGas, val, simFire);
                }}
                style={{ width: "100%", cursor: "pointer" }}
              />
            </div>

            {/* Slider Humidité */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "4px" }}>
                <span>💧 Humidité</span>
                <strong style={{ color: "#60a5fa" }}>{simHumidity} %</strong>
              </div>
              <input
                type="range"
                min="10"
                max="95"
                step="1"
                value={simHumidity}
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  setSimHumidity(val);
                  sendSandboxTelemetry(simTemp, val, simGas, simEco2, simFire);
                }}
                style={{ width: "100%", cursor: "pointer" }}
              />
            </div>

            {/* Toggle Présence Salon */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "6px", borderTop: "1px solid #1f2937" }}>
              <span style={{ fontSize: "13px" }}>🚶 Mouvement au Salon (PIR)</span>
              <button
                onClick={() => setMotionSalon(!motionSalon)}
                style={{
                  padding: "6px 12px",
                  borderRadius: "6px",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: "12px",
                  background: motionSalon ? "#eab308" : "#374151",
                  color: motionSalon ? "#000" : "#fff"
                }}
              >
                {motionSalon ? "PRÉSENCE OUI" : "AUCUN"}
              </button>
            </div>
          </div>
        </div>

        {/* ================= COLONNE 2 : MAISON VIRTUELLE INTERACTIVE (DIGITAL TWIN) ================= */}
        <div style={{ background: "#111827", borderRadius: "14px", border: "1px solid #1f2937", padding: "20px" }}>
          
          {/* Bannière de Décision Automatique */}
          <div style={{
            background: isFire ? "linear-gradient(90deg, #7f1d1d, #450a0a)" : isGas || isOverheat ? "linear-gradient(90deg, #78350f, #451a03)" : "linear-gradient(90deg, #064e3b, #022c22)",
            border: `2px solid ${isFire ? "#ef4444" : isGas || isOverheat ? "#f59e0b" : "#10b981"}`,
            borderRadius: "12px",
            padding: "14px 18px",
            marginBottom: "20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              {isFire ? <ShieldAlert size={36} color="#fca5a5" /> : isGas || isOverheat ? <AlertTriangle size={36} color="#fcd34d" /> : <CheckCircle2 size={36} color="#6ee7b7" />}
              <div>
                <div style={{ fontSize: "12px", textTransform: "uppercase", letterSpacing: "1px", opacity: 0.85 }}>
                  Moteur de Décision IoT • État Global
                </div>
                <div style={{ fontSize: "18px", fontWeight: 800 }}>
                  {decision ? `${decision.status} : ${decision.message}` : "En attente de données..."}
                </div>
                <div style={{ fontSize: "13px", marginTop: "2px", color: "#e2e8f0" }}>
                  ⚡ Actionneur commandé : <strong style={{ background: "rgba(0,0,0,0.4)", padding: "2px 8px", borderRadius: "4px" }}>{decision?.action || "AUCUNE"}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* PLAN ARCHITECTURAL DE LA MAISON */}
          <div style={{
            position: "relative",
            background: "#0b1120",
            border: "4px solid #334155",
            borderRadius: "12px",
            height: "480px",
            display: "grid",
            gridTemplateColumns: "1.1fr 1fr",
            gridTemplateRows: "1.1fr 0.9fr",
            gap: "4px",
            backgroundColor: "#334155", // Couleur des murs intérieurs
            overflow: "hidden"
          }}>

            {/* ---------------- PIÈCE 1 : CUISINE (En haut à gauche) ---------------- */}
            <div
              className={isFire ? "danger-room" : ""}
              style={{
                background: isFire ? "rgba(127, 29, 29, 0.45)" : isGas ? "rgba(120, 53, 15, 0.4)" : "#0f172a",
                padding: "16px",
                position: "relative",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                transition: "background 0.4s"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <span style={{ fontSize: "15px", fontWeight: 700, color: "#f8fafc" }}>🍳 CUISINE</span>
                  <div style={{ fontSize: "11px", color: "#94a3b8" }}>Zone à haut risque thermique & gaz</div>
                </div>
                {isFire && <span style={{ background: "#ef4444", color: "#fff", padding: "3px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: 700 }}>🔥 FEU DÉTECTÉ</span>}
                {isGas && !isFire && <span style={{ background: "#f59e0b", color: "#000", padding: "3px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: 700 }}>💨 FUITE GAZ</span>}
              </div>

              {/* LES CAPTEURS VISUELS DANS LA CUISINE */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", margin: "auto 0" }}>
                {/* Capteur MQ-2 Gaz / Fumée */}
                <div style={{
                  background: "#1e293b",
                  border: `2px solid ${isGas || isFire ? "#ef4444" : "#3b82f6"}`,
                  borderRadius: "10px",
                  padding: "10px",
                  position: "relative"
                }}>
                  <div style={{ fontSize: "11px", color: "#93c5fd", fontWeight: 700, marginBottom: "4px" }}>
                    📡 Capteur Gaz MQ-2
                  </div>
                  <div style={{ fontSize: "16px", fontWeight: 800 }}>
                    {data ? `${data.tvoc} ppb` : `${simGas} ppb`}
                  </div>
                  <div style={{ fontSize: "11px", color: "#9ca3af" }}>
                    eCO2: {data ? data.eco2 : simEco2} ppm
                  </div>
                </div>

                {/* Capteur DHT22 Température */}
                <div style={{
                  background: "#1e293b",
                  border: `2px solid ${isOverheat || isFire ? "#f59e0b" : "#10b981"}`,
                  borderRadius: "10px",
                  padding: "10px"
                }}>
                  <div style={{ fontSize: "11px", color: "#6ee7b7", fontWeight: 700, marginBottom: "4px" }}>
                    🌡️ Capteur Temp DHT22
                  </div>
                  <div style={{ fontSize: "16px", fontWeight: 800 }}>
                    {data ? `${data.temperature.toFixed(1)} °C` : `${simTemp} °C`}
                  </div>
                  <div style={{ fontSize: "11px", color: "#9ca3af" }}>
                    Hum: {data ? data.humidity.toFixed(0) : simHumidity}%
                  </div>
                </div>
              </div>

              {/* LES ACTIONNEURS DE LA CUISINE */}
              <div style={{ background: "#090d16", padding: "10px", borderRadius: "8px", border: "1px solid #1e293b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  {isFire || isGas ? <Lock size={16} color="#ef4444" /> : <Unlock size={16} color="#10b981" />}
                  <span style={{ fontSize: "12px" }}>
                    Vanne Gaz: <strong style={{ color: isFire || isGas ? "#ef4444" : "#10b981" }}>{isFire || isGas ? "FERMÉE (Auto)" : "OUVERTE"}</strong>
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Fan size={18} color={isGas || isFire ? "#38bdf8" : "#64748b"} className={isGas || isFire ? "spin-anim" : ""} />
                  <span style={{ fontSize: "12px" }}>
                    Extracteur: <strong style={{ color: isGas || isFire ? "#38bdf8" : "#64748b" }}>{isGas || isFire ? "ON (100%)" : "OFF"}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* ---------------- PIÈCE 2 : SALON (En haut à droite) ---------------- */}
            <div style={{
              background: isOverheat ? "rgba(120, 53, 15, 0.25)" : "#0f172a",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div>
                  <span style={{ fontSize: "15px", fontWeight: 700 }}>🛋️ SALON</span>
                  <div style={{ fontSize: "11px", color: "#94a3b8" }}>Climatisation & Éclairage Intelligent</div>
                </div>
                <Lightbulb size={22} color={motionSalon ? "#facc15" : "#475569"} fill={motionSalon ? "#facc15" : "none"} />
              </div>

              {/* Capteurs du Salon */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div style={{ background: "#1e293b", border: `2px solid ${motionSalon ? "#eab308" : "#334155"}`, borderRadius: "10px", padding: "10px" }}>
                  <div style={{ fontSize: "11px", color: "#fde047", fontWeight: 700 }}>📡 Capteur PIR</div>
                  <div style={{ fontSize: "14px", fontWeight: 700, marginTop: "4px" }}>
                    {motionSalon ? "🚶 Mouvement !" : "R.A.S (Vide)"}
                  </div>
                </div>

                <div style={{ background: "#1e293b", border: "2px solid #334155", borderRadius: "10px", padding: "10px" }}>
                  <div style={{ fontSize: "11px", color: "#38bdf8", fontWeight: 700 }}>❄️ Thermostat</div>
                  <div style={{ fontSize: "14px", fontWeight: 700, marginTop: "4px" }}>
                    Cible: 22.0 °C
                  </div>
                </div>
              </div>

              {/* Actionneurs du Salon */}
              <div style={{ background: "#090d16", padding: "10px", borderRadius: "8px", border: "1px solid #1e293b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Snowflake size={16} color={isOverheat ? "#38bdf8" : "#64748b"} className={isOverheat ? "spin-anim" : ""} />
                  <span style={{ fontSize: "12px" }}>
                    Clim: <strong style={{ color: isOverheat ? "#38bdf8" : "#64748b" }}>{isOverheat ? "ACTIVE (Cooling)" : "VEILLE"}</strong>
                  </span>
                </div>
                <span style={{ fontSize: "12px" }}>
                  Lampe: <strong style={{ color: motionSalon ? "#facc15" : "#64748b" }}>{motionSalon ? "ALLUMÉE" : "ÉTEINTE"}</strong>
                </span>
              </div>
            </div>

            {/* ---------------- PIÈCE 3 : CHAMBRE (En bas à gauche) ---------------- */}
            <div style={{ background: "#0f172a", padding: "16px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div>
                <span style={{ fontSize: "15px", fontWeight: 700 }}>🛏️ CHAMBRE</span>
                <div style={{ fontSize: "11px", color: "#94a3b8" }}>Qualité d'air nocturne</div>
              </div>

              <div style={{ background: "#1e293b", padding: "10px", borderRadius: "8px", border: "1px solid #334155", fontSize: "12px" }}>
                <div>🌡️ Température: <strong>{data ? (data.temperature - 1.5).toFixed(1) : (simTemp - 1.5).toFixed(1)} °C</strong></div>
                <div style={{ marginTop: "4px" }}>🛡️ Sécurité Fenêtre: <strong style={{ color: "#10b981" }}>Verrouillée</strong></div>
              </div>

              <div style={{ background: "#090d16", padding: "8px 10px", borderRadius: "8px", fontSize: "12px", color: "#94a3b8" }}>
                Volet roulant: <strong>Automatique</strong>
              </div>
            </div>

            {/* ---------------- PIÈCE 4 : HALL & SÉCURITÉ CENTRALE (En bas à droite) ---------------- */}
            <div style={{
              background: isFire ? "rgba(153, 27, 27, 0.35)" : "#0f172a",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div>
                  <span style={{ fontSize: "15px", fontWeight: 700 }}>🚨 HALL & CENTRALE</span>
                  <div style={{ fontSize: "11px", color: "#94a3b8" }}>Alarme Générale & Évacuation</div>
                </div>
                <Bell size={20} color={isFire ? "#ef4444" : "#64748b"} />
              </div>

              <div style={{
                background: isFire ? "#ef4444" : "#1e293b",
                color: "#fff",
                padding: "12px",
                borderRadius: "10px",
                textAlign: "center",
                fontWeight: 700,
                fontSize: "13px"
              }}>
                {isFire ? "🔊 SIRÈNE INCENDIE EN COURS !" : "🟢 Aucune Alerte d'Évacuation"}
              </div>

              <div style={{ background: "#090d16", padding: "8px 10px", borderRadius: "8px", fontSize: "12px", display: "flex", justifyContent: "space-between" }}>
                <span>Porte d'entrée:</span>
                <strong style={{ color: isFire ? "#38bdf8" : "#10b981" }}>
                  {isFire ? "DÉVERROUILLÉE (Urgence)" : "VERROUILLÉE"}
                </strong>
              </div>
            </div>

          </div>
        </div>

        {/* ================= COLONNE 3 : JOURNAL DES DÉCISIONS & CAPTEURS ================= */}
        <div style={{ background: "#111827", borderRadius: "14px", border: "1px solid #1f2937", padding: "18px", display: "flex", flexDirection: "column", gap: "16px" }}>
          <h2 style={{ margin: 0, fontSize: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
            <Activity size={18} color="#34d399" /> Flux Temps Réel & Décisions
          </h2>

          {/* Règles Actives */}
          <div style={{ background: "#090d16", padding: "12px", borderRadius: "10px", border: "1px solid #1f2937", fontSize: "12px" }}>
            <div style={{ fontWeight: 700, color: "#9ca3af", marginBottom: "6px" }}>RÈGLES DU MOTEUR ACTIVES :</div>
            <div style={{ color: isOverheat ? "#fbbf24" : "#64748b" }}>• Si Temp &gt; 28°C ➔ Clim ON</div>
            <div style={{ color: isGas ? "#fb923c" : "#64748b" }}>• Si Gaz &gt; 300 ppb ➔ Fermer Vanne + Ventilo</div>
            <div style={{ color: isFire ? "#f87171" : "#64748b" }}>• Si Feu = 1 ou Temp &gt; 50°C ➔ Sirène + Évacuation</div>
          </div>

          {/* Historique des événements */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "380px", overflowY: "auto" }}>
            {history.length === 0 ? (
              <div style={{ fontSize: "13px", color: "#6b7280", textAlign: "center", padding: "20px" }}>
                Utilisez les curseurs à gauche ou lancez un scénario pour voir les décisions...
              </div>
            ) : (
              history.map((h, i) => (
                <div
                  key={i}
                  style={{
                    background: "#090d16",
                    padding: "10px",
                    borderRadius: "8px",
                    borderLeft: `4px solid ${h.decision.alert_level === "danger" ? "#ef4444" : h.decision.alert_level === "warning" ? "#f59e0b" : "#10b981"}`,
                    fontSize: "12px"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                    <span style={{ color: h.decision.alert_level === "danger" ? "#f87171" : h.decision.alert_level === "warning" ? "#fbbf24" : "#34d399" }}>
                      {h.decision.status}
                    </span>
                    <span style={{ color: "#6b7280", fontSize: "11px" }}>
                      {h.sensor_data.temperature.toFixed(1)}°C | {h.sensor_data.tvoc}ppb
                    </span>
                  </div>
                  <div style={{ color: "#cbd5e1", marginTop: "3px" }}>
                    ➔ Action: <strong>{h.decision.action}</strong>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>
    </div>
  );
}