import { useEffect, useState, useRef, useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Download,
  Fan,
  Flame,
  Home,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Snowflake,
  Square,
  Thermometer,
  Tv,
  Unlock,
  User,
  Volume2,
  VolumeX,
  Wind,
  Zap,
  Lightbulb,
  Cpu
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip
} from "recharts";
import "./App.css";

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
  ai_risk_score?: number;
}

interface TelemetryMessage {
  sensor_data: SensorData;
  decision: Decision;
  replayer_meta?: {
    index: number;
    total: number;
    speed: number;
  };
}

interface ChartPoint {
  time: string;
  temp: number;
  gas: number;
}

export default function App() {
  const [telemetry, setTelemetry] = useState<TelemetryMessage | null>(null);
  const [history, setHistory] = useState<TelemetryMessage[]>([]);
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [connected, setConnected] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [activeScenario, setActiveScenario] = useState<"normal" | "overheat" | "gas" | "fire" | "custom">("normal");

  // Mode: "sandbox" (Jeu Interactif) wla "dataset" (CSV Replayer)
  const [mode, setMode] = useState<"sandbox" | "dataset">("sandbox");
  const modeRef = useRef<"sandbox" | "dataset">(mode);
  modeRef.current = mode;

  // Replayer state
  const [replayerRunning, setReplayerRunning] = useState<boolean>(false);
  const [replayerPaused, setReplayerPaused] = useState<boolean>(false);
  const [replayerIndex, setReplayerIndex] = useState<number>(0);
  const [replayerTotal, setReplayerTotal] = useState<number>(62630);
  const [replayerSpeed, setReplayerSpeed] = useState<number>(1.0);

  // Valeurs Sandbox (contrôlées par l'utilisateur)
  const [simTemp, setSimTemp] = useState<number>(21.5);
  const [simHumidity, setSimHumidity] = useState<number>(48.0);
  const [simGas, setSimGas] = useState<number>(25);
  const [simEco2, setSimEco2] = useState<number>(410);
  const [simFire, setSimFire] = useState<number>(0);
  const [motionSalon, setMotionSalon] = useState<boolean>(true);

  const audioCtxRef = useRef<AudioContext | null>(null);

  // Audio SFX Synthesizer
  const playSound = (freq = 520, type: OscillatorType = "sine", duration = 0.08) => {
    if (!soundEnabled) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // AudioContext unavailable
    }
  };

  // Moteur de décision local instantané pour le mode Sandbox
  const computeDecision = (temp: number, tvoc: number, eco2: number, fire: number): Decision => {
    let ai_risk_score = 1.0;
    if (fire === 1 || temp > 50.0) {
      ai_risk_score = 99.8;
      return {
        status: "FIRE_EMERGENCY",
        action: "ALARME_ACTIVE + EVACUATION",
        alert_level: "danger",
        message: "Incendie critique détecté dans Cuisine !",
        ai_risk_score
      };
    } else if (tvoc > 300 || eco2 > 1000) {
      ai_risk_score = Math.min(96.0, Math.round(65.0 + (tvoc / 1200) * 30.0));
      return {
        status: "GAS_LEAK",
        action: "FERMETURE_VANNE + VENTILATION_ON",
        alert_level: "warning",
        message: "Pollution ou fuite de gaz dans Cuisine",
        ai_risk_score
      };
    } else if (temp > 28.0) {
      ai_risk_score = Math.min(48.0, Math.round(20.0 + ((temp - 28.0) / 22.0) * 25.0));
      return {
        status: "OVERHEAT",
        action: "CLIMATISATION_ON",
        alert_level: "warning",
        message: `Température élevée (${temp.toFixed(1)}°C)`,
        ai_risk_score
      };
    }
    ai_risk_score = Math.max(0.1, Math.round((temp / 28.0) * 4.0 * 10) / 10);
    return {
      status: "NORMAL",
      action: "AUCUNE",
      alert_level: "info",
      message: "Conditions normales",
      ai_risk_score
    };
  };

  // Connexion WebSocket avec VERROU LOGIQUE pour le mode Sandbox
  useEffect(() => {
    const ws = new WebSocket("ws://127.0.0.1:8000/ws");

    ws.onopen = () => setConnected(true);
    ws.onmessage = (event) => {
      try {
        const msg: TelemetryMessage = JSON.parse(event.data);

        // 🔒 VERROU LOGIQUE : En mode Sandbox, IGNORE les messages issus du Replayer CSV !
        if (modeRef.current === "sandbox" && msg.replayer_meta) {
          return;
        }

        setTelemetry(msg);

        if (msg.replayer_meta) {
          setReplayerIndex(msg.replayer_meta.index);
          setReplayerTotal(msg.replayer_meta.total);
          setReplayerSpeed(msg.replayer_meta.speed);
          setReplayerRunning(true);
        }

        setHistory((prev) => [msg, ...prev.slice(0, 24)]);

        const now = new Date();
        const timeLabel = `${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}`;

        setChartData((prev) => [
          ...prev.slice(-18),
          {
            time: timeLabel,
            temp: parseFloat(msg.sensor_data.temperature.toFixed(1)),
            gas: Math.round(msg.sensor_data.tvoc)
          }
        ]);

        if (msg.decision.alert_level === "danger") {
          playSound(880, "sawtooth", 0.18);
        }
      } catch (err) {
        console.error("Erreur WebSocket:", err);
      }
    };
    ws.onclose = () => setConnected(false);

    return () => ws.close();
  }, [soundEnabled]);

  // Envoi de la télémétrie en mode Sandbox avec mise à jour immédiate
  const updateSandbox = (temp: number, hum: number, tvoc: number, eco2: number, fire: number) => {
    const sensor_data: SensorData = {
      utc: Math.floor(Date.now() / 1000),
      temperature: temp,
      humidity: hum,
      tvoc: tvoc,
      eco2: eco2,
      raw_h2: 12500,
      fire_alarm: fire,
      room: "Cuisine"
    };
    const decision = computeDecision(temp, tvoc, eco2, fire);
    const newMsg: TelemetryMessage = { sensor_data, decision };

    // Mise à jour locale immédiate (0ms de latence visuelle)
    setTelemetry(newMsg);
    setHistory((prev) => [newMsg, ...prev.slice(0, 24)]);

    const now = new Date();
    const timeLabel = `${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}`;
    setChartData((prev) => [
      ...prev.slice(-18),
      {
        time: timeLabel,
        temp: parseFloat(temp.toFixed(1)),
        gas: Math.round(tvoc)
      }
    ]);

    // Envoi asynchrone au backend FastAPI
    fetch("http://127.0.0.1:8000/api/telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sensor_data)
    }).catch((e) => console.error(e));
  };

  // Déclencheur de scénario d'incident
  const triggerScenario = (type: "normal" | "overheat" | "gas" | "fire") => {
    setMode("sandbox");
    setActiveScenario(type);

    if (type === "normal") {
      playSound(440, "sine", 0.08);
      setSimTemp(21.5);
      setSimHumidity(50.0);
      setSimGas(20);
      setSimEco2(400);
      setSimFire(0);
      updateSandbox(21.5, 50.0, 20, 400, 0);
    } else if (type === "overheat") {
      playSound(580, "triangle", 0.1);
      setSimTemp(34.5);
      setSimHumidity(36.0);
      setSimGas(45);
      setSimEco2(460);
      setSimFire(0);
      updateSandbox(34.5, 36.0, 45, 460, 0);
    } else if (type === "gas") {
      playSound(320, "sawtooth", 0.12);
      setSimTemp(24.0);
      setSimHumidity(48.0);
      setSimGas(680);
      setSimEco2(1450);
      setSimFire(0);
      updateSandbox(24.0, 48.0, 680, 1450, 0);
    } else if (type === "fire") {
      playSound(880, "sawtooth", 0.22);
      setSimTemp(62.0);
      setSimHumidity(18.0);
      setSimGas(1200);
      setSimEco2(2500);
      setSimFire(1);
      updateSandbox(62.0, 18.0, 1200, 2500, 1);
    }
  };

  // Replayer API Actions
  const startReplayer = async (startIndex = replayerIndex, speed = replayerSpeed) => {
    try {
      await fetch(`http://127.0.0.1:8000/api/replayer/start?start_index=${startIndex}&speed=${speed}`, { method: "POST" });
      setReplayerRunning(true);
      setReplayerPaused(false);
      playSound(600, "sine", 0.08);
    } catch (e) {
      console.error(e);
    }
  };

  const pauseReplayer = async () => {
    try {
      await fetch("http://127.0.0.1:8000/api/replayer/pause", { method: "POST" });
      setReplayerPaused(true);
      playSound(400, "sine", 0.08);
    } catch (e) {
      console.error(e);
    }
  };

  const resumeReplayer = async () => {
    try {
      await fetch("http://127.0.0.1:8000/api/replayer/resume", { method: "POST" });
      setReplayerPaused(false);
      playSound(500, "sine", 0.08);
    } catch (e) {
      console.error(e);
    }
  };

  const stopReplayer = async () => {
    try {
      await fetch("http://127.0.0.1:8000/api/replayer/stop", { method: "POST" });
      setReplayerRunning(false);
      setReplayerPaused(false);
      playSound(300, "sine", 0.1);
    } catch (e) {
      console.error(e);
    }
  };

  const jumpReplayer = async (index: number) => {
    try {
      await fetch(`http://127.0.0.1:8000/api/replayer/jump?index=${index}`, { method: "POST" });
      setReplayerIndex(index);
      playSound(700, "sine", 0.08);
      if (!replayerRunning) {
        startReplayer(index, replayerSpeed);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const changeSpeed = async (speed: number) => {
    try {
      await fetch(`http://127.0.0.1:8000/api/replayer/speed?speed=${speed}`, { method: "POST" });
      setReplayerSpeed(speed);
      playSound(650, "sine", 0.06);
    } catch (e) {
      console.error(e);
    }
  };

  // Export JSON Logs
  const exportSessionLog = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(history, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `smart_home_telemetry_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Données actives (soit du simulateur local en Sandbox, soit du Replayer en mode Dataset)
  const currentTemp = mode === "sandbox" ? simTemp : telemetry?.sensor_data.temperature ?? simTemp;
  const currentGas = mode === "sandbox" ? simGas : telemetry?.sensor_data.tvoc ?? simGas;
  const currentEco2 = mode === "sandbox" ? simEco2 : telemetry?.sensor_data.eco2 ?? simEco2;
  const currentHumidity = mode === "sandbox" ? simHumidity : telemetry?.sensor_data.humidity ?? simHumidity;
  const currentFire = mode === "sandbox" ? simFire : telemetry?.sensor_data.fire_alarm ?? simFire;

  const activeDecision = useMemo(() => {
    if (mode === "sandbox") {
      return computeDecision(simTemp, simGas, simEco2, simFire);
    }
    return telemetry?.decision ?? computeDecision(currentTemp, currentGas, currentEco2, currentFire);
  }, [mode, simTemp, simGas, simEco2, simFire, telemetry, currentTemp, currentGas, currentEco2, currentFire]);

  const isFire = activeDecision.status === "FIRE_EMERGENCY" || currentFire === 1;
  const isGas = activeDecision.status === "GAS_LEAK" || (!isFire && (currentGas > 300 || currentEco2 > 1000));
  const isOverheat = activeDecision.status === "OVERHEAT" || (!isFire && !isGas && currentTemp > 28.0);
  const aiRiskScore = activeDecision.ai_risk_score !== undefined 
    ? activeDecision.ai_risk_score 
    : (isFire ? 99.8 : isGas ? 78.5 : isOverheat ? 38.0 : 0.8);

  return (
    <div className="sims-app-container">
      {/* ================= TOP HEADER BAR ================= */}
      <header className="sims-header">
        <div className="sims-brand">
          <div className="brand-icon-house">
            <Home size={24} />
          </div>
          <div className="brand-text">
            <h1>
              AURA // Smart Home Digital Twin
              <span className="brand-badge">Vue Architecturale 2D</span>
            </h1>
            <div className="brand-sub">
              Simulation réaliste & moteur de décision IoT en temps réel
            </div>
          </div>
        </div>

        <div className="header-right">
          {/* Audio toggle */}
          <button
            onClick={() => {
              setSoundEnabled(!soundEnabled);
              playSound(500, "sine", 0.05);
            }}
            className="mode-tab-btn"
            style={{ border: "1px solid var(--border-light)" }}
            title={soundEnabled ? "Couper le son" : "Activer le son"}
          >
            {soundEnabled ? <Volume2 size={16} color="#0284c7" /> : <VolumeX size={16} color="#94a3b8" />}
            {soundEnabled ? "Audio ON" : "Mute"}
          </button>

          {/* Mode Switcher */}
          <div className="mode-pill-group">
            <button
              onClick={() => {
                setMode("sandbox");
                playSound(400, "sine", 0.05);
              }}
              className={`mode-tab-btn ${mode === "sandbox" ? "active" : ""}`}
            >
              <Sliders size={14} />
              Mode Sandbox (Interactif)
            </button>
            <button
              onClick={() => {
                setMode("dataset");
                playSound(400, "sine", 0.05);
              }}
              className={`mode-tab-btn ${mode === "dataset" ? "active" : ""}`}
            >
              <Activity size={14} />
              Replayer CSV (Dataset)
            </button>
          </div>

          {/* Status pill */}
          <div className="connection-chip">
            <div className={`dot-beacon ${connected ? "online" : "offline"}`} />
            <span style={{ color: connected ? "#10b981" : "#ef4444" }}>
              {connected ? "WebSocket En Ligne" : "Hors Ligne"}
            </span>
          </div>
        </div>
      </header>

      {/* ================= 3-COLUMN MAIN LAYOUT ================= */}
      <div className="sims-main-grid">

        {/* ---------------- COLUMN 1: CONTRÔLES & INCIDENTS ---------------- */}
        <aside className="sims-panel-card">
          <div className="panel-title-bar">
            <div className="panel-title-left">
              <div className="icon-box-small">
                <Sliders size={18} />
              </div>
              <div>
                <div className="title-text-main">
                  {mode === "sandbox" ? "Simulateur d'Environnement" : "Contrôles du Replayer CSV"}
                </div>
                <div className="title-text-sub">
                  {mode === "sandbox" ? "Verrou Sandbox Actif (Sliders prioritaires)" : "Rejeu de données réelles (62 630 lignes)"}
                </div>
              </div>
            </div>
            <span className="brand-badge" style={{ textTransform: "uppercase" }}>
              {mode}
            </span>
          </div>

          {mode === "sandbox" ? (
            <>
              {/* Scénarios Prédéfinis */}
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                  Lancer un Incident :
                </span>

                <div className="scenarios-2x2">
                  <button
                    onClick={() => triggerScenario("normal")}
                    className={`incident-card-btn ${activeScenario === "normal" ? "active" : ""}`}
                    style={{ "--btn-color": "#10b981", "--btn-bg": "#ecfdf5", "--btn-shadow": "rgba(16, 185, 129, 0.15)" } as React.CSSProperties}
                  >
                    <div className="incident-top-row">
                      <span>État Normal</span>
                      <RotateCcw size={14} color="#10b981" />
                    </div>
                    <span className="incident-sub-info">21.5°C • 20 ppb</span>
                  </button>

                  <button
                    onClick={() => triggerScenario("overheat")}
                    className={`incident-card-btn ${activeScenario === "overheat" ? "active" : ""}`}
                    style={{ "--btn-color": "#f59e0b", "--btn-bg": "#fffbeb", "--btn-shadow": "rgba(245, 158, 11, 0.15)" } as React.CSSProperties}
                  >
                    <div className="incident-top-row">
                      <span>Surchauffe</span>
                      <Thermometer size={14} color="#f59e0b" />
                    </div>
                    <span className="incident-sub-info">34.5°C • Clim ON</span>
                  </button>

                  <button
                    onClick={() => triggerScenario("gas")}
                    className={`incident-card-btn ${activeScenario === "gas" ? "active" : ""}`}
                    style={{ "--btn-color": "#ea580c", "--btn-bg": "#fff7ed", "--btn-shadow": "rgba(234, 88, 12, 0.15)" } as React.CSSProperties}
                  >
                    <div className="incident-top-row">
                      <span>Fuite Gaz</span>
                      <Wind size={14} color="#ea580c" />
                    </div>
                    <span className="incident-sub-info">680 ppb • Vanne Lock</span>
                  </button>

                  <button
                    onClick={() => triggerScenario("fire")}
                    className={`incident-card-btn ${activeScenario === "fire" ? "active" : ""}`}
                    style={{ "--btn-color": "#ef4444", "--btn-bg": "#fef2f2", "--btn-shadow": "rgba(239, 68, 68, 0.15)" } as React.CSSProperties}
                  >
                    <div className="incident-top-row">
                      <span>Feu Critique</span>
                      <Flame size={14} color="#ef4444" />
                    </div>
                    <span className="incident-sub-info">62°C • Sirène Max</span>
                  </button>
                </div>
              </div>

              {/* Sliders Manuels */}
              <div className="sliders-box-sims">
                <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                  Ajuster les Paramètres Physiques :
                </span>

                {/* Slider Température */}
                <div className="slider-unit-sims">
                  <div className="slider-unit-header">
                    <div className="slider-label">
                      <Thermometer size={14} color={simTemp > 28 ? "#f59e0b" : "#0284c7"} />
                      <span>Température Ambiante</span>
                    </div>
                    <span
                      className="slider-badge-val"
                      style={{ color: simTemp > 50 ? "#ef4444" : simTemp > 28 ? "#f59e0b" : "#0284c7" }}
                    >
                      {simTemp.toFixed(1)} °C
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-5"
                    max="75"
                    step="0.5"
                    value={simTemp}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setSimTemp(v);
                      setActiveScenario("custom");
                      updateSandbox(v, simHumidity, simGas, simEco2, simFire);
                    }}
                  />
                  <div className="slider-scale-limits">
                    <span>-5°C</span>
                    <span style={{ color: "#f59e0b" }}>Clim &gt; 28°C</span>
                    <span style={{ color: "#ef4444" }}>Feu &gt; 50°C</span>
                    <span>75°C</span>
                  </div>
                </div>

                {/* Slider Gaz TVOC */}
                <div className="slider-unit-sims">
                  <div className="slider-unit-header">
                    <div className="slider-label">
                      <Wind size={14} color={simGas > 300 ? "#ef4444" : "#10b981"} />
                      <span>Concentration Gaz (TVOC)</span>
                    </div>
                    <span
                      className="slider-badge-val"
                      style={{ color: simGas > 300 ? "#ef4444" : "#10b981" }}
                    >
                      {simGas} ppb
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1500"
                    step="10"
                    value={simGas}
                    onChange={(e) => {
                      const v = parseInt(e.target.value);
                      setSimGas(v);
                      setActiveScenario("custom");
                      updateSandbox(simTemp, simHumidity, v, simEco2, simFire);
                    }}
                  />
                  <div className="slider-scale-limits">
                    <span>0 ppb</span>
                    <span style={{ color: "#ef4444" }}>Alerte: 300 ppb</span>
                    <span>1500 ppb</span>
                  </div>
                </div>

                {/* Slider eCO2 */}
                <div className="slider-unit-sims">
                  <div className="slider-unit-header">
                    <div className="slider-label">
                      <Activity size={14} color={simEco2 > 1000 ? "#f59e0b" : "#6366f1"} />
                      <span>Niveau eCO2</span>
                    </div>
                    <span
                      className="slider-badge-val"
                      style={{ color: simEco2 > 1000 ? "#f59e0b" : "#6366f1" }}
                    >
                      {simEco2} ppm
                    </span>
                  </div>
                  <input
                    type="range"
                    min="400"
                    max="3000"
                    step="25"
                    value={simEco2}
                    onChange={(e) => {
                      const v = parseInt(e.target.value);
                      setSimEco2(v);
                      setActiveScenario("custom");
                      updateSandbox(simTemp, simHumidity, simGas, v, simFire);
                    }}
                  />
                </div>

                {/* Slider Humidité */}
                <div className="slider-unit-sims">
                  <div className="slider-unit-header">
                    <div className="slider-label">
                      <Activity size={14} color="#0284c7" />
                      <span>Humidité</span>
                    </div>
                    <span className="slider-badge-val" style={{ color: "#0284c7" }}>
                      {simHumidity.toFixed(0)} %
                    </span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="95"
                    step="1"
                    value={simHumidity}
                    onChange={(e) => {
                      const v = parseInt(e.target.value);
                      setSimHumidity(v);
                      setActiveScenario("custom");
                      updateSandbox(simTemp, v, simGas, simEco2, simFire);
                    }}
                  />
                </div>
              </div>

              {/* Toggle Présence Personnage Salon */}
              <button
                onClick={() => {
                  setMotionSalon(!motionSalon);
                  playSound(motionSalon ? 350 : 650, "sine", 0.06);
                }}
                className="mode-tab-btn"
                style={{
                  justifyContent: "space-between",
                  padding: "12px 14px",
                  borderRadius: "10px",
                  background: motionSalon ? "#fef3c7" : "#f8fafc",
                  border: `1.5px solid ${motionSalon ? "#f59e0b" : "var(--border-light)"}`,
                  color: "#0f172a"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <User size={18} color={motionSalon ? "#d97706" : "#94a3b8"} />
                  <span style={{ fontWeight: 800 }}>Personnage au Salon (PIR)</span>
                </div>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "11px",
                    fontWeight: 800,
                    padding: "2px 8px",
                    borderRadius: "6px",
                    background: motionSalon ? "#f59e0b" : "#e2e8f0",
                    color: motionSalon ? "#ffffff" : "#64748b"
                  }}
                >
                  {motionSalon ? "PRÉSENT (LAMPE ON)" : "ABSENT"}
                </span>
              </button>
            </>
          ) : (
            /* Mode Dataset Replayer */
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ background: "#f8fafc", padding: "12px", borderRadius: "10px", border: "1px solid var(--border-light)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: 700 }}>
                  <span>Progression du Jeu de Données :</span>
                  <span style={{ color: "#0284c7", fontFamily: "var(--font-mono)" }}>
                    {replayerIndex} / {replayerTotal}
                  </span>
                </div>
                <div style={{ height: "8px", background: "#e2e8f0", borderRadius: "4px", overflow: "hidden", marginTop: "8px" }}>
                  <div
                    style={{
                      width: `${(replayerIndex / (replayerTotal || 1)) * 100}%`,
                      height: "100%",
                      background: "#0284c7"
                    }}
                  />
                </div>
              </div>

              {/* Boutons Lecture / Pause / Stop */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
                {!replayerRunning || replayerPaused ? (
                  <button
                    onClick={() => (replayerPaused ? resumeReplayer() : startReplayer())}
                    className="mode-tab-btn"
                    style={{ justifyContent: "center", background: "#10b981", color: "#fff", fontWeight: 800 }}
                  >
                    <Play size={14} /> Lecture
                  </button>
                ) : (
                  <button
                    onClick={pauseReplayer}
                    className="mode-tab-btn"
                    style={{ justifyContent: "center", background: "#f59e0b", color: "#fff", fontWeight: 800 }}
                  >
                    <Pause size={14} /> Pause
                  </button>
                )}

                <button
                  onClick={stopReplayer}
                  className="mode-tab-btn"
                  style={{ justifyContent: "center", background: "#ef4444", color: "#fff", fontWeight: 800 }}
                >
                  <Square size={14} /> Stop
                </button>

                <button
                  onClick={() => jumpReplayer(0)}
                  className="mode-tab-btn"
                  style={{ justifyContent: "center", border: "1px solid var(--border-light)" }}
                >
                  <RotateCcw size={14} /> Reset
                </button>
              </div>

              {/* Vitesse */}
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-muted)" }}>Vitesse :</span>
                {[1, 2, 5, 10].map((s) => (
                  <button
                    key={s}
                    onClick={() => changeSpeed(s)}
                    className={`mode-tab-btn ${replayerSpeed === s ? "active" : ""}`}
                    style={{ flex: 1, padding: "4px 8px", fontSize: "11px", border: "1px solid var(--border-light)" }}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              {/* Saut d'incident */}
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "10px" }}>
                <button
                  onClick={() => jumpReplayer(3170)}
                  className="mode-tab-btn"
                  style={{ background: "#fef2f2", color: "#ef4444", border: "1.5px solid #fca5a5", justifyContent: "center", fontWeight: 800 }}
                >
                  🔥 Sauter Directement à l'Incendie (Row 3170)
                </button>
                <button
                  onClick={() => jumpReplayer(0)}
                  className="mode-tab-btn"
                  style={{ background: "#ecfdf5", color: "#10b981", border: "1.5px solid #6ee7b7", justifyContent: "center", fontWeight: 800 }}
                >
                  🟢 Sauter à l'État Normal (Row 0)
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* ---------------- COLUMN 2: PLAN ARCHITECTURAL 2D DE MAISON ---------------- */}
        <main className="sims-panel-card" style={{ padding: "14px", gap: "12px" }}>
          
          {/* Bannière de Décision Supérieure */}
          <div className={`decision-hero-banner ${isFire ? "danger" : isGas || isOverheat ? "warning" : "nominal"}`}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {isFire ? (
                <ShieldAlert size={28} color="#ef4444" />
              ) : isGas || isOverheat ? (
                <AlertTriangle size={28} color="#f59e0b" />
              ) : (
                <CheckCircle2 size={28} color="#10b981" />
              )}
              <div>
                <div style={{ fontSize: "11px", textTransform: "uppercase", fontWeight: 800, letterSpacing: "0.06em", opacity: 0.8 }}>
                  MOTEUR DE DÉCISION IOT • ÉTAT MAISON
                </div>
                <div className="decision-main-desc">
                  {activeDecision.status} : {activeDecision.message}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              {/* Jauge / Badge Prédiction IA (XGBoost) */}
              <div
                className="ai-prediction-badge"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  background: "rgba(255, 255, 255, 0.95)",
                  border: `1.5px solid ${aiRiskScore > 75 ? "#fca5a5" : aiRiskScore > 35 ? "#fde68a" : "#86efac"}`,
                  borderRadius: "8px",
                  padding: "5px 10px",
                  boxShadow: "0 1px 3px rgba(0, 0, 0, 0.05)"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                  <Cpu size={14} color={aiRiskScore > 75 ? "#ef4444" : aiRiskScore > 35 ? "#d97706" : "#16a34a"} />
                  <span style={{ fontSize: "11px", fontWeight: 800, color: "#475569" }}>
                    Prédiction IA (XGBoost) :
                  </span>
                </div>
                <span
                  style={{
                    fontSize: "13px",
                    fontWeight: 900,
                    fontFamily: "var(--font-mono)",
                    color: aiRiskScore > 75 ? "#ef4444" : aiRiskScore > 35 ? "#d97706" : "#16a34a"
                  }}
                >
                  {aiRiskScore}%
                </span>
                {/* Mini Jauge Visuelle */}
                <div style={{ width: "42px", height: "6px", background: "#e2e8f0", borderRadius: "3px", overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(3, aiRiskScore))}%`,
                      height: "100%",
                      background: aiRiskScore > 75 ? "#ef4444" : aiRiskScore > 35 ? "#f59e0b" : "#22c55e",
                      transition: "width 0.3s ease"
                    }}
                  />
                </div>
              </div>

              <div className="decision-action-badge">
                <Zap size={14} color="#f59e0b" />
                <span>ACTIONNEUR :</span>
                <strong style={{ color: isFire ? "#ef4444" : isGas || isOverheat ? "#b45309" : "#065f46" }}>
                  {activeDecision.action}
                </strong>
              </div>
            </div>
          </div>

          {/* ================= PLAN 2D DE MAISON (STYLE THE SIMS) ================= */}
          <div className="architectural-house-plan">

            {/* ---------------- 1. CUISINE (Haut Gauche) ---------------- */}
            <div className="sims-room room-kitchen">
              {/* Header de pièce */}
              <div className="room-tagline-bar">
                <div className="room-title-tag">
                  <Flame size={15} color={isFire ? "#ef4444" : "#f59e0b"} />
                  <span>CUISINE</span>
                </div>
                <span
                  className="room-state-pill"
                  style={{
                    background: isFire ? "#fee2e2" : isGas ? "#fef3c7" : "#ecfdf5",
                    color: isFire ? "#ef4444" : isGas ? "#d97706" : "#10b981"
                  }}
                >
                  {isFire ? "FEU EN COURS !" : isGas ? "FUITE DE GAZ" : "SÉCURISÉE"}
                </span>
              </div>

              {/* MEUBLES SVG & ANIMATIONS CUISINE */}
              <div className="kitchen-furnishings-layer">
                {/* Plan de travail en L avec évier et cuisinière */}
                <div className="kitchen-countertop">
                  {/* Évier inox */}
                  <div className="kitchen-sink">
                    <svg width="24" height="20" viewBox="0 0 24 20" fill="none">
                      <rect x="2" y="2" width="20" height="16" rx="2" stroke="#64748b" strokeWidth="2" fill="#e2e8f0" />
                      <circle cx="12" cy="10" r="3" fill="#94a3b8" />
                      <path d="M12 2V6" stroke="#475569" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </div>

                  {/* Cuisinière 4 feux */}
                  <div className="kitchen-stove">
                    <div className="stove-burner" />
                    <div className="stove-burner" />
                    <div className="stove-burner" />
                    <div className="stove-burner" />

                    {/* 🔥 FLAMMES ANIMÉES AU-DESSUS DE LA CUISINIÈRE */}
                    {isFire && (
                      <div className="stove-flames-animated">
                        <svg className="fire-tongue-svg" viewBox="0 0 24 32">
                          <path d="M12 0C12 8 20 12 20 20C20 26.6 15.4 32 10 32C4.6 32 0 26.6 0 20C0 14 6 10 8 4C9 8 11 10 12 0Z" fill="url(#fireGrad)" />
                          <defs>
                            <linearGradient id="fireGrad" x1="0" y1="1" x2="0" y2="0">
                              <stop offset="0%" stopColor="#ef4444" />
                              <stop offset="70%" stopColor="#f59e0b" />
                              <stop offset="100%" stopColor="#fef08a" />
                            </linearGradient>
                          </defs>
                        </svg>
                        <svg className="fire-tongue-svg" viewBox="0 0 24 32">
                          <path d="M12 0C12 8 20 12 20 20C20 26.6 15.4 32 10 32C4.6 32 0 26.6 0 20C0 14 6 10 8 4C9 8 11 10 12 0Z" fill="url(#fireGrad)" />
                        </svg>
                        <svg className="fire-tongue-svg" viewBox="0 0 24 32">
                          <path d="M12 0C12 8 20 12 20 20C20 26.6 15.4 32 10 32C4.6 32 0 26.6 0 20C0 14 6 10 8 4C9 8 11 10 12 0Z" fill="url(#fireGrad)" />
                        </svg>
                      </div>
                    )}
                  </div>
                </div>

                {/* 💨 NUAGE DE GAZ TOXIQUE ANIMÉ (quand TVOC > 300) */}
                {isGas && !isFire && (
                  <div className="gas-fumes-overlay">
                    <div className="gas-puff-cloud" style={{ width: "130px", height: "90px", top: "50px", left: "20px" }} />
                    <div className="gas-puff-cloud" style={{ width: "100px", height: "70px", top: "80px", left: "80px", animationDelay: "1s" }} />
                  </div>
                )}

                {/* Réfrigérateur double porte */}
                <div className="kitchen-fridge">
                  <div className="fridge-handle" />
                  <div style={{ height: "1px", background: "#cbd5e1", margin: "14px 0" }} />
                  <div className="fridge-handle" />
                </div>
              </div>

              {/* Capteurs Cuisine au centre */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", position: "relative", zIndex: 6, margin: "auto 0" }}>
                <div style={{ background: "rgba(255,255,255,0.9)", border: "1px solid var(--border-light)", borderRadius: "8px", padding: "8px" }}>
                  <div style={{ fontSize: "10px", fontWeight: 800, color: "#64748b" }}>CAPTEUR GAZ MQ-2</div>
                  <div style={{ fontSize: "16px", fontWeight: 800, color: currentGas > 300 ? "#ef4444" : "#0f172a" }}>
                    {currentGas} <span style={{ fontSize: "11px", fontWeight: 500 }}>ppb</span>
                  </div>
                  <div style={{ fontSize: "10px", color: "#64748b" }}>eCO2: {currentEco2} ppm</div>
                </div>

                <div style={{ background: "rgba(255,255,255,0.9)", border: "1px solid var(--border-light)", borderRadius: "8px", padding: "8px" }}>
                  <div style={{ fontSize: "10px", fontWeight: 800, color: "#64748b" }}>CAPTEUR TEMP DHT-22</div>
                  <div style={{ fontSize: "16px", fontWeight: 800, color: currentTemp > 50 ? "#ef4444" : currentTemp > 28 ? "#f59e0b" : "#0f172a" }}>
                    {currentTemp.toFixed(1)} <span style={{ fontSize: "11px", fontWeight: 500 }}>°C</span>
                  </div>
                  <div style={{ fontSize: "10px", color: "#64748b" }}>Hum: {currentHumidity.toFixed(0)}%</div>
                </div>
              </div>

              {/* Actionneurs Cuisine (Vanne Gaz & Hotte d'extraction) */}
              <div className="room-bottom-actuators-bar">
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  {isFire || isGas ? <Lock size={15} color="#ef4444" /> : <Unlock size={15} color="#10b981" />}
                  <span>Vanne Gaz :</span>
                  <span
                    className="actuator-micro-tag"
                    style={{
                      background: isFire || isGas ? "#fee2e2" : "#ecfdf5",
                      color: isFire || isGas ? "#ef4444" : "#10b981"
                    }}
                  >
                    {isFire || isGas ? "FERMÉE (Sécurité)" : "OUVERTE"}
                  </span>
                </div>

                {/* 🌀 VENTILATEUR QUI TOURNE VISUELLEMENT */}
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Fan
                    size={16}
                    color={isFire || isGas ? "#0284c7" : "#94a3b8"}
                    className={isFire || isGas ? "spin-fan-anim" : ""}
                  />
                  <span>Hotte :</span>
                  <span
                    className="actuator-micro-tag"
                    style={{
                      background: isFire || isGas ? "#e0f2fe" : "#f1f5f9",
                      color: isFire || isGas ? "#0284c7" : "#64748b"
                    }}
                  >
                    {isFire || isGas ? "ON (Extraction 100%)" : "OFF"}
                  </span>
                </div>
              </div>
            </div>

            {/* ---------------- 2. SALON (Haut Droite) ---------------- */}
            <div className="sims-room room-living">
              {/* CÔNE DE LUMIÈRE CHAUDE QUAND LA LAMPE EST ALLUMÉE */}
              {motionSalon && <div className="living-lamp-glow" />}

              {/* Header de pièce */}
              <div className="room-tagline-bar">
                <div className="room-title-tag">
                  <Tv size={15} color="#0284c7" />
                  <span>SALON & DÉTENTE</span>
                </div>
                <span
                  className="room-state-pill"
                  style={{
                    background: motionSalon ? "#fef3c7" : "#f1f5f9",
                    color: motionSalon ? "#d97706" : "#64748b"
                  }}
                >
                  {motionSalon ? "PRÉSENCE DÉTECTÉE" : "VIDE"}
                </span>
              </div>

              {/* MEUBLES DU SALON */}
              {/* Climatiseur mural */}
              <div className="wall-ac-unit">
                <span style={{ fontSize: "9px", fontWeight: 800, color: "#64748b" }}>CLIMATISEUR INVERTER</span>
                <Snowflake
                  size={14}
                  color={isOverheat ? "#0284c7" : "#94a3b8"}
                  className={isOverheat ? "spin-fan-anim" : ""}
                />
              </div>

              {/* ❄️ ONDES D'AIR FROID BLEU SOUFFLÉES DANS LE SALON (Temp > 28°C) */}
              {isOverheat && (
                <div className="ac-cold-airflow">
                  <div className="cold-breeze-line" />
                  <div className="cold-breeze-line" />
                  <div className="cold-breeze-line" />
                </div>
              )}

              {/* Tapis, Canapé & Table basse */}
              <div className="living-rug" />
              <div className="living-sofa">CANAPÉ</div>
              <div className="living-coffee-table" />
              <div className="living-tv-unit">SMART TV 65"</div>

              {/* 💡 LAMPE SUR PIED ÉCLAIRANTE */}
              <div
                className="living-floor-lamp"
                style={{
                  background: motionSalon ? "#facc15" : "#cbd5e1",
                  borderColor: motionSalon ? "#ca8a04" : "#94a3b8",
                  boxShadow: motionSalon ? "0 0 20px rgba(250, 204, 21, 0.9)" : "none"
                }}
              >
                <Lightbulb size={16} color={motionSalon ? "#713f12" : "#64748b"} />
              </div>

              {/* 🚶 PERSONNAGE SIMS VISIBLE DANS LE SALON */}
              {motionSalon && (
                <div className="sims-character-avatar">
                  <div className="person-speech-bubble">
                    Bonjour ! 😊
                  </div>
                  <div className="person-figure-circle">
                    <User size={18} />
                  </div>
                </div>
              )}

              {/* Actionneurs Salon (Clim & Éclairage) */}
              <div className="room-bottom-actuators-bar">
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Snowflake size={15} color={isOverheat ? "#0284c7" : "#94a3b8"} />
                  <span>Clim :</span>
                  <span
                    className="actuator-micro-tag"
                    style={{
                      background: isOverheat ? "#e0f2fe" : "#f1f5f9",
                      color: isOverheat ? "#0284c7" : "#64748b"
                    }}
                  >
                    {isOverheat ? "ACTIF (Refroidissement)" : "VEILLE"}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Lightbulb size={15} color={motionSalon ? "#d97706" : "#94a3b8"} />
                  <span>Lampe :</span>
                  <span
                    className="actuator-micro-tag"
                    style={{
                      background: motionSalon ? "#fef3c7" : "#f1f5f9",
                      color: motionSalon ? "#d97706" : "#64748b"
                    }}
                  >
                    {motionSalon ? "ALLUMÉE (Jaune Chaud)" : "ÉTEINTE"}
                  </span>
                </div>
              </div>
            </div>

            {/* ---------------- 3. CHAMBRE (Bas Gauche) ---------------- */}
            <div className="sims-room room-bedroom">
              <div className="room-tagline-bar">
                <div className="room-title-tag">
                  <span>CHAMBRE PARENTALE</span>
                </div>
                <span className="room-state-pill" style={{ background: "#ecfdf5", color: "#10b981" }}>
                  CONFORT NOCTURNE
                </span>
              </div>

              {/* Meubles Chambre (Grand Lit avec oreillers & tables de nuit) */}
              <div className="bedroom-bed">
                <div className="bed-pillow-row">
                  <div className="bed-pillow" />
                  <div className="bed-pillow" />
                </div>
                <div className="bed-blanket" />
              </div>
              <div className="bedroom-nightstand" />

              <div style={{ background: "rgba(255,255,255,0.85)", padding: "8px 12px", borderRadius: "8px", border: "1px solid var(--border-light)", margin: "auto 0", width: "fit-content" }}>
                <span style={{ fontSize: "11px", color: "#64748b" }}>Micro-climat interne : </span>
                <strong style={{ fontSize: "13px", color: "#0f172a" }}>{(currentTemp - 1.2).toFixed(1)} °C</strong>
              </div>

              <div className="room-bottom-actuators-bar">
                <span>Volets motorisés :</span>
                <span className="actuator-micro-tag" style={{ background: "#f1f5f9", color: "#64748b" }}>
                  AUTOMATIQUES (Nuit)
                </span>
              </div>
            </div>

            {/* ---------------- 4. SAS D'ENTRÉE & ÉVACUATION (Bas Droite) ---------------- */}
            <div className="sims-room room-entrance">
              <div className="room-tagline-bar">
                <div className="room-title-tag">
                  <Bell size={15} color={isFire ? "#ef4444" : "#64748b"} />
                  <span>SAS D'ENTRÉE & SÉCURITÉ</span>
                </div>
                <span
                  className="room-state-pill"
                  style={{
                    background: isFire ? "#fee2e2" : "#ecfdf5",
                    color: isFire ? "#ef4444" : "#10b981"
                  }}
                >
                  {isFire ? "ÉVACUATION EN COURS" : "ALARME ARMÉE"}
                </span>
              </div>

              {/* Sirène d'évacuation clignotante */}
              <div className={`siren-alarm-fixture ${isFire ? "flashing" : ""}`}>
                <Bell size={18} />
              </div>

              {/* 🚪 PORTE D'ENTRÉE AVEC ANIMATION D'OUVERTURE SUR INCENDIE */}
              <div className={`entrance-door-component ${isFire ? "open" : ""}`}>
                {isFire ? "PORTE OUVERTE (URGENCE)" : "PORTE FERMÉE"}
              </div>

              <div style={{ background: isFire ? "#fee2e2" : "#ffffff", border: `1px solid ${isFire ? "#fca5a5" : "var(--border-light)"}`, padding: "10px", borderRadius: "8px", textAlign: "center", margin: "auto 0" }}>
                <div style={{ fontSize: "12px", fontWeight: 800, color: isFire ? "#ef4444" : "#10b981" }}>
                  {isFire ? "🚨 SIRÈNE 110dB ACTIVE : ÉVACUEZ !" : "SAS D'ENTRÉE SÉCURISÉ"}
                </div>
                <div style={{ fontSize: "10px", color: "#64748b", marginTop: "2px" }}>
                  {isFire ? "Issue de secours déverrouillée automatiquement" : "Détection intrusion et incendie 24/7"}
                </div>
              </div>

              <div className="room-bottom-actuators-bar">
                <span>Accès Principal :</span>
                <span
                  className="actuator-micro-tag"
                  style={{
                    background: isFire ? "#e0f2fe" : "#ecfdf5",
                    color: isFire ? "#0284c7" : "#10b981"
                  }}
                >
                  {isFire ? "DÉVERROUILLÉ (URGENCE)" : "VERROUILLÉ"}
                </span>
              </div>
            </div>

          </div>
        </main>

        {/* ---------------- COLUMN 3: TÉLÉMÉTRIE & JOURNAL D'AUDIT ---------------- */}
        <aside className="sims-panel-card">
          <div className="panel-title-bar">
            <div className="panel-title-left">
              <div className="icon-box-small">
                <Activity size={18} />
              </div>
              <div>
                <div className="title-text-main">Télémétrie & Décisions</div>
                <div className="title-text-sub">Historique des 20 derniers points</div>
              </div>
            </div>
            <button
              onClick={exportSessionLog}
              className="mode-tab-btn"
              style={{ border: "1px solid var(--border-light)", padding: "4px 10px", fontSize: "11px" }}
              title="Exporter les logs en JSON"
            >
              <Download size={13} /> Export
            </button>
          </div>

          {/* Sparkline Recharts claire */}
          <div style={{ background: "#f8fafc", border: "1px solid var(--border-light)", borderRadius: "10px", padding: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: 700, marginBottom: "6px" }}>
              <span style={{ color: "#0284c7" }}>● Température (°C)</span>
              <span style={{ color: "#ef4444" }}>● Gaz TVOC (ppb)</span>
            </div>

            <div style={{ width: "100%", height: "130px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData.length > 0 ? chartData : [{ time: "00", temp: 21.5, gas: 25 }]}>
                  <defs>
                    <linearGradient id="simsBlueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284c7" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="simsRedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" hide />
                  <YAxis yAxisId="t" hide domain={["auto", "auto"]} />
                  <YAxis yAxisId="g" orientation="right" hide domain={["auto", "auto"]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#ffffff",
                      borderColor: "#cbd5e1",
                      borderRadius: "8px",
                      fontSize: "11px",
                      fontFamily: "var(--font-mono)"
                    }}
                  />
                  <Area
                    yAxisId="t"
                    type="monotone"
                    dataKey="temp"
                    stroke="#0284c7"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#simsBlueGrad)"
                  />
                  <Area
                    yAxisId="g"
                    type="monotone"
                    dataKey="gas"
                    stroke="#ef4444"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#simsRedGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Règles d'Inférence Actives */}
          <div style={{ background: "#f8fafc", border: "1px solid var(--border-light)", borderRadius: "10px", padding: "12px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
              Règles du Moteur en Direct :
            </span>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "6px 8px",
                borderRadius: "6px",
                background: isOverheat ? "#fffbeb" : "#ffffff",
                borderLeft: `3px solid ${isOverheat ? "#f59e0b" : "#cbd5e1"}`,
                fontSize: "11px",
                fontFamily: "var(--font-mono)"
              }}
            >
              <span>RULE_01 : Temp &gt; 28°C</span>
              <strong style={{ color: isOverheat ? "#d97706" : "#64748b" }}>
                {isOverheat ? "DÉCLENCHÉE (CLIM ON)" : "NOMINAL"}
              </strong>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "6px 8px",
                borderRadius: "6px",
                background: isGas ? "#fff7ed" : "#ffffff",
                borderLeft: `3px solid ${isGas ? "#ea580c" : "#cbd5e1"}`,
                fontSize: "11px",
                fontFamily: "var(--font-mono)"
              }}
            >
              <span>RULE_02 : TVOC &gt; 300 | CO2 &gt; 1k</span>
              <strong style={{ color: isGas ? "#ea580c" : "#64748b" }}>
                {isGas ? "DÉCLENCHÉE (VANNE OFF)" : "NOMINAL"}
              </strong>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "6px 8px",
                borderRadius: "6px",
                background: isFire ? "#fef2f2" : "#ffffff",
                borderLeft: `3px solid ${isFire ? "#ef4444" : "#cbd5e1"}`,
                fontSize: "11px",
                fontFamily: "var(--font-mono)"
              }}
            >
              <span>RULE_03 : Feu==1 | Temp &gt; 50°C</span>
              <strong style={{ color: isFire ? "#ef4444" : "#64748b" }}>
                {isFire ? "URGENCE (ÉVACUATION)" : "NOMINAL"}
              </strong>
            </div>

            {/* Inférence IA XGBoost */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "6px 8px",
                borderRadius: "6px",
                background: aiRiskScore > 75 ? "#fef2f2" : aiRiskScore > 35 ? "#fffbeb" : "#f0fdf4",
                borderLeft: `3px solid ${aiRiskScore > 75 ? "#ef4444" : aiRiskScore > 35 ? "#f59e0b" : "#22c55e"}`,
                fontSize: "11px",
                fontFamily: "var(--font-mono)"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Cpu size={13} color={aiRiskScore > 75 ? "#ef4444" : aiRiskScore > 35 ? "#d97706" : "#16a34a"} />
                <span>IA XGBoost : Risque Incendie</span>
              </div>
              <strong style={{ color: aiRiskScore > 75 ? "#ef4444" : aiRiskScore > 35 ? "#d97706" : "#16a34a" }}>
                {aiRiskScore}% {aiRiskScore > 75 ? "CRITIQUE" : aiRiskScore > 35 ? "ATTENTION" : "SÉCURISÉ"}
              </strong>
            </div>
          </div>

          {/* Journal des Décisions */}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
              Journal Chronologique :
            </span>

            <div className="audit-log-stream-sims">
              {history.length === 0 ? (
                <div style={{ fontSize: "11px", color: "var(--text-muted)", textAlign: "center", padding: "16px" }}>
                  En attente de messages...
                </div>
              ) : (
                history.map((h, i) => {
                  const isCrit = h.decision.alert_level === "danger";
                  const isWarn = h.decision.alert_level === "warning";
                  const col = isCrit ? "#ef4444" : isWarn ? "#f59e0b" : "#10b981";

                  return (
                    <div
                      key={i}
                      className="audit-card-item"
                      style={{ borderLeftColor: col }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                        <span style={{ color: col }}>{h.decision.status}</span>
                        <span style={{ color: "#64748b", fontSize: "11px", fontFamily: "var(--font-mono)" }}>
                          {h.sensor_data.temperature.toFixed(1)}°C | {h.sensor_data.tvoc}ppb
                        </span>
                      </div>
                      <div style={{ color: "#334155", fontSize: "11px" }}>
                        Action : <strong style={{ color: "#0f172a" }}>{h.decision.action}</strong>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>

      </div>
    </div>
  );
}
