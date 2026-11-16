# ECOLE MAROCAINE DES SCIENCES DE L'INGENIEUR
### DÉVELOPPEMENT DIGITAL ET SYSTÈMES D'INFORMATION (5DSI)

---

<br>

<div align="center">

# PROPOSITION DE SUJET
### Projet de Fin d’Année (PFA)

<br>

---

## **Conception et Réalisation d’un Simulateur IoT pour Maison Intelligente**
### *Surveillance temps réel, moteur de décision automatisé et floorplan interactif 2D*

---

<br>

**Domaine :** Internet des Objets (IoT) – Simulation Logicielle & Visualisation Temps Réel  

<br>
<br>

<table width="100%" style="border: none;">
  <tr>
    <td align="left" style="border: none;">
      <strong>Réalisé par :</strong><br>
      • Elyasse EL HATTAB ELIBRAHIMI<br>
      • Abderrahmane MEZIANI
    </td>
    <td align="right" style="border: none;">
      <strong>Année universitaire :</strong><br>
      2026 – 2027
    </td>
  </tr>
</table>

</div>

<div style="page-break-after: always;"></div>

---

## Table des Matières

- [Chapitre 1 : Introduction & Cadrage du Projet](#chapitre-1--introduction--cadrage-du-projet)
  - [1.1 Contexte Général](#11-contexte-général)
  - [1.2 Présentation du Projet](#12-présentation-du-projet)
  - [1.3 Problématique](#13-problématique)
  - [1.4 Objectifs du Projet](#14-objectifs-du-projet)
- [Chapitre 2 : Analyse, Spécification & Conception](#chapitre-2--analyse-spécification--conception)
  - [2.1 Étude de l'Existant](#21-étude-de-lexistant)
  - [2.2 Besoins Fonctionnels et Non Fonctionnels](#22-besoins-fonctionnels-et-non-fonctionnels)
    - [2.2.1 Besoins Fonctionnels](#221-besoins-fonctionnels)
    - [2.2.2 Besoins Non Fonctionnels](#222-besoins-non-fonctionnels)
  - [2.3 Conception Détaillée (Diagrammes UML)](#23-conception-détaillée-diagrammes-uml)
    - [2.3.1 Diagramme des Cas d'Utilisation (Use Case)](#231-diagramme-des-cas-dutilisation-use-case)
    - [2.3.2 Diagramme de Classes](#232-diagramme-de-classes)
    - [2.3.3 Diagrammes de Séquence](#233-diagrammes-de-séquence)
  - [2.4 Architecture de l'Application](#24-architecture-de-lapplication)
    - [2.4.1 Architecture Globale du Système](#241-architecture-globale-du-système)
    - [2.4.2 Composants Backend](#242-composants-backend)
    - [2.4.3 Composants Frontend](#243-composants-frontend)
    - [2.4.4 Pipeline de Télémétrie et Flux de Données](#244-pipeline-de-télémétrie-et-flux-de-données)

---

<div style="page-break-after: always;"></div>

# Chapitre 1 : Introduction & Cadrage du Projet

## 1.1 Contexte Général

L'habitat moderne connaît une transformation technologique majeure sous l'impulsion de l'**Internet des Objets (IoT)**, de l'informatique ubiquitaire et de l'automatisation domotique. Aujourd'hui, les résidences intègrent un nombre exponentiel d'équipements interconnectés : capteurs environnementaux (température, humidité relative), détecteurs de gaz nocifs (Composés Organiques Volatils Totaux - TVOC, dioxyde de carbone équivalent - eCO2, hydrogène moléculaire - H2), capteurs de flamme optiques et radars de détection de présence (PIR).

Dans ce contexte, la **sécurité domestique** et la **gestion thermique prédictive** représentent des défis d'ingénierie critiques :
1. **Risques d'incendies et d'intoxications chimiques :** Les accidents domestiques liés aux départs de feu ou aux fuites de gaz représentent une cause majeure de sinistres graves. La rapidité d'intervention conditionne directement la préservation des vies humaines et des biens matériels.
2. **Transition vers les Jumeaux Numériques (Digital Twins) :** Concevoir et tester des règles de sécurité sur une installation physique réelle s'avère particulièrement complexe, onéreux et dangereux (impossibilité de générer un incendie ou une fuite de gaz toxique réelle sans risque matériel). 
3. **Le rôle incontournable de la simulation logicielle :** La modélisation sous forme de simulateur numérique permet d'émuler fidèlement la télémétrie des capteurs, de reproduire des événements réels issus de jeux de données industriels, et de valider les algorithmes d'automatisation et de pilotage d'actionneurs (vannes d'arrêt, systèmes HVAC, extracteurs d'air, sirènes et sas de sécurité) avant tout déploiement en conditions réelles.

---

## 1.2 Présentation du Projet

Le projet **AURA (Smart Home IoT Digital Twin & Safety Simulator)** est une plateforme logicielle complète conçue pour modéliser, simuler et superviser en temps réel l'état écologique et sécuritaire d'une maison intelligente. 

Le système repose sur une symbiose entre :
- **Un cœur de traitement et d'inférence décisionnelle (Backend FastAPI)** : Capable d'ingérer des flux télémétriques continus, d'évaluer dynamiquement des règles d'urgence et de diffuser les états instantanément via des canaux WebSockets bidirectionnels.
- **Un moteur de rejeu (Replayer Engine)** : Intégré nativement au backend, ce moteur est capable d'itérer sur un dataset réel de plus de **62 600 trames IoT** (contenant des variations réelles de température, d'humidité et d'émissions de gaz lors d'un sinistre), tout en offrant des contrôles fins de navigation temporelle (lecture, pause, accélération de 0.1x à 10x, et téléportation directe vers le départ de feu).
- **Une interface de contrôle et de visualisation tactile (Frontend React 19 + TypeScript + Vite)** : Inspirée des postes de commande tactiques (HUD Cyber Arcade), offrant un plan 2D interactif (floorplan) doté d'animations dynamiques réactives (flammes vives en cas de feu, volutes de fumée toxique, flux de ventilation forcée, sirène rotative 360°, sas d'évacuation d'urgence) et d'un synthétiseur sonore Web Audio API.

---

## 1.3 Problématique

Dans le cadre du développement de systèmes domotiques critiques, les ingénieurs se heurtent à plusieurs verrous technologiques :
- **Comment évaluer et certifier des algorithmes de détection d'urgence sans dépendre d'infrastructures matérielles coûteuses ou dangereuses ?**
- **Comment assurer une transition fluide entre la simulation interactive libre (mode bac à sable) et le banc d'essai sur des données réelles issues du monde physique ?**
- **Comment garantir un temps de réponse déterministe inférieur à 100 millisecondes entre la capture de l'anomalie physique, la prise de décision automatisée et l'activation des mesures conservatoires ?**
- **Comment restituer la complexité de multiples flux de capteurs sous une forme visuelle et spatiale immédiatement compréhensible par un opérateur ou un occupant ?**

Le projet répond à ces problématiques en fournissant un environnement de simulation hybride, alliant rigueur de l'inférence temps réel et ergonomie visuelle immersive.

---

## 1.4 Objectifs du Projet

Les objectifs assignés à ce projet se structurent autour de plusieurs axes :

### 1. Objectifs Fonctionnels
- **Modélisation multi-capteurs :** Prise en charge des grandeurs physiques clés : Température (°C), Humidité (%), TVOC (ppb), eCO2 (ppm), Hydrogène brut (Raw H2), et Présence humaine (PIR).
- **Moteur d'automatisation réflexif (Rules Engine) :** Définition et exécution automatique de règles de sécurité graduées :
  - *Règle Climatisation (HVAC) :* Déclenchement automatique lorsque $T > 28^\circ\text{C}$.
  - *Règle Risque Gaz / Pollution :* Fermeture de l'électrovanne de gaz et activation de l'extraction mécanique d'air (3200 RPM) dès que $\text{TVOC} > 300\text{ ppb}$ ou $\text{eCO2} > 1000\text{ ppm}$.
  - *Règle Sinistre Incendie :* Déclenchement immédiat de la sirène d'évacuation (115 dB) et déverrouillage de sécurité du sas lorsque $\text{Fire Alarm} = 1$ ou $T > 50^\circ\text{C}$.
- **Double mode opérationnel :**
  - *Mode Sandbox :* Manipulation directe par curseurs analogiques et déclenchement de scénarios de stress prédéfinis.
  - *Mode Replayer :* Lecture séquencée d'un dataset IoT réel de 62 630 lignes avec commandes multimédias (Play / Pause / Vitesse / Saut d'index).

### 2. Objectifs Techniques & de Performance
- **Faible latence de bout en bout :** Diffusion des trames télémétriques via **WebSockets** avec un délai d'inférence et d'affichage inférieur à **50 ms**.
- **Isolation logique des flux :** Garantie qu'en mode Sandbox, les trames du Replayer n'écrasent pas les consignes manuelles de l'opérateur (verrou logique côté client).
- **Traçabilité et auditabilité :** Historisation des 25 derniers événements critiques avec possibilité d'export du journal d'audit complet au format JSON structuré.

---

<div style="page-break-after: always;"></div>

# Chapitre 2 : Analyse, Spécification & Conception

## 2.1 Étude de l'Existant

Avant d'entamer la phase de conception, une étude comparative des outils et approches de supervision IoT a été menée.

| Solution Existante | Points Forts | Limites & Lacunes |
|---|---|---|
| **Home Assistant / openHAB** | - Écosystème domotique très riche<br>- Support de milliers de périphériques physiques | - Conçu pour du matériel réel, inadapté à l'injection de pannes simulées<br>- Pas de rejeu dynamique de séries temporelles volumineuses<br>- Configuration complexe |
| **Cisco Packet Tracer / Cooja (Contiki)** | - Excellente simulation des couches réseau (Zigbee, 6LoWPAN, MQTT)<br>- Modélisation des pertes de paquets | - Très abstrait au niveau applicatif<br>- Absence totale de visualisation spatiale 2D de la maison<br>- Rigidité d'intégration avec des frameworks web modernes |
| **Plateformes Cloud (AWS IoT TwinMaker, Azure Digital Twins)** | - Évolutivité industrielle massive<br>- Modélisation 3D avancée | - Coûts d'infrastructure prohibitifs<br>- Forte dépendance propriétaire (Vendor Lock-in)<br>- Nécessite une connexion Internet continue |
| **Notre Solution : AURA Simulator** | - **Totalement autonome et léger** (FastAPI + React)<br>- **Double mode Sandbox / Replayer CSV réel (62k lignes)**<br>- **Floorplan 2D réactif avec animations de danger en direct**<br>- **Latence ultra-faible via WebSockets locaux** | - Limité pour l'instant à une modélisation résidentielle unizone / multizone sans rendu 3D lourd |

L'étude montre qu'**AURA** comble un vide précis : fournir un outil léger, pédagogique et hautement réactif pour l'évaluation immédiate de règles de sûreté domotique.

---

## 2.2 Besoins Fonctionnels et Non Fonctionnels

### 2.2.1 Besoins Fonctionnels

Les exigences fonctionnelles du système sont réparties en quatre sous-systèmes :

1. **Module d'Acquisition & Ingestion Télémétrique :**
   - Réceptionner les trames de données capteurs au format JSON standardisé (`utc`, `temperature`, `humidity`, `tvoc`, `eco2`, `raw_h2`, `fire_alarm`, `room`).
   - Fournir une API REST pour l'injection ponctuelle et un canal WebSocket pour le streaming temps réel.
2. **Moteur d'Évaluation des Règles (Rules Engine) :**
   - Évaluer en temps continu les seuils paramétrables de sécurité.
   - Qualifier l'état général du système selon 4 niveaux : `NORMAL`, `OVERHEAT`, `GAS_LEAK`, `FIRE_EMERGENCY`.
   - Assigner les actions correctives immédiates (`AUCUNE`, `CLIMATISATION_ON`, `FERMETURE_VANNE + VENTILATION_ON`, `ALARME_ACTIVE + EVACUATION`).
3. **Moteur de Simulation & Rejeu (Replayer Engine) :**
   - Charger en mémoire le fichier CSV de télémétrie réelle (`smoke_detection_iot.csv`, 62 630 enregistrements).
   - Offrir une API de contrôle asynchrone : Démarrage (`/start`), Pause (`/pause`), Reprise (`/resume`), Arrêt (`/stop`), Ajustement de cadence (`/speed`), et Saut indexé (`/jump`).
4. **Interface Utilisateur & Visualisation Tactique (HUD) :**
   - Afficher un plan d'étage 2D dynamique spatialisant les pièces (Cuisine, Salon, Couloir, Extérieur).
   - Déclencher des animations vectorielles contextuelles (flammes réalistes, fumée dense, hélice d'extraction en rotation, faisceau radar PIR, sirène lumineuse stroboscopique).
   - Générer un retour audio via des oscillateurs synthétisés (Web Audio API).
   - Tracer des graphiques historiques de tendance (Température et Émissions de Gaz).
   - Permettre l'exportation des logs d'audit au format JSON.

### 2.2.2 Besoins Non Fonctionnels

1. **Performance & Latence :** Le délai de traitement d'une trame par le backend et son affichage sur le frontend doit être strictement inférieur à **50 ms** à une cadence de 10 Hz.
2. **Modularité & Découplage :** L'architecture doit séparer strictement la logique métier (Backend Python/FastAPI) de la couche de présentation (Frontend React/Vite) selon les standards RESTful et WebSockets.
3. **Robustesse & Tolérance aux pannes :** En cas de déconnexion du flux WebSocket, le frontend doit gérer l'état déconnecté sans bloquer les commandes locales de l'utilisateur.
4. **Ergonomie & Lisibilité :** Interface conçue selon les principes de design Cyberpunk / Tactical HUD avec typographies techniques (`Orbitron`, `Rajdhani`, `JetBrains Mono`) garantissant une détection visuelle instantanée des alertes critiques.

---

## 2.3 Conception Détaillée (Diagrammes UML Clairs & Accessibles)

### 2.3.1 Diagramme des Cas d'Utilisation (Use Case)

Ce diagramme illustre les interactions directes entre l'**Utilisateur**, les **Capteurs de la maison** et les fonctionnalités de sécurité offertes par le système :

```mermaid
flowchart TD
    %% Acteurs
    User(["👤 Utilisateur"]):::actorClass
    Capteur(["📡 Capteurs de la maison"]):::actorClass

    %% Système
    subgraph Systeme[" 🏠 Système de Sécurité de la Maison "]
        UC1(["Surveiller l'état de la maison en direct"])
        UC2(["Voir le plan 2D des pièces (Cuisine, Salon...)"])
        UC3(["Tester des scénarios (Chaleur, Fuite de gaz, Feu)"])
        UC4(["Rejouer un enregistrement d'incident réel"])
        UC5(["Détecter automatiquement les dangers"])
        UC6(["Déclencher les équipements de secours"])
        UC7(["Consulter l'historique des alertes"])
    end

    %% Liens Utilisateur
    User --> UC1
    User --> UC2
    User --> UC3
    User --> UC4
    User --> UC7

    %% Liens Capteurs & Détection
    Capteur --> UC5
    UC5 -.->|active automatiquement| UC6
    UC5 -.->|affiche l'alerte sur| UC1

    classDef actorClass fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,font-weight:bold;
```

---

### 2.3.2 Diagramme de Classes

Ce diagramme modélise les entités métier principales du projet de manière claire et compréhensible (la maison, les pièces, les mesures de capteurs, les alertes et les équipements de secours) :

```mermaid
classDiagram
    class Maison {
        +String nom
        +String statutGlobal
    }

    class Piece {
        +String nom
        +String etatActuel
    }

    class MesureCapteur {
        +Float temperature
        +Float niveauFumee
        +Float niveauGaz
        +Boolean presenceDetectee
        +DateTime dateHeure
    }

    class CerveauDecision {
        +analyserMesures(MesureCapteur)
        +detecterDanger()
    }

    class Alerte {
        +String typeDanger
        +String niveauGravite
        +String message
    }

    class EquipementSecours {
        +String nom
        +String type
        +Boolean estActive
        +activer()
        +desactiver()
    }

    class SimulateurHistorique {
        +String fichierDonnees
        +demarrerLecture()
        +mettreEnPause()
        +simulerDepartFeu()
    }

    Maison "1" *-- "many" Piece : contient
    Piece "1" o-- "many" MesureCapteur : enregistre
    CerveauDecision ..> MesureCapteur : analyse
    CerveauDecision --> Alerte : génère
    Alerte ..> EquipementSecours : déclenche
    SimulateurHistorique ..> MesureCapteur : fournit les données
```

---

### 2.3.3 Diagrammes de Séquence

#### Scénario 1 : Détection d'un Danger et Réaction Automatique

Ce diagramme illustre le fonctionnement automatique du système : un capteur relève une anomalie, le système central identifie le danger et déclenche instantanément les équipements de sécurité tout en alertant l'utilisateur sur son écran.

```mermaid
sequenceDiagram
    autonumber
    actor Capteur as 📡 Capteur (Cuisine)
    participant Serveur as 🧠 Système Central
    participant Secours as 🚨 Équipement de Secours
    participant Ecran as 📱 Écran de Contrôle (Utilisateur)

    Capteur->>Serveur: Envoi des mesures (Fumée élevée, Température > 50°C)
    activate Serveur
    Serveur->>Serveur: Analyse : DANGER CRITIQUE (Incendie détecté)
    
    Serveur->>Secours: Activer la sirène + Ventilation d'urgence
    activate Secours
    Secours-->>Serveur: Équipements activés
    deactivate Secours

    Serveur->>Ecran: Alerte transmise instantanément
    deactivate Serveur

    activate Ecran
    Ecran->>Ecran: Afficher les flammes sur le plan 2D de la cuisine
    Ecran->>Ecran: Déclencher le signal sonore d'évacuation
    Ecran->>Ecran: Enregistrer l'incident dans l'historique
    deactivate Ecran
```

---

#### Scénario 2 : Test d'un Scénario par l'Utilisateur (Simulation)

Ce diagramme montre comment un utilisateur peut tester la robustesse de l'installation en déclenchant manuellement un scénario simulé (ex: simulation d'une fuite de gaz).

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 Utilisateur
    participant Ecran as 📱 Écran de Contrôle
    participant Simulateur as ⚙️ Moteur de Simulation
    participant Plan as 🏠 Plan 2D Interactif

    User->>Ecran: Choisir le test : "Simuler une fuite de gaz"
    activate Ecran
    Ecran->>Simulateur: Injecter une forte concentration de gaz
    
    activate Simulateur
    Simulateur->>Simulateur: Évaluer le risque : Niveau Attention
    Simulateur-->>Ecran: Ordre : Couper le gaz et ventiler
    deactivate Simulateur

    Ecran->>Plan: Afficher le nuage de gaz et activer le ventilateur
    Ecran->>User: Confirmation visuelle : "Maison sécurisée automatiquement"
    deactivate Ecran
```

---

## 2.4 Architecture de l'Application

### 2.4.1 Architecture Globale du Système

Pour faciliter la compréhension par le jury, l'architecture globale est organisée en **3 niveaux simples et intuitifs** :

```mermaid
graph TB
    subgraph Niveau1[" 1. Collecte & Simulation des Données "]
        D1["📡 Capteurs Virtuels (Température, Gaz, Fumée)"]
        D2["🧪 Tests Manuels (Curseurs de test)"]
        D3["📁 Historique Réel (Fichier de données)"]
    end

    subgraph Niveau2[" 2. Traitement & Décision Automatique "]
        T1["🧠 Cerveau du Système (Analyse en direct)"]
        T2["⚙️ Règles de Sécurité (Seuils d'alerte)"]
        T3["🚨 Déclenchement Automatique des Secours"]
    end

    subgraph Niveau3[" 3. Affichage & Contrôle (Pour l'Utilisateur) "]
        A1["🏠 Plan 2D de la Maison avec animations"]
        A2["🔔 Alertes Visuelles et Sonores"]
        A3["📊 Graphiques et Historique des Incidents"]
    end

    D1 --> T1
    D2 --> T1
    D3 --> T1

    T1 --> T2
    T2 --> T3

    T3 ==>|Transmission instantanée| A1
    T3 ==>|Transmission instantanée| A2
    T3 ==>|Transmission instantanée| A3
```

---

### 2.4.2 Composants Backend

Le backend est développé en **Python** autour du micro-framework asynchrone **FastAPI** propulsé par le serveur ASGI **Uvicorn** :
1. **Moteur d'API REST (`backend/main.py`) :** Expose les routes de pilotage de la télémétrie manuelle et les contrôles du Replayer (`/api/replayer/*`).
2. **Gestionnaire de WebSockets (`ConnectionManager`) :** Maintient la liste des clients connectés et garantit la diffusion non bloquante (*broadcast*) des trames d'état.
3. **Moteur de Rejeu Asynchrone (`ReplayerEngine`) :**
   - Charge en mémoire vive l'intégralité du dataset Kaggle via la bibliothèque **Pandas**.
   - Exécute une coroutine asynchrone `_loop()` régulée par `asyncio.sleep(delay)`, où le délai s'ajuste dynamiquement selon le multiplicateur de vitesse choisi ($delay = 1.0 / \text{speed}$).
4. **Moteur de Règles Déterministes (`evaluate_rules`) :** Applique une logique d'inférence hiérarchisée :
   - *Priorité 1 :* Détection de flamme (`fire_alarm == 1`) ou température critique ($T > 50^\circ\text{C}$).
   - *Priorité 2 :* Fuite de gaz ($\text{TVOC} > 300\text{ ppb}$ ou $\text{eCO2} > 1000\text{ ppm}$).
   - *Priorité 3 :* Surchauffe thermique ambiante ($T > 28^\circ\text{C}$).

---

### 2.4.3 Composants Frontend

Le frontend a été développé avec **React 19**, **TypeScript** et bundlé par **Vite 8** pour des performances de rendu maximales :
1. **Floorplan 2D Interactif :** Composant vectoriel spatialisé représentant le plan de masse de la maison. Il réagit en temps réel en appliquant des classes CSS conditionnelles déclenchant des animations complexes (flammes de particules en CSS keyframes, nappes de gaz toxique semi-transparentes, rotation de l'hélice du ventilateur, gyrophare d'urgence).
2. **Deck de Contrôle Arcade / Sandbox :** Panneau de commande ergonomique permettant à l'opérateur d'injecter manuellement des grandeurs physiques (curseurs de température, gaz, humidité) et de basculer instantanément d'un scénario à l'autre (*Conditions Normales*, *Surchauffe*, *Fuite Toxique*, *Incendie Majeur*).
3. **Verrou Logique Anti-Collision :** En mode Sandbox, un filtre applicatif basé sur des références React (`modeRef`) ignore les trames issues du replayer CSV pour préserver l'intégrité des manipulations manuelles de l'opérateur.
4. **Moteur Audio Synthétisé (Web Audio API) :** Génère dynamiquement des alertes sonores (ondes en dents de scie *sawtooth* à 880 Hz) sans nécessiter de fichiers audio externes, garantissant un fonctionnement 100% hors-ligne.
5. **Composant de Visualisation Temporelle (Recharts) :** Courbes graphiques de surface (*AreaChart*) affichant en temps réel l'évolution conjointe de la température et de la pollution gazeuse.
6. **Journal d'Audit & Exportateur de Données :** Tableau d'événements horodatés avec statut et niveau d'alerte, intégrant une fonction de sérialisation et téléchargement direct en fichier JSON.

---

### 2.4.4 Pipeline de Télémétrie et Flux de Données

Le flux d'information suit un pipeline strict en 5 étapes garantissant l'intégrité et la traçabilité des données :

$$\text{Source de Données} \xrightarrow[\text{POST / CSV}]{\text{Ingestion}} \text{Validation Pydantic} \xrightarrow{\text{Inférence}} \text{Rules Engine} \xrightarrow{\text{Packaging}} \text{WebSocket Push} \xrightarrow{\text{Rendu < 50ms}} \text{IHM HUD 2D}$$

1. **Ingestion :** La trame brute issue d'un capteur ou du Replayer est instanciée sous la forme d'un modèle typé `SensorTelemetry`.
2. **Validation :** Contrôle rigoureux des types et des plages numériques par **Pydantic**.
3. **Inférence & Décision :** La fonction `evaluate_rules` calcule instantanément le niveau de risque et l'actionneur cible.
4. **Diffusion WebSocket :** Le payload unifié (données capteurs + décision + métadonnées de lecture) est sérialisé en JSON et diffusé aux clients connectés.
5. **Actuation & Rendu :** Le client React désérialise le message, met à jour les états des actionneurs virtuels, anime le plan 2D, émet un signal sonore si nécessaire et actualise les courbes télémétriques.
