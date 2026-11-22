# 📊 Codes Source des Diagrammes UML & Activités (Mermaid)
> **Projet :** Conception et Réalisation d'un Simulateur IoT Interactif pour Maison Intelligente (AURA)  
> **Auteurs :** Elyasse EL HATTAB ELIBRAHIMI & Abderrahmane MEZIANI  
> **Établissement :** EMSI — 5DSI (2026–2027)  
> **Plateforme recommandée pour tester / exporter en PNG/SVG :** [https://mermaid.live](https://mermaid.live)

---

## 1. Diagramme des Cas d'Utilisation (Use Case)

```mermaid
flowchart TD
    User(["👤 Utilisateur\n(Gestionnaire de Sécurité)"]):::actorClass

    subgraph System[" Système AURA — Simulateur IoT & Aide à la Décision "]
        UC1(["Superviser l'état de la maison\n(Plan 2D & Actionneurs)"])
        UC2(["Simuler des incidents en mode Sandbox\n(Curseurs & Scénarios)"])
        UC3(["Piloter le Replayer CSV\n(Play, Pause, Vitesse, Saut)"])
        UC4(["Consulter les prédictions\net courbes télémétriques"])
        UC5(["Exporter le journal d'audit (JSON)"])
        UC6(["Évaluer les règles\n(Système Expert)"])
        UC7(["Déclencher les équipements\nde secours virtuels"])
    end

    User --> UC1
    User --> UC2
    User --> UC3
    User --> UC4
    User --> UC5

    UC2 -.->|«include»| UC6
    UC3 -.->|«include»| UC6
    UC6 -.->|«include»| UC7

    classDef actorClass fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,font-weight:bold;
```

---

## 2. Diagramme de Classes

```mermaid
classDiagram
    class Maison {
        +String nom
        +String statutGlobal
        +calculerStatutGlobal() String
    }

    class Piece {
        +String nom
        +String etatActuel
        +mettreAJourEtat(etat: String) void
    }

    class SimulateurHistorique {
        +String fichierCSV
        +int indexCourant
        +float vitesse
        +bool enCours
        +demarrerLecture() void
        +mettreEnPause() void
        +sauterVersIndex(idx: int) void
    }

    class MesureCapteur {
        +int timestamp
        +float temperature
        +float humidite
        +float tvoc
        +float eco2
        +int fireAlarm
        +validerDonnees() bool
    }

    class SystemeExpert {
        +float seuilTemp = 28.0
        +float seuilGaz = 300.0
        +float seuilFeu = 50.0
        +analyserMesure(m: MesureCapteur) Decision
        +predireTendance(hist: List) String
    }

    class Decision {
        +String statut
        +String niveauAlerte
        +String actionCible
        +String message
        +String prediction
    }

    class EquipementSecours {
        +String nom
        +String type
        +bool estActive
        +activer() void
        +desactiver() void
    }

    Maison "1" *-- "1..*" Piece : contient
    Piece "1" o-- "0..*" MesureCapteur : enregistre
    Piece "1" -- "1..*" EquipementSecours : équipe
    SimulateurHistorique ..> MesureCapteur : génère
    MesureCapteur <.. SystemeExpert : analyse
    SystemeExpert --> Decision : produit
    Decision --> EquipementSecours : commande
```

---

## 3. Diagramme de Séquence 1 : Simulation en mode Sandbox (Fuite de Gaz)

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 Utilisateur (Gestionnaire)
    participant UI as 🖥️ Interface 2D (React)
    participant Server as ⚡ Serveur FastAPI
    participant Expert as 🧠 Système Expert

    User->>UI: 1 Déclenche scénario (ex: Fuite de Gaz)
    activate UI
    UI->>Server: 2 POST /api/telemetry (JSON)
    activate Server
    Server->>Expert: 3 analyserMesure() + predireTendance()
    activate Expert
    Expert-->>Server: 4 Decision (GAS_LEAK, Vanne OFF, Alerte)
    deactivate Expert
    Server-->>UI: 5 Diffusion WebSocket (Broadcast)
    deactivate Server
    UI->>UI: 6 Anime nuage gaz, ferme vanne & active extracteur
    UI-->>User: 7 Restitution visuelle 2D & alerte sonore
    deactivate UI
```

---

## 4. Diagramme de Séquence 2 : Rejeu CSV & Saut vers l'Incendie (Row 3170)

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 Utilisateur (Gestionnaire)
    participant UI as 🖥️ Interface 2D (React)
    participant Server as ⚡ Serveur FastAPI
    participant Replayer as ⏱️ Simulateur Historique
    participant Expert as 🧠 Système Expert

    User->>UI: 1 Clic sur "Sauter à l'Incendie (Row 3170)"
    activate UI
    UI->>Server: 2 POST /api/replayer/jump?index=3170
    activate Server
    Server->>Replayer: 3 sauterVersIndex(3170)
    activate Replayer
    Replayer-->>Server: 4 Index mis à jour
    deactivate Replayer
    Server-->>UI: 5 200 OK
    deactivate Server

    loop Lecture continue du Dataset CSV
        activate Replayer
        Replayer->>Replayer: 6 Lit la ligne courante (Temp, TVOC, Fire=1)
        Replayer->>Expert: 7 analyserMesure(mesure)
        activate Expert
        Expert-->>Replayer: 8 Decision (FIRE_EMERGENCY, Sirène ON)
        deactivate Expert
        Replayer-->>UI: 9 Diffusion WebSocket (Mesure + Décision)
        deactivate Replayer
        UI->>UI: 10 Active flammes 2D, sirène & déverrouille sas
        UI-->>User: 11 Alerte critique visuelle & sonore
    end
    deactivate UI
```

---

## 5. Diagramme d'Activités 1 : Processus d'inférence du Système Expert

```mermaid
flowchart TD
    Start([● Début]) --> Ingest["Réception d'une trame télémétrique (JSON)"]
    Ingest --> Validate["Validation des types et bornes (Pydantic)"]
    Validate --> CheckValid{"Données valides ?"}
    
    CheckValid -- Non --> Reject["Rejeter la trame (Erreur 422)"]
    Reject --> End1([◎ Fin])

    CheckValid -- Oui --> Predict["Calculer le gradient d'évolution (Prédiction)"]
    
    Predict --> CheckFire{"Fire Alarm == 1\nOU Temp > 50°C ?"}
    CheckFire -- Oui --> StFire["Statut = FIRE_EMERGENCY"]
    StFire --> ActFire["Action = Sirène ON + Déverrouiller Porte + Couper Gaz"]

    CheckFire -- Non --> CheckGas{"TVOC > 300 ppb\nOU eCO2 > 1000 ppm ?"}
    CheckGas -- Oui --> StGas["Statut = GAS_LEAK"]
    StGas --> ActGas["Action = Fermer Électrovanne + Extracteur ON"]

    CheckGas -- Non --> CheckHeat{"Temp > 28°C ?"}
    CheckHeat -- Oui --> StHeat["Statut = OVERHEAT"]
    StHeat --> ActHeat["Action = Activer Climatisation Salon"]

    CheckHeat -- Non --> StNorm["Statut = NORMAL"]
    StNorm --> ActNorm["Action = AUCUNE (Surveillance continue)"]

    ActFire --> Merge["Diffuser l'état et la décision via WebSocket"]
    ActGas --> Merge
    ActHeat --> Merge
    ActNorm --> Merge

    Merge --> UpdateUI["Mettre à jour la maquette 2D et le journal d'audit"]
    UpdateUI --> End2([◎ Fin])
```

---

## 6. Diagramme d'Activités 2 : Parcours opérationnel de l'Utilisateur

```mermaid
flowchart TD
    Start([● Début]) --> Open["Ouvrir l'interface web AURA Simulator"]
    Open --> Connect["Connexion automatique au flux WebSocket"]
    Connect --> Choose{"Choisir le mode d'opération"}

    %% Branche Sandbox
    Choose -- Mode Sandbox --> Lock["Activer le verrou anti-collision CSV"]
    Lock --> Sliders["Ajuster les curseurs (Temp, Gaz, Humidité) ou lancer un scénario"]
    Sliders --> React2D["Observer la réaction des capteurs et des actionneurs 2D"]
    React2D --> MoreTest{"Continuer les tests manuels ?"}
    MoreTest -- Oui --> Sliders
    MoreTest -- Non --> AuditBranch

    %% Branche Replayer
    Choose -- Mode Replayer CSV --> Play["Lancer la lecture du dataset historique (Play)"]
    Play --> Controls["Contrôler la vitesse (1x à 10x) ou sauter vers un événement"]
    Controls --> Curves["Analyser les courbes télémétriques et les prédictions"]
    Curves --> MoreReplay{"Continuer la lecture CSV ?"}
    MoreReplay -- Oui --> Controls
    MoreReplay -- Non --> AuditBranch

    %% Export Audit
    AuditBranch{"Exporter le rapport d'audit ?"}
    AuditBranch -- Oui --> Download["Télécharger l'historique chronologique (JSON)"]
    Download --> EndSuccess([◎ Fin])
    AuditBranch -- Non --> EndSuccess
```

---

## 7. Diagramme d'Architecture Logicielle Modulaire (3 Couches)

```mermaid
graph LR
    subgraph Layer1["1. Couche Simulation"]
        CSV["Dataset Kaggle CSV\n(62 630 relevés)"] --> Replayer["Moteur Replayer\n(Play / Pause / Vitesse)"]
        Sandbox["Contrôleur Sandbox\n(Curseurs & Incidents)"]
    end

    subgraph Layer2["2. Système Expert (Backend FastAPI)"]
        API["API REST FastAPI &\nValidation Pydantic"]
        Rules["Base de Règles &\nAnalyse Prédictive"]
        WS["Gestionnaire WebSocket\n(Diffusion Temps Réel)"]
        API --> Rules --> WS
    end

    subgraph Layer3["3. Visualisation (Frontend React)"]
        UI2D["Maquette 2D Interactive\n(Animations SVG/CSS)"]
        Charts["Courbes Télémétriques &\nIndicateurs Prédictifs"]
        Audio["Synthèse Audio SFX &\nExport Audit JSON"]
    end

    Replayer -->|HTTP / JSON| API
    Sandbox -->|HTTP / JSON| API

    WS ==>|WS < 50 ms| UI2D
    WS ==>|WS < 50 ms| Charts
    WS ==>|WS < 50 ms| Audio
```
