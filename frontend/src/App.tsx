import { useEffect, useState, useRef, useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  Bell,
  Cpu,
  Fan,
  Flame,
  Lock,
  Minus,
  Plus,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Terminal,
  Thermometer,
  Unlock,
  Volume2,
  VolumeX,
  Wind,
  Zap,
  Lightbulb,
  Server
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
}

interface TelemetryMessage {
  sensor_data: SensorData;
  decision: Decision;
}

interface ChartPoint {
  time: string;
  temp: number;
  gas: number;
  eco2: number;
}

export default function App() {
  const [telemetry, setTelemetry] = useState<TelemetryMessage | null>(null);
  const [history, setHistory] = useState<TelemetryMessage[]>([]);
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [connected, setConnected] = useState<boolean>(false);
  const [packetCount, setPacketCount] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [activeScenario, setActiveScenario] = useState<"normal" | "overheat" | "gas" | "fire" | "custom">("normal");

  // Mode: "sandbox" (Jeu interactif) wla "dataset" (CSV Replayer)
  const [mode, setMode] = useState<"sandbox" | "dataset">("sandbox");

  // Valeurs de simulation
  const [simTemp, setSimTemp] = useState<number>(21.5);
  const [simHumidity, setSimHumidity] = useState<number>(48.0);
  const [simGas, setSimGas] = useState<number>(25);
  const [simEco2, setSimEco2] = useState<number>(410);
  const [simFire, setSimFire] = useState<number>(0);
  const [motionSalon, setMotionSalon] = useState<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);

  // Synthesizer Audio Feedback for realistic alarms & clicks
  const playTactileSound = (freq = 440, type: OscillatorType = "sine", duration = 0.08) => {
    if (!soundEnabled) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // AudioContext unavailable or restricted by browser
    }
  };

  // Connexion WebSocket
  useEffect(() => {
    const ws = new WebSocket("ws://127.0.0.1:8000/ws");

    ws.onopen = () => setConnected(true);
    ws.onmessage = (event) => {
      try {
        const msg: TelemetryMessage = JSON.parse(event.data);
        setTelemetry(msg);
        setPacketCount((c) => c + 1);

        setHistory((prev) => [msg, ...prev.slice(0, 29)]);

        const now = new Date();
        const timeLabel = `${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}`;

        setChartData((prev) => [
          ...prev.slice(-19),
          {
            time: timeLabel,
            temp: parseFloat(msg.sensor_data.temperature.toFixed(1)),
            gas: Math.round(msg.sensor_data.tvoc),
            eco2: Math.round(msg.sensor_data.eco2)
          }
        ]);

        if (msg.decision.alert_level === "danger") {
          playTactileSound(880, "sawtooth", 0.15);
        }
      } catch (err) {
        console.error("Erreur parsing WebSocket:", err);
      }
    };
    ws.onclose = () => setConnected(false);

    return () => ws.close();
  }, [soundEnabled]);

  // Envoi de la télémétrie vers le backend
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
      console.error("Backend offline ou erreur réseau:", e);
    }
  };

  // Scénarios rapides
  const triggerScenario = (type: "normal" | "overheat" | "gas" | "fire") => {
    setMode("sandbox");
    setActiveScenario(type);
    playTactileSound(type === "fire" ? 620 : 350, "triangle", 0.09);

    if (type === "normal") {
      setSimTemp(21.5);
      setSimHumidity(50.0);
      setSimGas(20);
      setSimEco2(400);
      setSimFire(0);
      sendSandboxTelemetry(21.5, 50.0, 20, 400, 0);
    } else if (type === "overheat") {
      setSimTemp(34.5);
      setSimHumidity(36.0);
      setSimGas(45);
      setSimEco2(460);
      setSimFire(0);
      sendSandboxTelemetry(34.5, 36.0, 45, 460, 0);
    } else if (type === "gas") {
      setSimTemp(24.0);
      setSimHumidity(48.0);
      setSimGas(680);
      setSimEco2(1450);
      setSimFire(0);
      sendSandboxTelemetry(24.0, 48.0, 680, 1450, 0);
    } else if (type === "fire") {
      setSimTemp(62.0);
      setSimHumidity(18.0);
      setSimGas(1200);
      setSimEco2(2500);
      setSimFire(1);
      sendSandboxTelemetry(62.0, 18.0, 1200, 2500, 1);
    }
  };

  const data = telemetry?.sensor_data;
  const decision = telemetry?.decision;

  const currentTemp = data ? data.temperature : simTemp;
  const currentGas = data ? data.tvoc : simGas;
  const currentEco2 = data ? data.eco2 : simEco2;
  const currentHumidity = data ? data.humidity : simHumidity;

  const isFire = decision?.status === "FIRE_EMERGENCY" || data?.fire_alarm === 1;
  const isGas = decision?.status === "GAS_LEAK" || (!isFire && (currentGas > 300 || currentEco2 > 1000));
  const isOverheat = decision?.status === "OVERHEAT" || (!isFire && !isGas && currentTemp > 28.0);

  // Status HUD dynamic style
  const hudState = useMemo(() => {
    if (isFire) return { class: "critical", label: "CRITIQUE // ALARME MAJEURE", color: "var(--accent-rose)" };
    if (isGas || isOverheat) return { class: "warning", label: "ATTENTION // DÉVIATION PARAMÈTRES", color: "var(--accent-amber)" };
    return { class: "nominal", label: "SYSTÈME NOMINAL // EN SURVEILLANCE", color: "var(--accent-emerald)" };
  }, [isFire, isGas, isOverheat]);

  return (
    <div className="dashboard-root">
      {/* ================= HEADER BRAND & CONTROLS ================= */}
      <header className="top-navbar">
        <div className="brand-section">
          <div className="brand-glyph">
            <Cpu size={22} />
          </div>
          <div className="brand-title-wrap">
            <h1>
              AURA // DIGITAL TWIN
              <span className="brand-version-badge">v2.4-STABLE</span>
            </h1>
            <div className="brand-subtitle">
              Supervision IoT en temps réel • Télémétrie Industrielle & Moteur d'Inférence
            </div>
          </div>
        </div>

        <div className="top-controls">
          {/* Audio toggle */}
          <button
            onClick={() => {
              setSoundEnabled(!soundEnabled);
              playTactileSound(520, "sine", 0.05);
            }}
            className="icon-action-btn"
            title={soundEnabled ? "Couper le retour sonore" : "Activer le retour sonore"}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>

          {/* Mode switch */}
          <div className="mode-segmented-control">
            <button
              onClick={() => {
                setMode("sandbox");
                playTactileSound(400, "sine", 0.05);
              }}
              className={`mode-btn ${mode === "sandbox" ? "active" : ""}`}
            >
              <SlidersHorizontal size={14} />
              Bac à sable (Interactif)
            </button>
            <button
              onClick={() => {
                setMode("dataset");
                playTactileSound(400, "sine", 0.05);
              }}
              className={`mode-btn ${mode === "dataset" ? "active" : ""}`}
            >
              <Server size={14} />
              Replayer CSV (Dataset)
            </button>
          </div>

          {/* Status badge */}
          <div className="status-pill">
            <div className={`status-beacon ${connected ? "online" : "offline"}`} />
            <span style={{ color: connected ? "var(--accent-emerald)" : "var(--accent-rose)", fontWeight: 700 }}>
              {connected ? "TELEMETRY LIVE" : "DISCONNECTED"}
            </span>
            <span style={{ color: "var(--text-muted)", marginLeft: "4px" }}>
              #{packetCount}
            </span>
          </div>
        </div>
      </header>

      {/* ================= 3-COLUMN ARCHITECTURE ================= */}
      <div className="dashboard-grid">

        {/* ---------------- COLUMN 1: HARDWARE & ENVIRONMENT SIMULATOR ---------------- */}
        <section className="panel-card">
          <div className="panel-header">
            <div className="panel-header-left">
              <div className="panel-icon-wrap">
                <SlidersHorizontal size={18} />
              </div>
              <div>
                <div className="panel-title">Injecteur d'Environnement</div>
                <div className="panel-desc">Simulation de conditions physiques réelles</div>
              </div>
            </div>
            <span className="brand-version-badge" style={{ color: "var(--accent-cyan)" }}>
              {mode.toUpperCase()}
            </span>
          </div>

          {/* SCENARIO TRIGGERS */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div className="section-label">
              <Zap size={12} color="var(--accent-amber)" />
              Scénarios d'incident prédéfinis
            </div>

            <div className="scenarios-grid">
              <button
                onClick={() => triggerScenario("normal")}
                className={`scenario-card-btn ${activeScenario === "normal" ? "active-scenario" : ""}`}
                style={{ "--scenario-color": "var(--accent-emerald)" } as React.CSSProperties}
              >
                <div className="scenario-top-line">
                  <span className="scenario-name">Nominal</span>
                  <RotateCcw size={13} color="var(--accent-emerald)" />
                </div>
                <span className="scenario-sub">21.5°C • 20 ppb</span>
              </button>

              <button
                onClick={() => triggerScenario("overheat")}
                className={`scenario-card-btn ${activeScenario === "overheat" ? "active-scenario" : ""}`}
                style={{ "--scenario-color": "var(--accent-amber)" } as React.CSSProperties}
              >
                <div className="scenario-top-line">
                  <span className="scenario-name">Surchauffe</span>
                  <Thermometer size={13} color="var(--accent-amber)" />
                </div>
                <span className="scenario-sub">34.5°C • Climatiseur</span>
              </button>

              <button
                onClick={() => triggerScenario("gas")}
                className={`scenario-card-btn ${activeScenario === "gas" ? "active-scenario" : ""}`}
                style={{ "--scenario-color": "#ea580c" } as React.CSSProperties}
              >
                <div className="scenario-top-line">
                  <span className="scenario-name">Fuite Gaz</span>
                  <Wind size={13} color="#ea580c" />
                </div>
                <span className="scenario-sub">680 ppb • Vanne off</span>
              </button>

              <button
                onClick={() => triggerScenario("fire")}
                className={`scenario-card-btn ${activeScenario === "fire" ? "active-scenario" : ""}`}
                style={{ "--scenario-color": "var(--accent-rose)" } as React.CSSProperties}
              >
                <div className="scenario-top-line">
                  <span className="scenario-name">Incendie</span>
                  <Flame size={13} color="var(--accent-rose)" />
                </div>
                <span className="scenario-sub">62.0°C • Alarme ON</span>
              </button>
            </div>
          </div>

          {/* PRECISION RANGE SLIDERS */}
          <div className="sliders-container">
            <div className="section-label">
              <Terminal size={12} />
              Ajustement Continu des Télémétries
            </div>

            {/* Slider 1: Temperature */}
            <div className="slider-group">
              <div className="slider-header">
                <div className="slider-title">
                  <Thermometer size={14} color={simTemp > 28 ? "var(--accent-amber)" : "var(--accent-cyan)"} />
                  <span>Température Ambiante</span>
                </div>
                <div className="stepper-btn-group">
                  <button
                    className="stepper-btn"
                    onClick={() => {
                      const v = Math.max(-5, parseFloat((simTemp - 1).toFixed(1)));
                      setSimTemp(v);
                      setActiveScenario("custom");
                      sendSandboxTelemetry(v, simHumidity, simGas, simEco2, simFire);
                    }}
                  >
                    <Minus size={10} />
                  </button>
                  <div
                    className="slider-value-pill"
                    style={{ color: simTemp > 50 ? "var(--accent-rose)" : simTemp > 28 ? "var(--accent-amber)" : "var(--accent-cyan)" }}
                  >
                    {simTemp.toFixed(1)} °C
                  </div>
                  <button
                    className="stepper-btn"
                    onClick={() => {
                      const v = Math.min(80, parseFloat((simTemp + 1).toFixed(1)));
                      setSimTemp(v);
                      setActiveScenario("custom");
                      sendSandboxTelemetry(v, simHumidity, simGas, simEco2, simFire);
                    }}
                  >
                    <Plus size={10} />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min="-5"
                max="80"
                step="0.5"
                value={simTemp}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setSimTemp(val);
                  setActiveScenario("custom");
                  sendSandboxTelemetry(val, simHumidity, simGas, simEco2, simFire);
                }}
              />
              <div className="slider-limits">
                <span>-5°C</span>
                <span style={{ color: "var(--accent-amber)" }}>Clim: &gt;28°C</span>
                <span style={{ color: "var(--accent-rose)" }}>Feu: &gt;50°C</span>
                <span>80°C</span>
              </div>
            </div>

            {/* Slider 2: Gas TVOC */}
            <div className="slider-group">
              <div className="slider-header">
                <div className="slider-title">
                  <Wind size={14} color={simGas > 300 ? "var(--accent-rose)" : "var(--accent-emerald)"} />
                  <span>Composés Organiques (TVOC)</span>
                </div>
                <div className="stepper-btn-group">
                  <button
                    className="stepper-btn"
                    onClick={() => {
                      const v = Math.max(0, simGas - 50);
                      setSimGas(v);
                      setActiveScenario("custom");
                      sendSandboxTelemetry(simTemp, simHumidity, v, simEco2, simFire);
                    }}
                  >
                    <Minus size={10} />
                  </button>
                  <div
                    className="slider-value-pill"
                    style={{ color: simGas > 300 ? "var(--accent-rose)" : "var(--accent-emerald)" }}
                  >
                    {simGas} ppb
                  </div>
                  <button
                    className="stepper-btn"
                    onClick={() => {
                      const v = Math.min(1800, simGas + 50);
                      setSimGas(v);
                      setActiveScenario("custom");
                      sendSandboxTelemetry(simTemp, simHumidity, v, simEco2, simFire);
                    }}
                  >
                    <Plus size={10} />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="1800"
                step="10"
                value={simGas}
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  setSimGas(val);
                  setActiveScenario("custom");
                  sendSandboxTelemetry(simTemp, simHumidity, val, simEco2, simFire);
                }}
              />
              <div className="slider-limits">
                <span>0 ppb (Pur)</span>
                <span style={{ color: "var(--accent-rose)" }}>Seuil Alerte: 300 ppb</span>
                <span>1800 ppb</span>
              </div>
            </div>

            {/* Slider 3: eCO2 */}
            <div className="slider-group">
              <div className="slider-header">
                <div className="slider-title">
                  <Activity size={14} color={simEco2 > 1000 ? "var(--accent-amber)" : "var(--accent-violet)"} />
                  <span>Concentration eCO2</span>
                </div>
                <div
                  className="slider-value-pill"
                  style={{ color: simEco2 > 1000 ? "var(--accent-amber)" : "var(--accent-violet)" }}
                >
                  {simEco2} ppm
                </div>
              </div>
              <input
                type="range"
                min="400"
                max="3200"
                step="25"
                value={simEco2}
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  setSimEco2(val);
                  setActiveScenario("custom");
                  sendSandboxTelemetry(simTemp, simHumidity, simGas, val, simFire);
                }}
              />
              <div className="slider-limits">
                <span>400 ppm</span>
                <span style={{ color: "var(--accent-amber)" }}>Seuil: 1000 ppm</span>
                <span>3200 ppm</span>
              </div>
            </div>

            {/* Slider 4: Humidity */}
            <div className="slider-group">
              <div className="slider-header">
                <div className="slider-title">
                  <Activity size={14} color="var(--accent-blue)" />
                  <span>Humidité Relative</span>
                </div>
                <div className="slider-value-pill" style={{ color: "var(--accent-blue)" }}>
                  {simHumidity.toFixed(0)} %
                </div>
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
                  setActiveScenario("custom");
                  sendSandboxTelemetry(simTemp, val, simGas, simEco2, simFire);
                }}
              />
              <div className="slider-limits">
                <span>10 % RH</span>
                <span>Optimal: 40-60%</span>
                <span>95 % RH</span>
              </div>
            </div>
          </div>

          {/* OCCUPANCY PIR TOGGLE */}
          <div
            className="occupancy-toggle-card"
            onClick={() => {
              setMotionSalon(!motionSalon);
              playTactileSound(motionSalon ? 300 : 600, "sine", 0.05);
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "8px",
                  background: motionSalon ? "rgba(245, 158, 11, 0.2)" : "rgba(255, 255, 255, 0.05)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: motionSalon ? "var(--accent-amber)" : "var(--text-muted)"
                }}
              >
                <Lightbulb size={16} />
              </div>
              <div>
                <div style={{ fontSize: "12px", fontWeight: 700 }}>Capteur de Présence Salon (PIR)</div>
                <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {motionSalon ? "Mouvement détecté • Éclairage actif" : "Aucun mouvement • Éclairage éteint"}
                </div>
              </div>
            </div>
            <div
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "11px",
                fontWeight: 700,
                padding: "4px 8px",
                borderRadius: "6px",
                background: motionSalon ? "var(--accent-amber)" : "var(--bg-surface-3)",
                color: motionSalon ? "#000" : "var(--text-secondary)"
              }}
            >
              {motionSalon ? "ACTIF" : "INACTIF"}
            </div>
          </div>
        </section>

        {/* ---------------- COLUMN 2: 2D ARCHITECTURAL DIGITAL TWIN ---------------- */}
        <main className="panel-card" style={{ gap: "14px" }}>
          
          {/* DECISION SYSTEM HUD BAR */}
          <div className={`decision-hud-bar ${hudState.class}`}>
            <div className="decision-hud-content">
              <div
                className="decision-icon-badge"
                style={{
                  background: isFire ? "rgba(244, 63, 94, 0.2)" : isGas || isOverheat ? "rgba(245, 158, 11, 0.2)" : "rgba(16, 185, 129, 0.2)",
                  color: hudState.color
                }}
              >
                {isFire ? (
                  <ShieldAlert size={26} />
                ) : isGas || isOverheat ? (
                  <AlertTriangle size={26} />
                ) : (
                  <ShieldCheck size={26} />
                )}
              </div>
              <div className="decision-meta">
                <div className="decision-tag">{hudState.label}</div>
                <div className="decision-title">
                  {decision ? `${decision.status} : ${decision.message}` : "Initialisation du moteur de règles..."}
                </div>
              </div>
            </div>

            <div className="decision-action-chip">
              <Zap size={14} color="var(--accent-amber)" />
              <span>COMMANDE ACTUATEUR :</span>
              <strong style={{ color: "#fff" }}>{decision?.action || "STANDBY"}</strong>
            </div>
          </div>

          {/* BLUEPRINT CAD / ARCHITECTURAL DIGITAL TWIN */}
          <div className="blueprint-frame">

            {/* ROOM 1: CUISINE (Z-01) */}
            <div
              className={`blueprint-room ${isFire ? "emergency-pulse" : isGas ? "caution-pulse" : ""}`}
              style={{
                background: isFire
                  ? "rgba(159, 18, 57, 0.25)"
                  : isGas
                  ? "rgba(180, 83, 9, 0.2)"
                  : "#0e111a"
              }}
            >
              <div className="room-header">
                <div>
                  <div className="room-code">ZONE 01 // CRITICAL-THERMAL</div>
                  <div className="room-name">
                    <Flame size={15} color={isFire ? "var(--accent-rose)" : "var(--text-secondary)"} />
                    Cuisine Principale
                  </div>
                </div>
                <div
                  className="room-badge"
                  style={{
                    background: isFire ? "var(--accent-rose)" : isGas ? "var(--accent-amber)" : "rgba(255,255,255,0.06)",
                    color: isFire || isGas ? "#000" : "var(--text-secondary)"
                  }}
                >
                  {isFire ? "FEU ACTIF" : isGas ? "GAZ ÉLEVÉ" : "SÉCURISÉ"}
                </div>
              </div>

              {/* SENSOR TELEMETRY NODES */}
              <div className="room-sensors-grid">
                <div className="sensor-chip">
                  <div className="sensor-node-tag">
                    <span>NODE MQ-2 (GAS)</span>
                    <span style={{ color: currentGas > 300 ? "var(--accent-rose)" : "var(--accent-emerald)" }}>●</span>
                  </div>
                  <div
                    className="sensor-main-metric"
                    style={{ color: currentGas > 300 ? "var(--accent-rose)" : "#fff" }}
                  >
                    {currentGas} <span style={{ fontSize: "11px", fontWeight: 400 }}>ppb</span>
                  </div>
                  <div className="sensor-sub-metric">eCO2: {currentEco2} ppm</div>
                </div>

                <div className="sensor-chip">
                  <div className="sensor-node-tag">
                    <span>NODE DHT-22 (TEMP)</span>
                    <span style={{ color: currentTemp > 28 ? "var(--accent-amber)" : "var(--accent-emerald)" }}>●</span>
                  </div>
                  <div
                    className="sensor-main-metric"
                    style={{ color: currentTemp > 50 ? "var(--accent-rose)" : currentTemp > 28 ? "var(--accent-amber)" : "#fff" }}
                  >
                    {currentTemp.toFixed(1)} <span style={{ fontSize: "11px", fontWeight: 400 }}>°C</span>
                  </div>
                  <div className="sensor-sub-metric">Hum: {currentHumidity.toFixed(0)}% RH</div>
                </div>
              </div>

              {/* ACTUATORS PANEL */}
              <div className="actuators-deck">
                <div className="actuator-item">
                  {isFire || isGas ? <Lock size={15} color="var(--accent-rose)" /> : <Unlock size={15} color="var(--accent-emerald)" />}
                  <span>Vanne Gaz:</span>
                  <span
                    className="actuator-state"
                    style={{
                      background: isFire || isGas ? "rgba(244, 63, 94, 0.2)" : "rgba(16, 185, 129, 0.2)",
                      color: isFire || isGas ? "var(--accent-rose)" : "var(--accent-emerald)"
                    }}
                  >
                    {isFire || isGas ? "ISOLÉE (SÉCURITÉ)" : "PASSANTE"}
                  </span>
                </div>

                <div className="actuator-item">
                  <Fan
                    size={16}
                    color={isFire || isGas ? "var(--accent-cyan)" : "var(--text-muted)"}
                    className={isFire || isGas ? "spin-fast" : ""}
                  />
                  <span>Extraction:</span>
                  <span
                    className="actuator-state"
                    style={{
                      background: isFire || isGas ? "rgba(6, 182, 212, 0.2)" : "rgba(255,255,255,0.06)",
                      color: isFire || isGas ? "var(--accent-cyan)" : "var(--text-muted)"
                    }}
                  >
                    {isFire || isGas ? "2800 RPM (MAX)" : "STANDBY"}
                  </span>
                </div>
              </div>
            </div>

            {/* ROOM 2: SALON (Z-02) */}
            <div
              className="blueprint-room"
              style={{
                background: isOverheat ? "rgba(245, 158, 11, 0.12)" : "#0e111a"
              }}
            >
              <div className="room-header">
                <div>
                  <div className="room-code">ZONE 02 // LIVING & CLIMATE</div>
                  <div className="room-name">
                    <Activity size={15} color="var(--text-secondary)" />
                    Salon & Espace de Vie
                  </div>
                </div>
                <div
                  className="room-badge"
                  style={{
                    background: motionSalon ? "rgba(245, 158, 11, 0.2)" : "rgba(255,255,255,0.06)",
                    color: motionSalon ? "var(--accent-amber)" : "var(--text-secondary)"
                  }}
                >
                  {motionSalon ? "OCCUPÉ" : "VACANT"}
                </div>
              </div>

              <div className="room-sensors-grid">
                <div className="sensor-chip">
                  <div className="sensor-node-tag">RADAR PIR PIR-01</div>
                  <div className="sensor-main-metric" style={{ fontSize: "14px" }}>
                    {motionSalon ? "MOUVEMENT" : "AUCUN"}
                  </div>
                  <div className="sensor-sub-metric">Faisceau 120° couverture</div>
                </div>

                <div className="sensor-chip">
                  <div className="sensor-node-tag">THERMOSTAT INVERTER</div>
                  <div className="sensor-main-metric" style={{ fontSize: "14px" }}>
                    Cible: 22.0 °C
                  </div>
                  <div className="sensor-sub-metric">Mode Régulation Auto</div>
                </div>
              </div>

              <div className="actuators-deck">
                <div className="actuator-item">
                  <Snowflake
                    size={15}
                    color={isOverheat ? "var(--accent-cyan)" : "var(--text-muted)"}
                    className={isOverheat ? "spin-fast" : ""}
                  />
                  <span>HVAC Clim:</span>
                  <span
                    className="actuator-state"
                    style={{
                      background: isOverheat ? "rgba(6, 182, 212, 0.2)" : "rgba(255,255,255,0.06)",
                      color: isOverheat ? "var(--accent-cyan)" : "var(--text-muted)"
                    }}
                  >
                    {isOverheat ? "ACTIVE (COOLING)" : "ECO"}
                  </span>
                </div>

                <div className="actuator-item">
                  <Lightbulb size={15} color={motionSalon ? "var(--accent-amber)" : "var(--text-muted)"} />
                  <span>Lumières:</span>
                  <span
                    className="actuator-state"
                    style={{
                      background: motionSalon ? "rgba(245, 158, 11, 0.2)" : "rgba(255,255,255,0.06)",
                      color: motionSalon ? "var(--accent-amber)" : "var(--text-muted)"
                    }}
                  >
                    {motionSalon ? "ALLUMÉES" : "OFF"}
                  </span>
                </div>
              </div>
            </div>

            {/* ROOM 3: CHAMBRE (Z-03) */}
            <div className="blueprint-room">
              <div className="room-header">
                <div>
                  <div className="room-code">ZONE 03 // MASTER QUARTERS</div>
                  <div className="room-name">Chambre Suite</div>
                </div>
                <div className="room-badge" style={{ background: "rgba(255,255,255,0.06)", color: "var(--text-secondary)" }}>
                  QUALITÉ AIR A+
                </div>
              </div>

              <div className="room-sensors-grid" style={{ margin: "auto 0" }}>
                <div className="sensor-chip" style={{ gridColumn: "span 2" }}>
                  <div className="sensor-node-tag">MICRO-CLIMAT INTERNE</div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div className="sensor-main-metric">
                      {(currentTemp - 1.2).toFixed(1)} °C
                    </div>
                    <div className="sensor-sub-metric" style={{ fontSize: "11px" }}>
                      Fenêtres : <strong style={{ color: "var(--accent-emerald)" }}>Verrouillées</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="actuators-deck">
                <span style={{ color: "var(--text-muted)" }}>Stores automatisés :</span>
                <span className="actuator-state" style={{ background: "rgba(255,255,255,0.06)", color: "var(--text-secondary)" }}>
                  FERMÉS (NUIT)
                </span>
              </div>
            </div>

            {/* ROOM 4: ENTRY & EGRESS HUB (Z-04) */}
            <div
              className={`blueprint-room ${isFire ? "emergency-pulse" : ""}`}
              style={{
                background: isFire ? "rgba(159, 18, 57, 0.3)" : "#0e111a"
              }}
            >
              <div className="room-header">
                <div>
                  <div className="room-code">ZONE 04 // ENTRY & EVACUATION</div>
                  <div className="room-name">Centrale d'Évacuation</div>
                </div>
                <Bell size={16} color={isFire ? "var(--accent-rose)" : "var(--text-muted)"} />
              </div>

              <div
                style={{
                  background: isFire ? "rgba(244, 63, 94, 0.25)" : "rgba(255,255,255,0.03)",
                  border: `1px solid ${isFire ? "var(--accent-rose)" : "var(--border-subtle)"}`,
                  borderRadius: "8px",
                  padding: "12px",
                  textAlign: "center",
                  margin: "auto 0"
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "12px",
                    fontWeight: 800,
                    color: isFire ? "var(--accent-rose)" : "var(--accent-emerald)"
                  }}
                >
                  {isFire ? "ALERTE SIRÈNE EN COURS (110dB)" : "SYSTÈME ANTI-INTRUSION ARMÉ"}
                </div>
                <div style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "2px" }}>
                  {isFire ? "Évacuation ordonnée vers la sortie nord" : "Sas d'entrée sécurisé"}
                </div>
              </div>

              <div className="actuators-deck">
                <span>Porte d'évacuation :</span>
                <span
                  className="actuator-state"
                  style={{
                    background: isFire ? "rgba(6, 182, 212, 0.2)" : "rgba(16, 185, 129, 0.2)",
                    color: isFire ? "var(--accent-cyan)" : "var(--accent-emerald)"
                  }}
                >
                  {isFire ? "DÉVERROUILLÉE (URGENCE)" : "SÉCURISÉE"}
                </span>
              </div>
            </div>

          </div>
        </main>

        {/* ---------------- COLUMN 3: REALTIME TELEMETRY CHARTS & AUDIT LEDGER ---------------- */}
        <aside className="panel-card">
          <div className="panel-header">
            <div className="panel-header-left">
              <div className="panel-icon-wrap">
                <Activity size={18} />
              </div>
              <div>
                <div className="panel-title">Télémétrie & Décisions</div>
                <div className="panel-desc">Courbes dynamiques & flux d'actions</div>
              </div>
            </div>
            <span className="brand-version-badge">20 POINTS</span>
          </div>

          {/* REALTIME SPARKLINE CHART */}
          <div className="chart-container-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", fontWeight: 700 }}>
              <span style={{ color: "var(--accent-cyan)" }}>● Température (°C)</span>
              <span style={{ color: "var(--accent-rose)" }}>● Gaz TVOC (ppb)</span>
            </div>

            <div style={{ width: "100%", height: "130px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData.length > 0 ? chartData : [{ time: "00:00", temp: 21, gas: 25, eco2: 400 }]}>
                  <defs>
                    <linearGradient id="tempGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--accent-cyan)" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="var(--accent-cyan)" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="gasGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--accent-rose)" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="var(--accent-rose)" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" hide />
                  <YAxis yAxisId="left" hide domain={["auto", "auto"]} />
                  <YAxis yAxisId="right" orientation="right" hide domain={["auto", "auto"]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0d0f15",
                      borderColor: "rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                      fontSize: "11px",
                      fontFamily: "var(--font-mono)"
                    }}
                  />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="temp"
                    stroke="var(--accent-cyan)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#tempGradient)"
                  />
                  <Area
                    yAxisId="right"
                    type="monotone"
                    dataKey="gas"
                    stroke="var(--accent-rose)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gasGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* SAFETY ENGINE ACTIVE RULES */}
          <div className="rules-matrix">
            <div className="section-label" style={{ marginBottom: "2px" }}>
              <ShieldCheck size={12} />
              Règles d'inférence en exécution
            </div>

            <div className={`rule-row ${isOverheat ? "warning-triggered" : ""}`}>
              <span>RULE_01 : Temp &gt; 28.0°C</span>
              <strong style={{ color: isOverheat ? "var(--accent-amber)" : "var(--text-muted)" }}>
                {isOverheat ? "TRIGGERED (CLIM ON)" : "NOMINAL"}
              </strong>
            </div>

            <div className={`rule-row ${isGas ? "warning-triggered" : ""}`}>
              <span>RULE_02 : TVOC &gt; 300 ppb | CO2 &gt; 1k</span>
              <strong style={{ color: isGas ? "var(--accent-amber)" : "var(--text-muted)" }}>
                {isGas ? "TRIGGERED (VANNE OFF)" : "NOMINAL"}
              </strong>
            </div>

            <div className={`rule-row ${isFire ? "triggered" : ""}`}>
              <span>RULE_03 : Feu==1 | Temp &gt; 50°C</span>
              <strong style={{ color: isFire ? "var(--accent-rose)" : "var(--text-muted)" }}>
                {isFire ? "TRIGGERED (ÉVACUATION)" : "NOMINAL"}
              </strong>
            </div>
          </div>

          {/* AUDIT LOG STREAM */}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <div className="section-label">
              <Radio size={12} />
              Journal des Événements Récents
            </div>

            <div className="audit-events-stream">
              {history.length === 0 ? (
                <div style={{ fontSize: "11px", color: "var(--text-muted)", textAlign: "center", padding: "20px" }}>
                  En attente de messages de télémétrie...
                </div>
              ) : (
                history.map((h, i) => {
                  const isCrit = h.decision.alert_level === "danger";
                  const isWarn = h.decision.alert_level === "warning";
                  const badgeColor = isCrit ? "var(--accent-rose)" : isWarn ? "var(--accent-amber)" : "var(--accent-emerald)";

                  return (
                    <div
                      key={i}
                      className="audit-item"
                      style={{ borderLeftColor: badgeColor }}
                    >
                      <div className="audit-top">
                        <span className="audit-title" style={{ color: badgeColor }}>
                          {h.decision.status}
                        </span>
                        <span className="audit-time">
                          {h.sensor_data.temperature.toFixed(1)}°C • {h.sensor_data.tvoc}ppb
                        </span>
                      </div>
                      <div className="audit-action">
                        Actuateur : <strong style={{ color: "#fff" }}>{h.decision.action}</strong>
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
