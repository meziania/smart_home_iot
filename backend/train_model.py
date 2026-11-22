#!/usr/bin/env python3
"""
Script d'entraînement du modèle prédictif XGBoost pour AURA Smart Home
Prédit le risque d'incendie (Fire Alarm) à partir des mesures de capteurs :
- Temperature[C] -> Temperature_C
- Humidity[%]    -> Humidity_pct
- TVOC[ppb]      -> TVOC_ppb
- eCO2[ppm]      -> eCO2_ppm
- Raw H2         -> Raw_H2

Sauvegarde le modèle final dans backend/model_xgb.json
"""

import os
import sys
import json
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score, roc_auc_score
from xgboost import XGBClassifier

# Définition des chemins
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
POSSIBLE_CSV_PATHS = [
    os.path.join(BASE_DIR, "data", "smoke_detection_iot.csv"),
    os.path.join(BASE_DIR, "..", "data", "smoke_detection_iot.csv"),
    os.path.join(os.getcwd(), "data", "smoke_detection_iot.csv"),
    os.path.join(os.getcwd(), "backend", "data", "smoke_detection_iot.csv"),
]

MODEL_OUTPUT_PATH = os.path.join(BASE_DIR, "model_xgb.json")

# Mapping des colonnes pour éviter les caractères [, ] interdits par XGBoost
RAW_FEATURES = [
    "Temperature[C]",
    "Humidity[%]",
    "TVOC[ppb]",
    "eCO2[ppm]",
    "Raw H2"
]
COLUMN_MAPPING = {
    "Temperature[C]": "Temperature_C",
    "Humidity[%]": "Humidity_pct",
    "TVOC[ppb]": "TVOC_ppb",
    "eCO2[ppm]": "eCO2_ppm",
    "Raw H2": "Raw_H2"
}
CLEAN_FEATURES = [COLUMN_MAPPING[f] for f in RAW_FEATURES]
TARGET_NAME = "Fire Alarm"

def find_dataset() -> str:
    for path in POSSIBLE_CSV_PATHS:
        if os.path.exists(path):
            return os.path.abspath(path)
    raise FileNotFoundError(f"Impossible de trouver 'smoke_detection_iot.csv' dans : {POSSIBLE_CSV_PATHS}")

def train():
    print("=" * 60)
    print("🤖 ENTRAÎNEMENT DU MODÈLE XGBOOST - AURA SMART HOME")
    print("=" * 60)

    csv_path = find_dataset()
    print(f"📂 Chargement du dataset depuis : {csv_path}")
    df = pd.read_csv(csv_path)

    # Nettoyage des noms de colonnes
    df.columns = [c.strip() for c in df.columns]

    # Vérification des colonnes nécessaires
    for col in RAW_FEATURES + [TARGET_NAME]:
        if col not in df.columns:
            raise KeyError(f"La colonne requise '{col}' est absente du fichier CSV !")

    # Renommage des colonnes pour la conformité XGBoost
    df = df.rename(columns=COLUMN_MAPPING)

    print(f"📊 Dataset chargé avec succès : {len(df):,} enregistrements.")
    print(f"   Variables explicatives (X) : {CLEAN_FEATURES}")
    print(f"   Variable cible (y) : '{TARGET_NAME}'")

    X = df[CLEAN_FEATURES]
    y = df[TARGET_NAME]

    distribution = y.value_counts(normalize=True).to_dict()
    print(f"   Répartition des classes : Normal (0) = {distribution.get(0, 0)*100:.1f}%, Feu (1) = {distribution.get(1, 0)*100:.1f}%")

    # Découpage Apprentissage / Test (80% / 20%)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    print(f"🧠 Entraînement de XGBClassifier (n_estimators=100, max_depth=5)...")
    model = XGBClassifier(
        n_estimators=100,
        max_depth=5,
        learning_rate=0.1,
        eval_metric="logloss",
        random_state=42
    )
    model.fit(X_train, y_train)

    # Évaluation du modèle
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1]

    accuracy = accuracy_score(y_test, y_pred)
    roc_auc = roc_auc_score(y_test, y_prob)

    print("\n" + "=" * 60)
    print("🎯 RÉSULTATS DE L'ÉVALUATION")
    print("=" * 60)
    print(f" Précision globale (Accuracy) : {accuracy * 100:.2f}%")
    print(f" Score ROC-AUC                : {roc_auc:.4f}")
    print("\nRapport de classification détaillé :")
    print(classification_report(y_test, y_pred, target_names=["Normal (0)", "Alarme Feu (1)"]))

    # Importance des variables
    print("📈 Importance des capteurs dans la décision IA :")
    importances = model.feature_importances_
    for feat, imp in sorted(zip(CLEAN_FEATURES, importances), key=lambda x: x[1], reverse=True):
        print(f"   - {feat:16s} : {imp * 100:5.2f}%")

    # Sauvegarde du modèle au format JSON
    print(f"\n💾 Sauvegarde du modèle dans : {MODEL_OUTPUT_PATH}")
    model.save_model(MODEL_OUTPUT_PATH)

    # Test de rechargement pour vérification
    test_model = XGBClassifier()
    test_model.load_model(MODEL_OUTPUT_PATH)
    sample = pd.DataFrame([{
        "Temperature_C": 55.0,
        "Humidity_pct": 45.0,
        "TVOC_ppb": 850.0,
        "eCO2_ppm": 1200.0,
        "Raw_H2": 12800.0
    }])
    sample_prob = float(test_model.predict_proba(sample)[0, 1])
    print(f"🧪 Test de validation (Conditions incendie) -> Probabilité prédite : {sample_prob * 100:.1f}%")

    # Test avec conditions normales
    sample_normal = pd.DataFrame([{
        "Temperature_C": 20.0,
        "Humidity_pct": 57.0,
        "TVOC_ppb": 0.0,
        "eCO2_ppm": 400.0,
        "Raw_H2": 12300.0
    }])
    sample_prob_norm = float(test_model.predict_proba(sample_normal)[0, 1])
    print(f"🧪 Test de validation (Conditions normales) -> Probabilité prédite : {sample_prob_norm * 100:.1f}%")

    print("\n✅ Modèle XGBoost prêt et opérationnel pour l'inférence temps réel !\n")

if __name__ == "__main__":
    train()
