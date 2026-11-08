import time
import pandas as pd
import requests

CSV_PATH = "../data/smoke_detection_iot.csv"
BACKEND_URL = "http://127.0.0.1:8000/api/telemetry"

print(f"Chargement dyal dataset men: {CSV_PATH}")
df = pd.read_csv(CSV_PATH)

# N-na9iw asmati d les colonnes (hit fihom espaces w crochet)
df.columns = [c.strip() for c in df.columns]

print(f"Dataset fih {len(df)} enregistrements. Bdayna l-envoi...")

# Replay ligne par ligne
for index, row in df.iterrows():
    payload = {
        "utc": int(row["UTC"]),
        "temperature": float(row["Temperature[C]"]),
        "humidity": float(row["Humidity[%]"]),
        "tvoc": float(row["TVOC[ppb]"]),
        "eco2": float(row["eCO2[ppm]"]),
        "raw_h2": float(row["Raw H2"]),
        "fire_alarm": int(row["Fire Alarm"]),
        "room": "Cuisine"
    }

    try:
        res = requests.post(BACKEND_URL, json=payload, timeout=2)
        dec = res.json().get("processed_decision", {})
        status = dec.get("status")
        action = dec.get("action")
        
        print(f"[{index}] Temp: {payload['temperature']}°C | Gaz(TVOC): {payload['tvoc']} | Statut: {status} -> Action: {action}")
    except Exception as e:
        print(f"Erreur d'envoi: {e}")

    # Pause dyal 1 seconde bin kolla lecture bach n-7essou b flux IoT réel
    time.sleep(1)