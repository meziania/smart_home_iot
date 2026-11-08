import { useEffect, useState, useRef, useMemo } from "react";
import {
  Activity,
  AlertOctagon,
  Bell,
  Cpu,
  Download,
  Fan,
  FastForward,
  Flame,
  Gamepad2,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Square,
  Thermometer,
  Tv,
  Unlock,
  User,
  Volume2,
  VolumeX,
  Wind,
  Zap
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
  const [packetCount, setPacketCount] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [crtEnabled, setCrtEnabled] = useState<boolean>(true);
  const [activeScenario, setActiveScenario] = useState<"normal" | "overheat" | "gas" | "fire" | "custom">("normal");

  // Mode: "sandbox" (Jeu Interactif) ou "dataset" (CSV Replayer)
  const [mode, setMode] = useState<"sandbox" | "dataset">("sandbox");

  // Replayer state
  const [replayerRunning, setReplayerRunning] = useState<boolean>(false);
  const [replayerPaused, setReplayerPaused] = useState<boolean>(false);
  const [replayerIndex, setReplayerIndex] = useState<number>(0);
  const [replayerTotal, setReplayerTotal] = useState<number>(62630);
  const [replayerSpeed, setReplayerSpeed] = useState<number>(1.0);

  // Valeurs Sandbox
  const [simTemp, setSimTemp] = useState<number>(21.5);
  const [simHumidity, setSimHumidity] = useState<number>(48.0);
  const [simGas, setSimGas] = useState<number>(25);
  const [simEco2, setSimEco2] = useState<number>(410);
  const [simFire, setSimFire] = useState<number>(0);
  const [motionSalon, setMotionSalon] = useState<boolean>(true);

  const audioCtxRef = useRef<AudioContext | null>(null);

  // SFX Synthesizer (Arcade / Sci-Fi Audio FX)
  const playAudioFX = (type: "blip" | "alarm" | "laser" | "pneumatic") => {
    if (!soundEnabled) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (type === "blip") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.08);
      } else if (type === "alarm") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(440, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.22);
      } else if (type === "pneumatic") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(140, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } else if (type === "laser") {
        osc.type = "square";
        osc.frequency.setValueAtTime(1200, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.03, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.12);
      }
    } catch {
      // AudioContext unavailable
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
          playAudioFX("alarm");
        }
      } catch (err) {
        console.error("Erreur WebSocket:", err);
      }
    };
    ws.onclose = () => setConnected(false);

    return () => ws.close();
  }, [soundEnabled]);

  // Envoi de télémétrie manuelle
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
      console.error(e);
    }
  };

  // Replayer API Calls
  const startReplayer = async (startIndex = replayerIndex, speed = replayerSpeed) => {
    try {
      await fetch(`http://127.0.0.1:8000/api/replayer/start?start_index=${startIndex}&speed=${speed}`, { method: "POST" });
      setReplayerRunning(true);
      setReplayerPaused(false);
      playAudioFX("laser");
    } catch (e) {
      console.error(e);
    }
  };

  const pauseReplayer = async () => {
    try {
      await fetch("http://127.0.0.1:8000/api/replayer/pause", { method: "POST" });
      setReplayerPaused(true);
      playAudioFX("blip");
    } catch (e) {
      console.error(e);
    }
  };

  const resumeReplayer = async () => {
    try {
      await fetch("http://127.0.0.1:8000/api/replayer/resume", { method: "POST" });
      setReplayerPaused(false);
      playAudioFX("blip");
    } catch (e) {
      console.error(e);
    }
  };

  const stopReplayer = async () => {
    try {
      await fetch("http://127.0.0.1:8000/api/replayer/stop", { method: "POST" });
      setReplayerRunning(false);
      setReplayerPaused(false);
      playAudioFX("pneumatic");
    } catch (e) {
      console.error(e);
    }
  };

  const jumpReplayer = async (index: number) => {
    try {
      await fetch(`http://127.0.0.1:8000/api/replayer/jump?index=${index}`, { method: "POST" });
      setReplayerIndex(index);
      playAudioFX("laser");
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
      playAudioFX("blip");
    } catch (e) {
      console.error(e);
    }
  };

  // Scénarios rapides
  const triggerScenario = (type: "normal" | "overheat" | "gas" | "fire") => {
    setMode("sandbox");
    setActiveScenario(type);

    if (type === "normal") {
      playAudioFX("blip");
      setSimTemp(21.5);
      setSimHumidity(50.0);
      setSimGas(20);
      setSimEco2(400);
      setSimFire(0);
      sendSandboxTelemetry(21.5, 50.0, 20, 400, 0);
    } else if (type === "overheat") {
      playAudioFX("laser");
      setSimTemp(34.5);
      setSimHumidity(36.0);
      setSimGas(45);
      setSimEco2(460);
      setSimFire(0);
      sendSandboxTelemetry(34.5, 36.0, 45, 460, 0);
    } else if (type === "gas") {
      playAudioFX("pneumatic");
      setSimTemp(24.0);
      setSimHumidity(48.0);
      setSimGas(680);
      setSimEco2(1450);
      setSimFire(0);
      sendSandboxTelemetry(24.0, 48.0, 680, 1450, 0);
    } else if (type === "fire") {
      playAudioFX("alarm");
      setSimTemp(62.0);
      setSimHumidity(18.0);
      setSimGas(1200);
      setSimEco2(2500);
      setSimFire(1);
      sendSandboxTelemetry(62.0, 18.0, 1200, 2500, 1);
    }
  };

  // Export JSON logs
  const exportSessionLog = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(history, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `aura_telemetry_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    playAudioFX("blip");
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

  // DEFCON Threat Level Calculation (5 = Safe, 3 = Caution, 1 = Red Alert)
  const defcon = useMemo(() => {
    if (isFire) return { code: 1, label: "DEFCON 1 // CODE RED INFERNO", color: "var(--neon-rose)" };
    if (isGas) return { code: 2, label: "DEFCON 2 // BIOHAZARD GAS BREACH", color: "var(--neon-amber)" };
    if (isOverheat) return { code: 3, label: "DEFCON 3 // THERMAL OVERLOAD", color: "var(--neon-amber)" };
    return { code: 5, label: "DEFCON 5 // ALL SYSTEMS NOMINAL", color: "var(--neon-emerald)" };
  }, [isFire, isGas, isOverheat]);

  return (
    <div className={`game-viewport ${crtEnabled ? "crt-scanlines" : ""}`}>
      {/* ================= TOP GAMING HUD BAR ================= */}
      <header className="hud-navbar">
        <div className="hud-profile">
          <div className="hud-avatar-box">
            <Cpu size={24} />
          </div>
          <div className="hud-title-zone">
            <h1>
              AURA // SMART HOME SIMULATOR
              <span className="hud-spec-tag">ARCADE HUD</span>
            </h1>
            <div className="hud-sub-specs">
              <span>PILOT: ELYASSE // UNIT-01</span>
              <span>•</span>
              <span style={{ color: connected ? "var(--neon-emerald)" : "var(--neon-rose)" }}>
                {connected ? "NEURAL LINK ONLINE" : "OFFLINE"} (#{packetCount})
              </span>
            </div>
          </div>
        </div>

        {/* Live Threat Level Bar */}
        <div className="threat-meter-container">
          <div className="threat-meter-labels">
            <span style={{ color: defcon.color, fontWeight: 800 }}>{defcon.label}</span>
            <span style={{ color: "var(--text-dim)" }}>THREAT LEVEL</span>
          </div>
          <div className="threat-meter-track">
            <div className={`threat-meter-segment ${defcon.code <= 5 ? "active-green" : ""}`} />
            <div className={`threat-meter-segment ${defcon.code <= 4 ? "active-green" : ""}`} />
            <div className={`threat-meter-segment ${defcon.code <= 3 ? "active-amber" : ""}`} />
            <div className={`threat-meter-segment ${defcon.code <= 2 ? "active-amber" : ""}`} />
            <div className={`threat-meter-segment ${defcon.code === 1 ? "active-red" : ""}`} />
          </div>
        </div>

        {/* Global Action Toggles */}
        <div className="hud-actions">
          {/* CRT effect toggle */}
          <button
            onClick={() => {
              setCrtEnabled(!crtEnabled);
              playAudioFX("blip");
            }}
            className={`game-btn-toggle ${crtEnabled ? "active" : ""}`}
            title="Activer/Désactiver l'effet écran CRT arcade"
          >
            <Tv size={14} />
            CRT {crtEnabled ? "ON" : "OFF"}
          </button>

          {/* Sound toggle */}
          <button
            onClick={() => {
              setSoundEnabled(!soundEnabled);
              playAudioFX("blip");
            }}
            className={`game-btn-toggle ${soundEnabled ? "active" : ""}`}
            title="Activer/Couper les effets sonores de jeu"
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            SFX
          </button>

          {/* Mode switch */}
          <button
            onClick={() => {
              const nextMode = mode === "sandbox" ? "dataset" : "sandbox";
              setMode(nextMode);
              playAudioFX("blip");
            }}
            className="game-btn-toggle"
            style={{ borderColor: "var(--neon-amber)", color: "var(--neon-amber)" }}
          >
            <Gamepad2 size={14} />
            MODE: {mode.toUpperCase()}
          </button>
        </div>
      </header>

      {/* ================= 3-COLUMN ARENA GRID ================= */}
      <div className="game-arena-grid">

        {/* ---------------- COLUMN 1: ARCADE CONTROL DECK ---------------- */}
        <aside className="game-panel">
          <div className="panel-game-title">
            <div className="title-wrap">
              <Gamepad2 size={16} color="var(--neon-cyan)" />
              <span>COMMAND DECK // SIM</span>
            </div>
            <span className="tag-badge" style={{ color: "var(--neon-cyan)" }}>
              {mode === "sandbox" ? "SANDBOX" : "REPLAYER"}
            </span>
          </div>

          {/* MODE: SANDBOX CONTROLS */}
          {mode === "sandbox" ? (
            <>
              {/* Event Scenarios */}
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-dim)", letterSpacing: "0.06em" }}>
                  TRIGGER MISSION EVENT :
                </div>

                <div className="event-deck-grid">
                  <button
                    onClick={() => triggerScenario("normal")}
                    className={`arcade-btn ${activeScenario === "normal" ? "active-event" : ""}`}
                    style={{ "--event-color": "var(--neon-emerald)", "--event-color-dim": "rgba(0, 255, 136, 0.4)" } as React.CSSProperties}
                  >
                    <div className="btn-header-row">
                      <span className="btn-label">[A] NOMINAL</span>
                      <RotateCcw size={13} color="var(--neon-emerald)" />
                    </div>
                    <span className="btn-details">21.5°C • 20 ppb</span>
                  </button>

                  <button
                    onClick={() => triggerScenario("overheat")}
                    className={`arcade-btn ${activeScenario === "overheat" ? "active-event" : ""}`}
                    style={{ "--event-color": "var(--neon-amber)", "--event-color-dim": "rgba(255, 170, 0, 0.4)" } as React.CSSProperties}
                  >
                    <div className="btn-header-row">
                      <span className="btn-label">[B] SURCHAUFFE</span>
                      <Thermometer size={13} color="var(--neon-amber)" />
                    </div>
                    <span className="btn-details">34.5°C • Clim ON</span>
                  </button>

                  <button
                    onClick={() => triggerScenario("gas")}
                    className={`arcade-btn ${activeScenario === "gas" ? "active-event" : ""}`}
                    style={{ "--event-color": "#ea580c", "--event-color-dim": "rgba(234, 88, 12, 0.4)" } as React.CSSProperties}
                  >
                    <div className="btn-header-row">
                      <span className="btn-label">[C] FUITE GAZ</span>
                      <Wind size={13} color="#ea580c" />
                    </div>
                    <span className="btn-details">680 ppb • Vanne Lock</span>
                  </button>

                  <button
                    onClick={() => triggerScenario("fire")}
                    className={`arcade-btn ${activeScenario === "fire" ? "active-event" : ""}`}
                    style={{ "--event-color": "var(--neon-rose)", "--event-color-dim": "rgba(255, 0, 85, 0.4)" } as React.CSSProperties}
                  >
                    <div className="btn-header-row">
                      <span className="btn-label">[D] FEU CRITIQUE</span>
                      <Flame size={13} color="var(--neon-rose)" />
                    </div>
                    <span className="btn-details">62°C • Sirène Max</span>
                  </button>
                </div>
              </div>

              {/* Parametric Cyber Sliders */}
              <div className="cyber-sliders-box">
                <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--neon-cyan)" }}>
                  MANUAL TELEMETRY INJECTOR
                </div>

                {/* Temp */}
                <div className="cyber-slider-unit">
                  <div className="slider-topline">
                    <span style={{ color: "var(--text-dim)" }}>Température Cœur</span>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <button
                        className="stepper-arrow-btn"
                        onClick={() => {
                          const v = Math.max(-5, parseFloat((simTemp - 1).toFixed(1)));
                          setSimTemp(v);
                          setActiveScenario("custom");
                          sendSandboxTelemetry(v, simHumidity, simGas, simEco2, simFire);
                        }}
                      >-</button>
                      <span className="metric-readout" style={{ color: simTemp > 50 ? "var(--neon-rose)" : simTemp > 28 ? "var(--neon-amber)" : "var(--neon-cyan)" }}>
                        {simTemp.toFixed(1)} °C
                      </span>
                      <button
                        className="stepper-arrow-btn"
                        onClick={() => {
                          const v = Math.min(80, parseFloat((simTemp + 1).toFixed(1)));
                          setSimTemp(v);
                          setActiveScenario("custom");
                          sendSandboxTelemetry(v, simHumidity, simGas, simEco2, simFire);
                        }}
                      >+</button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="-5"
                    max="80"
                    step="0.5"
                    value={simTemp}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setSimTemp(v);
                      setActiveScenario("custom");
                      sendSandboxTelemetry(v, simHumidity, simGas, simEco2, simFire);
                    }}
                  />
                </div>

                {/* Gas */}
                <div className="cyber-slider-unit">
                  <div className="slider-topline">
                    <span style={{ color: "var(--text-dim)" }}>Gaz TVOC (ppb)</span>
                    <span className="metric-readout" style={{ color: simGas > 300 ? "var(--neon-rose)" : "var(--neon-emerald)" }}>
                      {simGas} ppb
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1600"
                    step="10"
                    value={simGas}
                    onChange={(e) => {
                      const v = parseInt(e.target.value);
                      setSimGas(v);
                      setActiveScenario("custom");
                      sendSandboxTelemetry(simTemp, simHumidity, v, simEco2, simFire);
                    }}
                  />
                </div>

                {/* eCO2 */}
                <div className="cyber-slider-unit">
                  <div className="slider-topline">
                    <span style={{ color: "var(--text-dim)" }}>Pollution eCO2</span>
                    <span className="metric-readout" style={{ color: simEco2 > 1000 ? "var(--neon-amber)" : "var(--neon-purple)" }}>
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
                      sendSandboxTelemetry(simTemp, simHumidity, simGas, v, simFire);
                    }}
                  />
                </div>

                {/* Humidity */}
                <div className="cyber-slider-unit">
                  <div className="slider-topline">
                    <span style={{ color: "var(--text-dim)" }}>Humidité (%)</span>
                    <span className="metric-readout" style={{ color: "var(--neon-cyan)" }}>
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
                      sendSandboxTelemetry(simTemp, v, simGas, simEco2, simFire);
                    }}
                  />
                </div>
              </div>

              {/* PIR Living Room Trigger */}
              <button
                onClick={() => {
                  setMotionSalon(!motionSalon);
                  playAudioFX(motionSalon ? "pneumatic" : "blip");
                }}
                className="game-btn-toggle"
                style={{
                  justifyContent: "space-between",
                  padding: "10px 14px",
                  borderColor: motionSalon ? "var(--neon-amber)" : "var(--hud-border-dim)",
                  background: motionSalon ? "rgba(255, 170, 0, 0.15)" : "#090e18"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <User size={16} color={motionSalon ? "var(--neon-amber)" : "var(--text-dim)"} />
                  <span>AVATAR JOUEUR DANS LE SALON</span>
                </div>
                <span style={{ color: motionSalon ? "var(--neon-amber)" : "var(--text-dim)", fontFamily: "var(--font-mono)", fontWeight: 800 }}>
                  {motionSalon ? "PRÉSENCE OUI" : "VIDE"}
                </span>
              </button>
            </>
          ) : (
            /* MODE: DATASET REPLAYER CONTROLS */
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-dim)" }}>
                DATASET REPLAYER (62,630 FRAMES)
              </div>

              {/* Progress counter */}
              <div style={{ background: "#090e18", padding: "10px", borderRadius: "4px", border: "1px solid var(--hud-border-dim)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", fontFamily: "var(--font-mono)" }}>
                  <span>FRAME INDEX:</span>
                  <strong style={{ color: "var(--neon-cyan)" }}>{replayerIndex} / {replayerTotal}</strong>
                </div>
                <div style={{ height: "6px", background: "#111828", borderRadius: "2px", overflow: "hidden", marginTop: "6px" }}>
                  <div
                    style={{
                      width: `${(replayerIndex / (replayerTotal || 1)) * 100}%`,
                      height: "100%",
                      background: "var(--neon-cyan)",
                      boxShadow: "0 0 8px var(--neon-cyan)"
                    }}
                  />
                </div>
              </div>

              {/* Transport buttons */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
                {!replayerRunning || replayerPaused ? (
                  <button
                    onClick={() => (replayerPaused ? resumeReplayer() : startReplayer())}
                    className="game-btn-toggle"
                    style={{ justifyContent: "center", background: "var(--neon-emerald)", color: "#000" }}
                  >
                    <Play size={14} /> PLAY
                  </button>
                ) : (
                  <button
                    onClick={pauseReplayer}
                    className="game-btn-toggle"
                    style={{ justifyContent: "center", background: "var(--neon-amber)", color: "#000" }}
                  >
                    <Pause size={14} /> PAUSE
                  </button>
                )}

                <button
                  onClick={stopReplayer}
                  className="game-btn-toggle"
                  style={{ justifyContent: "center", background: "var(--neon-rose)", color: "#000" }}
                >
                  <Square size={14} /> STOP
                </button>

                <button
                  onClick={() => jumpReplayer(0)}
                  className="game-btn-toggle"
                  style={{ justifyContent: "center" }}
                  title="Revenir au début"
                >
                  <RotateCcw size={14} /> RESET
                </button>
              </div>

              {/* Speed Multiplier */}
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "11px", fontFamily: "var(--font-mono)" }}>SPEED:</span>
                {[1, 2, 5, 10].map((s) => (
                  <button
                    key={s}
                    onClick={() => changeSpeed(s)}
                    className={`game-btn-toggle ${replayerSpeed === s ? "active" : ""}`}
                    style={{ flex: 1, padding: "4px 8px", fontSize: "11px" }}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              {/* Direct Jump to Fire Event */}
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "8px" }}>
                <div style={{ fontSize: "10px", color: "var(--text-dim)", fontFamily: "var(--font-mono)" }}>
                  SAUT RAPIDE AUX ÉVÉNEMENTS :
                </div>
                <button
                  onClick={() => jumpReplayer(3170)}
                  className="game-btn-toggle"
                  style={{ borderColor: "var(--neon-rose)", color: "var(--neon-rose)", justifyContent: "center" }}
                >
                  <FastForward size={14} /> SAUTER À L'INCENDIE (ROW 3170)
                </button>
                <button
                  onClick={() => jumpReplayer(0)}
                  className="game-btn-toggle"
                  style={{ borderColor: "var(--neon-emerald)", color: "var(--neon-emerald)", justifyContent: "center" }}
                >
                  <FastForward size={14} /> SAUTER À L'ÉTAT CALME (ROW 0)
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* ---------------- COLUMN 2: ANIMATED SMART HOUSE GAME ARENA ---------------- */}
        <main className="game-panel" style={{ padding: "14px", gap: "10px" }}>
          
          {/* Mission Objective Bar */}
          <div className={`game-objective-hud ${isFire ? "hazard" : isGas || isOverheat ? "caution" : "safe"}`}>
            <div className="objective-content">
              <div
                className="objective-icon-glow"
                style={{
                  background: isFire ? "rgba(255, 0, 85, 0.25)" : isGas || isOverheat ? "rgba(255, 170, 0, 0.25)" : "rgba(0, 255, 136, 0.25)",
                  color: isFire ? "var(--neon-rose)" : isGas || isOverheat ? "var(--neon-amber)" : "var(--neon-emerald)"
                }}
              >
                {isFire ? <AlertOctagon size={24} /> : isGas || isOverheat ? <ShieldAlert size={24} /> : <ShieldCheck size={24} />}
              </div>
              <div>
                <div className="objective-title">
                  {decision ? `${decision.status} : ${decision.message}` : "INITIALISATION DU MOTEUR D'INFÉRENCE..."}
                </div>
                <div className="objective-desc">
                  STATUT GLOBAL IA : {isFire ? "DANGER IMMÉDIAT" : isGas || isOverheat ? "ALERTE MODÉRÉE" : "SURVEILLANCE CONTINUE"}
                </div>
              </div>
            </div>

            <div className="actuator-directive-chip">
              <Zap size={14} color="var(--neon-amber)" />
              <span>COMMANDE :</span>
              <strong style={{ color: "var(--neon-cyan)" }}>{decision?.action || "STANDBY"}</strong>
            </div>
          </div>

          {/* 4-ROOM CUTAWAY SMART HOUSE ARENA */}
          <div className="smart-house-arena">

            {/* ROOM 1: CUISINE (SECTOR A - HAZARD ZONE) */}
            <div
              className="game-room"
              style={{
                background: isFire
                  ? "radial-gradient(circle at 40% 70%, rgba(255, 0, 85, 0.35) 0%, #0d0610 80%)"
                  : isGas
                  ? "radial-gradient(circle at 40% 70%, rgba(234, 179, 8, 0.3) 0%, #0d0c06 80%)"
                  : "#0a0e1a"
              }}
            >
              <div className="room-radar-grid" />

              {/* Animated Flames when Fire is detected */}
              {isFire && (
                <div className="flame-container">
                  <div className="flame-tongue flame-main" />
                  <div className="flame-tongue flame-sub1" />
                  <div className="flame-tongue flame-sub2" />
                </div>
              )}

              {/* Animated Toxic Gas Fumes when Gas leak is detected */}
              {isGas && !isFire && (
                <div className="gas-cloud-container">
                  <div className="gas-puff gas-puff-1" />
                  <div className="gas-puff gas-puff-2" />
                  <div className="gas-puff gas-puff-3" />
                </div>
              )}

              <div className="room-game-header">
                <div className="room-game-title">
                  <Flame size={15} color={isFire ? "var(--neon-rose)" : "var(--neon-amber)"} />
                  <span>SECTOR A // CUISINE</span>
                </div>
                <span
                  className="room-status-badge"
                  style={{
                    background: isFire ? "var(--neon-rose)" : isGas ? "var(--neon-amber)" : "rgba(0, 255, 136, 0.15)",
                    color: isFire || isGas ? "#000" : "var(--neon-emerald)"
                  }}
                >
                  {isFire ? "FEU ACTIF" : isGas ? "GAZ DETECTÉ" : "SÉCURISÉ"}
                </span>
              </div>

              {/* Telemetry Chips inside room */}
              <div className="room-hud-chips">
                <div className="game-chip">
                  <div className="game-chip-top">
                    <span>CAPTEUR MQ-2</span>
                    <span style={{ color: currentGas > 300 ? "var(--neon-rose)" : "var(--neon-emerald)" }}>●</span>
                  </div>
                  <div className="game-chip-val" style={{ color: currentGas > 300 ? "var(--neon-rose)" : "#fff" }}>
                    {currentGas} <span style={{ fontSize: "10px", fontWeight: 400 }}>ppb</span>
                  </div>
                  <div style={{ fontSize: "9px", color: "var(--text-dim)", fontFamily: "var(--font-mono)" }}>
                    CO2: {currentEco2} ppm
                  </div>
                </div>

                <div className="game-chip">
                  <div className="game-chip-top">
                    <span>CAPTEUR DHT-22</span>
                    <span style={{ color: currentTemp > 28 ? "var(--neon-amber)" : "var(--neon-emerald)" }}>●</span>
                  </div>
                  <div className="game-chip-val" style={{ color: currentTemp > 50 ? "var(--neon-rose)" : currentTemp > 28 ? "var(--neon-amber)" : "#fff" }}>
                    {currentTemp.toFixed(1)} <span style={{ fontSize: "10px", fontWeight: 400 }}>°C</span>
                  </div>
                  <div style={{ fontSize: "9px", color: "var(--text-dim)", fontFamily: "var(--font-mono)" }}>
                    Hum: {currentHumidity.toFixed(0)}% RH
                  </div>
                </div>
              </div>

              {/* Physical Actuators Deck */}
              <div className="room-actuators-strip">
                <div className="actuator-label-pair">
                  {isFire || isGas ? <Lock size={14} color="var(--neon-rose)" /> : <Unlock size={14} color="var(--neon-emerald)" />}
                  <span>Vanne Gaz:</span>
                  <span
                    className="actuator-tag"
                    style={{
                      background: isFire || isGas ? "rgba(255, 0, 85, 0.2)" : "rgba(0, 255, 136, 0.2)",
                      color: isFire || isGas ? "var(--neon-rose)" : "var(--neon-emerald)"
                    }}
                  >
                    {isFire || isGas ? "LOCK (COUPÉE)" : "PASSANTE"}
                  </span>
                </div>

                <div className="actuator-label-pair">
                  <Fan
                    size={16}
                    color={isFire || isGas ? "var(--neon-cyan)" : "var(--text-dim)"}
                    className={isFire || isGas ? "spin-gear" : ""}
                  />
                  <span>Extracteur:</span>
                  <span
                    className="actuator-tag"
                    style={{
                      background: isFire || isGas ? "rgba(0, 240, 255, 0.25)" : "rgba(255, 255, 255, 0.05)",
                      color: isFire || isGas ? "var(--neon-cyan)" : "var(--text-dim)"
                    }}
                  >
                    {isFire || isGas ? "3200 RPM (MAX)" : "OFF"}
                  </span>
                </div>
              </div>
            </div>

            {/* ROOM 2: SALON (SECTOR B - LIVING COMMAND) */}
            <div
              className="game-room"
              style={{
                background: motionSalon
                  ? "radial-gradient(circle at 50% 50%, rgba(255, 170, 0, 0.12) 0%, #0a0e1a 70%)"
                  : isOverheat
                  ? "radial-gradient(circle at 50% 50%, rgba(255, 170, 0, 0.15) 0%, #0a0e1a 70%)"
                  : "#0a0e1a"
              }}
            >
              <div className="room-radar-grid" />

              {/* Air Conditioning Flow Waves when Overheat is on */}
              {isOverheat && (
                <div className="air-current-container">
                  <div className="air-stream-line" />
                  <div className="air-stream-line" />
                  <div className="air-stream-line" />
                </div>
              )}

              <div className="room-game-header">
                <div className="room-game-title">
                  <Activity size={15} color="var(--neon-cyan)" />
                  <span>SECTOR B // SALON & VIE</span>
                </div>
                <span
                  className="room-status-badge"
                  style={{
                    background: motionSalon ? "rgba(255, 170, 0, 0.2)" : "rgba(255,255,255,0.05)",
                    color: motionSalon ? "var(--neon-amber)" : "var(--text-dim)"
                  }}
                >
                  {motionSalon ? "OCCUPÉ" : "VIDE"}
                </span>
              </div>

              {/* Animated Avatar Character inside the Living Room */}
              {motionSalon ? (
                <div className="avatar-operator" style={{ alignSelf: "center", margin: "auto 0" }}>
                  <div className="avatar-figure-box">
                    <User size={14} />
                  </div>
                  <div>
                    <div style={{ fontFamily: "var(--font-game)", fontSize: "10px", fontWeight: 800, color: "var(--neon-amber)" }}>
                      OPERATOR DETECTED
                    </div>
                    <div style={{ fontSize: "9px", color: "var(--text-dim)" }}>Éclairage chaud activé</div>
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: "center", color: "var(--text-dark)", fontSize: "11px", margin: "auto 0" }}>
                  Sas inoccupé • Radar PIR en veille
                </div>
              )}

              <div className="room-actuators-strip">
                <div className="actuator-label-pair">
                  <Snowflake
                    size={14}
                    color={isOverheat ? "var(--neon-cyan)" : "var(--text-dim)"}
                    className={isOverheat ? "spin-gear" : ""}
                  />
                  <span>Clim Inverter:</span>
                  <span
                    className="actuator-tag"
                    style={{
                      background: isOverheat ? "rgba(0, 240, 255, 0.2)" : "rgba(255,255,255,0.05)",
                      color: isOverheat ? "var(--neon-cyan)" : "var(--text-dim)"
                    }}
                  >
                    {isOverheat ? "REFROIDISSEMENT ACTIF" : "ECO"}
                  </span>
                </div>

                <div className="actuator-label-pair">
                  <Tv size={14} color={motionSalon ? "var(--neon-amber)" : "var(--text-dim)"} />
                  <span>Éclairage:</span>
                  <span
                    className="actuator-tag"
                    style={{
                      background: motionSalon ? "rgba(255, 170, 0, 0.2)" : "rgba(255,255,255,0.05)",
                      color: motionSalon ? "var(--neon-amber)" : "var(--text-dim)"
                    }}
                  >
                    {motionSalon ? "ON (2700K)" : "OFF"}
                  </span>
                </div>
              </div>
            </div>

            {/* ROOM 3: CHAMBRE (SECTOR C - REST UNIT) */}
            <div className="game-room">
              <div className="room-radar-grid" />
              <div className="room-game-header">
                <div className="room-game-title">
                  <span>SECTOR C // CHAMBRE REPOS</span>
                </div>
                <span className="room-status-badge" style={{ background: "rgba(0, 255, 136, 0.1)", color: "var(--neon-emerald)" }}>
                  AIR PUR A+
                </span>
              </div>

              <div style={{ background: "#060910", padding: "10px", borderRadius: "4px", margin: "auto 0", border: "1px solid var(--hud-border-dim)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "11px", color: "var(--text-dim)" }}>Micro-climat:</span>
                  <strong style={{ fontFamily: "var(--font-mono)", color: "var(--neon-cyan)" }}>
                    {(currentTemp - 1.2).toFixed(1)} °C
                  </strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "4px", fontSize: "11px" }}>
                  <span style={{ color: "var(--text-dim)" }}>Stores Blindés:</span>
                  <strong style={{ color: "var(--neon-emerald)" }}>VERROUILLÉS</strong>
                </div>
              </div>

              <div className="room-actuators-strip">
                <span>Purificateur Nocturne:</span>
                <span className="actuator-tag" style={{ background: "rgba(0, 255, 136, 0.2)", color: "var(--neon-emerald)" }}>
                  HEPA ACTIF
                </span>
              </div>
            </div>

            {/* ROOM 4: ENTRY & EVACUATION AIRLOCK (SECTOR D) */}
            <div
              className="game-room"
              style={{
                background: isFire ? "radial-gradient(circle, rgba(255, 0, 85, 0.25) 0%, #0a0e1a 80%)" : "#0a0e1a"
              }}
            >
              <div className="room-radar-grid" />
              <div className="room-game-header">
                <div className="room-game-title">
                  <Bell size={15} color={isFire ? "var(--neon-rose)" : "var(--neon-cyan)"} />
                  <span>SECTOR D // SAS ÉVACUATION</span>
                </div>
                {/* Rotating Siren Beacon */}
                {isFire ? (
                  <div className="siren-beacon-core">
                    <div className="siren-sweep-light" />
                    <Bell size={16} color="var(--neon-rose)" style={{ position: "relative", zIndex: 3 }} />
                  </div>
                ) : null}
              </div>

              <div
                style={{
                  background: isFire ? "rgba(255, 0, 85, 0.25)" : "#060910",
                  border: `1px solid ${isFire ? "var(--neon-rose)" : "var(--hud-border-dim)"}`,
                  borderRadius: "4px",
                  padding: "10px",
                  textAlign: "center",
                  margin: "auto 0"
                }}
              >
                <div style={{ fontFamily: "var(--font-game)", fontSize: "12px", fontWeight: 800, color: isFire ? "var(--neon-rose)" : "var(--neon-emerald)" }}>
                  {isFire ? "SIRÈNE INCENDIE 115dB DÉPLOYÉE !" : "SAS ENTRÉE SÉCURISÉ // ARMÉ"}
                </div>
                <div style={{ fontSize: "10px", color: "var(--text-dim)", marginTop: "2px" }}>
                  {isFire ? "ÉVACUATION : VOIE NORD LIBÉRÉE" : "CONTRÔLE D'ACCÈS INTÉGRAL"}
                </div>
              </div>

              <div className="room-actuators-strip">
                <span>Porte d'Évacuation:</span>
                <span
                  className="actuator-tag"
                  style={{
                    background: isFire ? "rgba(0, 240, 255, 0.25)" : "rgba(0, 255, 136, 0.2)",
                    color: isFire ? "var(--neon-cyan)" : "var(--neon-emerald)"
                  }}
                >
                  {isFire ? "DÉVERROUILLÉE (URGENCE)" : "BOUCLÉE"}
                </span>
              </div>
            </div>

          </div>
        </main>

        {/* ---------------- COLUMN 3: TELEMETRY RADAR & MISSION DIRECTIVES ---------------- */}
        <aside className="game-panel">
          <div className="panel-game-title">
            <div className="title-wrap">
              <Activity size={16} color="var(--neon-cyan)" />
              <span>RADAR & DIRECTIVES</span>
            </div>
            <button
              onClick={exportSessionLog}
              className="game-btn-toggle"
              style={{ padding: "2px 8px", fontSize: "10px" }}
              title="Télécharger l'historique complet en JSON"
            >
              <Download size={12} /> EXPORT
            </button>
          </div>

          {/* Realtime Cyber Sparkline */}
          <div style={{ background: "#080c14", border: "1px solid var(--hud-border-dim)", borderRadius: "4px", padding: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", fontFamily: "var(--font-mono)", marginBottom: "4px" }}>
              <span style={{ color: "var(--neon-cyan)" }}>● TEMP (°C)</span>
              <span style={{ color: "var(--neon-rose)" }}>● GAZ TVOC (ppb)</span>
            </div>

            <div style={{ width: "100%", height: "130px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData.length > 0 ? chartData : [{ time: "00", temp: 21, gas: 20 }]}>
                  <defs>
                    <linearGradient id="neonCyanGlow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--neon-cyan)" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="var(--neon-cyan)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="neonRoseGlow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--neon-rose)" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="var(--neon-rose)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" hide />
                  <YAxis yAxisId="t" hide domain={["auto", "auto"]} />
                  <YAxis yAxisId="g" orientation="right" hide domain={["auto", "auto"]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#060910",
                      borderColor: "var(--neon-cyan)",
                      borderRadius: "4px",
                      fontSize: "10px",
                      fontFamily: "var(--font-mono)"
                    }}
                  />
                  <Area
                    yAxisId="t"
                    type="monotone"
                    dataKey="temp"
                    stroke="var(--neon-cyan)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#neonCyanGlow)"
                  />
                  <Area
                    yAxisId="g"
                    type="monotone"
                    dataKey="gas"
                    stroke="var(--neon-rose)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#neonRoseGlow)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Mission Directives Logic Matrix */}
          <div className="mission-directive-card">
            <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-dim)", letterSpacing: "0.06em" }}>
              DIRECTIVES D'INFÉRENCE :
            </div>

            <div className={`directive-row ${isOverheat ? "fired-caution" : ""}`}>
              <span>RULE_01 : Temp &gt; 28°C</span>
              <strong style={{ color: isOverheat ? "var(--neon-amber)" : "var(--text-dark)" }}>
                {isOverheat ? "[TRIGGERED]" : "[STANDBY]"}
              </strong>
            </div>

            <div className={`directive-row ${isGas ? "fired-caution" : ""}`}>
              <span>RULE_02 : TVOC &gt; 300 | CO2 &gt; 1k</span>
              <strong style={{ color: isGas ? "var(--neon-amber)" : "var(--text-dark)" }}>
                {isGas ? "[TRIGGERED]" : "[STANDBY]"}
              </strong>
            </div>

            <div className={`directive-row ${isFire ? "fired-hazard" : ""}`}>
              <span>RULE_03 : Feu==1 | Temp &gt; 50°C</span>
              <strong style={{ color: isFire ? "var(--neon-rose)" : "var(--text-dark)" }}>
                {isFire ? "[ALERT ACTIVE]" : "[ARMED]"}
              </strong>
            </div>
          </div>

          {/* Event Stream Log */}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-dim)", letterSpacing: "0.06em" }}>
              MISSION AUDIT LOG :
            </div>

            <div className="mission-stream">
              {history.length === 0 ? (
                <div style={{ fontSize: "11px", color: "var(--text-dark)", textAlign: "center", padding: "16px" }}>
                  En attente de paquets de télémétrie...
                </div>
              ) : (
                history.map((h, i) => {
                  const isCrit = h.decision.alert_level === "danger";
                  const isWarn = h.decision.alert_level === "warning";
                  const col = isCrit ? "var(--neon-rose)" : isWarn ? "var(--neon-amber)" : "var(--neon-emerald)";

                  return (
                    <div
                      key={i}
                      className="stream-event-pill"
                      style={{ borderLeftColor: col }}
                    >
                      <div className="stream-top-row">
                        <span style={{ color: col }}>{h.decision.status}</span>
                        <span style={{ color: "var(--text-dark)", fontSize: "10px" }}>
                          {h.sensor_data.temperature.toFixed(1)}°C | {h.sensor_data.tvoc}ppb
                        </span>
                      </div>
                      <div style={{ color: "var(--text-dim)", fontSize: "10px" }}>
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
