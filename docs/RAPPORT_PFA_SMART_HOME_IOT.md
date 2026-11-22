# ÉCOLE MAROCAINE DES SCIENCES DE L'INGÉNIEUR
### DÉPARTEMENT DÉVELOPPEMENT DIGITAL ET SYSTÈMES D'INFORMATION (5DSI)

---

<br>

<div align="center">

# RAPPORT DE PROJET DE FIN D'ANNÉE (PFA)
### *Dossier de Spécification, Conception et Architecture Logicielle*

<br>

---

## **Conception et Réalisation d'un Simulateur IoT Interactif pour Maison Intelligente**
### *Maquette virtuelle 2D, système expert d'aide à la décision et analyse prédictive en temps réel*

---

<br>

**Domaine :** Internet des Objets (IoT) — Simulation Logicielle & Aide à la Décision  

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

- [Chapitre 1 : Introduction et Cadrage du Projet](#chapitre-1--introduction-et-cadrage-du-projet)
  - [1.1 Contexte Général](#11-contexte-général)
  - [1.2 Présentation du Projet](#12-présentation-du-projet)
  - [1.3 Problématique](#13-problématique)
  - [1.4 Objectifs du Projet](#14-objectifs-du-projet)
    - [1.4.1 Objectifs Fonctionnels](#141-objectifs-fonctionnels)
    - [1.4.2 Objectifs Techniques](#142-objectifs-techniques)
- [Chapitre 2 : Analyse, Spécification et Conception](#chapitre-2--analyse-spécification-et-conception)
  - [2.1 Étude de l'Existant](#21-étude-de-lexistant)
  - [2.2 Besoins Fonctionnels et Non Fonctionnels](#22-besoins-fonctionnels-et-non-fonctionnels)
    - [2.2.1 Besoins Fonctionnels](#221-besoins-fonctionnels)
    - [2.2.2 Besoins Non Fonctionnels](#222-besoins-non-fonctionnels)
  - [2.3 Conception Détaillée (Diagrammes UML & Activités)](#23-conception-détaillée-diagrammes-uml--activités)
    - [2.3.1 Diagramme des Cas d'Utilisation (Use Case)](#231-diagramme-des-cas-dutilisation-use-case)
    - [2.3.2 Diagramme de Classes](#232-diagramme-de-classes)
    - [2.3.3 Diagrammes de Séquence](#233-diagrammes-de-séquence)
    - [2.3.4 Diagrammes d'Activités](#234-diagrammes-dactivités)
  - [2.4 Architecture de l'Application](#24-architecture-de-lapplication)
    - [2.4.1 Architecture Globale à 3 Couches](#241-architecture-globale-à-3-couches)
    - [2.4.2 Pipeline de Télémétrie et Flux de Données](#242-pipeline-de-télémétrie-et-flux-de-données)

---

<div style="page-break-after: always;"></div>

# Chapitre 1 : Introduction et Cadrage du Projet

## 1.1 Contexte Général

L'habitat moderne connaît une mutation technologique profonde sous l'impulsion de l'**Internet des Objets (IoT)**, de l'informatique ubiquitaire et de l'automatisation résidentielle. Aujourd'hui, les bâtiments intègrent un réseau dense d'équipements interconnectés : capteurs environnementaux (température, humidité relative), détecteurs de gaz nocifs (Composés Organiques Volatils Totaux — TVOC, dioxyde de carbone équivalent — $\text{eCO}_2$, hydrogène moléculaire — $\text{H}_2$), détecteurs de fumée et capteurs de présence humaine (PIR).

Dans ce contexte, la **sécurité domestique** et l'**aide à la décision prédictive** soulèvent des enjeux majeurs d'ingénierie :

1. **Prévention des sinistres domestiques :** Les accidents liés aux départs d'incendie ou aux fuites de gaz toxiques et inflammables exigent une détection précoce et une réaction automatisée immédiate afin de protéger les occupants et les biens matériels.
2. **Limites des tests sur installations physiques :** Concevoir, calibrer et valider des algorithmes de sécurité sur une habitation réelle s'avère complexe, coûteux et risqué (impossibilité de déclencher un incendie réel ou une fuite de gaz en environnement universitaire).
3. **Apport de la simulation logicielle et des systèmes experts :** Avant tout déploiement matériel réel, le recours à un **simulateur logiciel interactif** (approche de type *moteur de jeu*) permet de modéliser l'environnement d'une maison, d'injecter des scénarios critiques ou de rejouer des séries de mesures réelles, et de tester la fiabilité d'un **système expert** basé sur une base de règles et une base de connaissances.

---

## 1.2 Présentation du Projet

Le projet **AURA (Smart Home Interactive Simulator)** consiste en la conception et la réalisation d'une plateforme logicielle complète dédiée à la simulation, la surveillance et l'aide à la décision pour une maison intelligente multizone (*Cuisine, Salon, Chambre, Sas d'entrée*).

Contrairement aux systèmes connectés à une infrastructure physique réelle, AURA constitue un **environnement de simulation autonome** structuré autour de trois piliers complémentaires :

- **Un moteur de simulation hybride :** Permettant à l'utilisateur soit de manipuler librement les paramètres physiques de la maison via un *mode Sandbox interactif* (curseurs et scénarios d'incidents), soit d'exécuter un *moteur de rejeu temporel (Replayer)* exploitant un jeu de données réel de plus de **62 630 relevés de capteurs IoT** (`smoke_detection_iot.csv`).
- **Un système expert d'aide à la décision (Backend FastAPI) :** Chargé d'ingérer les mesures simulées, d'évaluer une base de règles déterministes, de calculer des tendances prédictives d'évolution et de commander automatiquement les équipements de secours virtuels.
- **Une maquette virtuelle 2D interactive (Frontend React & TypeScript) :** Inspirée des moteurs de simulation visuelle, elle représente le plan architectural de la maison avec des retours visuels animés en temps réel (flammes, nappes de gaz, ventilation mécanique, climatisation, éclairage intelligent) et des alertes sonores synthétisées.

---

## 1.3 Problématique

La conception d'un outil logiciel de simulation domotique orienté sécurité et aide à la décision soulève plusieurs problématiques techniques et méthodologiques :

- **Comment valider et certifier des règles de sécurité domotique** face à des scénarios d'urgence (incendie, fuite de gaz, surchauffe) sans recourir à des dispositifs matériels coûteux ou dangereux ?
- **Comment coupler un moteur de simulation interactif (type bac à sable) et un rejeu de données historiques réelles** tout en garantissant l'isolation logique des flux pour éviter toute collision de données ?
- **Comment enrichir la supervision par une dimension d'aide à la décision prédictive**, permettant d'anticiper un dépassement de seuil critique à partir de l'évolution récente des mesures ?
- **Comment restituer de manière claire et intuitive l'état spatial de la maison** et le déclenchement automatique des actionneurs en temps réel avec une latence inférieure à $50\text{ ms}$ ?

---

## 1.4 Objectifs du Projet

Les objectifs du projet s'articulent autour de deux dimensions principales :

### 1.4.1 Objectifs Fonctionnels

- **Modélisation spatiale et multi-capteurs :** Représenter une habitation découpée en pièces fonctionnelles intégrant les grandeurs physiques suivantes : Température ($^\circ\text{C}$), Humidité ($\%$), Gaz TVOC ($\text{ppb}$), $\text{eCO}_2$ ($\text{ppm}$), Hydrogène brut ($\text{Raw H}_2$) et Détection de mouvement (PIR).
- **Implémentation d'un système expert à base de règles :**
  - *Règle de confort thermique :* Activation automatique de la climatisation virtuelle lorsque $T > 28^\circ\text{C}$.
  - *Règle d'alerte gaz / pollution :* Fermeture de l'électrovanne d'arrivée de gaz et démarrage de l'extracteur d'air dès que $\text{TVOC} > 300\text{ ppb}$ ou $\text{eCO}_2 > 1000\text{ ppm}$.
  - *Règle d'urgence incendie :* Déclenchement de la sirène générale et déverrouillage automatique de la porte d'évacuation lorsque $\text{Fire Alarm} = 1$ ou $T > 50^\circ\text{C}$.
- **Module d'aide à la décision et prédiction :** Calculer la vitesse de variation des grandeurs critiques (gradient thermique $\Delta T / \Delta t$ et gradient de gaz) afin d'afficher une prédiction de risque avant l'atteinte effective du seuil critique.
- **Pilotage double mode (Sandbox & Replayer) :** Offrir à l'utilisateur une maîtrise complète de la simulation (curseurs manuels, déclenchement d'incidents, lecture/pause, contrôle de vitesse de $1\times$ à $10\times$, et saut direct vers l'événement d'incendie).

### 1.4.2 Objectifs Techniques

- **Communication temps réel bidirectionnelle :** Utiliser le protocole **WebSockets** pour assurer un rafraîchissement instantané de la maquette 2D et des courbes télémétriques ($< 50\text{ ms}$).
- **Cohérence entre maquette et moteur de règles :** Garantir une synchronisation parfaite entre l'état visuel des équipements dans l'interface et les décisions produites par le serveur.
- **Traçabilité et audit :** Enregistrer chronologiquement les mesures et décisions avec possibilité d'exportation au format JSON.

---

<div style="page-break-after: always;"></div>

# Chapitre 2 : Analyse, Spécification et Conception

## 2.1 Étude de l'Existant

Une analyse comparative des solutions existantes dans le domaine de la simulation IoT et de la domotique a permis de positionner notre approche :

| Solution | Avantages | Limites par rapport au besoin |
|---|---|---|
| **Home Assistant / openHAB** | • Écosystème domotique complet.<br>• Compatible avec de nombreux capteurs réels. | • Conçu pour du matériel réel ; inadapté à la simulation de scénarios de sinistres.<br>• Absence de rejeu natif de datasets CSV. |
| **Cisco Packet Tracer / Cooja** | • Simulation précise des protocoles réseau (MQTT, Zigbee, Wi-Fi).<br>• Modélisation de la topologie réseau. | • Approche purement réseau, très abstraite.<br>• Aucune représentation visuelle 2D de l'habitat ni de moteur de jeu interactif. |
| **Plateformes Cloud (Azure / AWS IoT)** | • Haute scalabilité industrielle.<br>• Services analytiques avancés. | • Coût d'infrastructure élevé.<br>• Dépendance au Cloud et latence réseau incompatible avec une démonstration locale autonome. |
| **Notre Solution : AURA Simulator** | • **100% autonome et léger** (FastAPI + React).<br>• **Maquette 2D interactive** avec animations.<br>• **Couplage Sandbox + Replayer CSV (62k lignes)** + prédiction de tendance. | • Périmètre focalisé sur la simulation logicielle résidentielle (sans interfaçage matériel physique dans cette version). |

---

## 2.2 Besoins Fonctionnels et Non Fonctionnels

### 2.2.1 Besoins Fonctionnels

L'application doit permettre à l'**utilisateur** (gestionnaire de sécurité / opérateur de simulation) d'accomplir les fonctionnalités suivantes :

1. **Visualiser le plan architectural 2D de la maison :** Consulter en temps réel l'état de chaque pièce (Cuisine, Salon, Chambre, Hall d'entrée) ainsi que l'état des équipements de secours (électrovanne, extracteur, climatiseur, éclairage, sirène, porte d'évacuation).
2. **Piloter la simulation en mode Sandbox :** Modifier dynamiquement les grandeurs environnementales (température, concentration de gaz TVOC, $\text{eCO}_2$, humidité, présence humaine) via des curseurs ou des boutons de scénarios prédéfinis (*État Normal*, *Surchauffe*, *Fuite de Gaz*, *Incendie Critique*).
3. **Contrôler le rejeu des données historiques (Replayer CSV) :** Lancer, mettre en pause, réinitialiser, accélérer ($1\times$ à $10\times$) la lecture du dataset réel et effectuer un saut temporel direct vers une séquence critique.
4. **Consulter les prédictions et les règles actives :** Visualiser l'état d'activation de chaque règle du système expert ainsi que les alertes prédictives anticipant une dérive dangereuse.
5. **Suivre l'évolution graphique et exporter les journaux :** Observer les courbes temporelles de température et de gaz, et télécharger le journal chronologique des décisions au format JSON.

### 2.2.2 Besoins Non Fonctionnels

- **Réactivité et Temps Réel :** Le temps de latence entre une action de simulation, l'évaluation par le système expert et la mise à jour graphique de l'interface doit être inférieur à $50\text{ ms}$.
- **Cohérence et Isolation des Données :** Le passage en mode Sandbox doit verrouiller la réception des trames issues du Replayer CSV afin de garantir une cohérence absolue entre les actions de l'utilisateur et l'état affiché.
- **Ergonomie et Lisibilité Visuelle :** L'interface doit adopter une représentation claire et intuitive (code couleur dynamique : vert pour normal, ambre pour avertissement, rouge clignotant pour urgence critique).
- **Maintenabilité et Modularité :** Séparation nette entre le moteur de calcul/inférence (Backend Python) et la couche de visualisation (Frontend React/TypeScript).

---

## 2.3 Conception Détaillée (Diagrammes UML & Activités)

### 2.3.1 Diagramme des Cas d'Utilisation (Use Case)

Conformément aux principes de modélisation UML d'un système logiciel de simulation, le système repose sur un acteur humain unique : l'**Utilisateur (Gestionnaire de Sécurité)**. Les capteurs virtuels et le moteur de rejeu constituent des composants internes du simulateur et non des acteurs externes.

<p align="center">
  <img src="diagrams/useCase.png" alt="Diagramme des cas d'utilisation du simulateur AURA" width="90%">
</p>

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

### 2.3.2 Diagramme de Classes

Le diagramme de classes ci-dessous modélise la structure de la simulation : la maison virtuelle composée de pièces, les capteurs simulés générant des mesures temporelles, ainsi que le système expert qui analyse ces mesures pour produire des décisions et piloter les équipements de secours.

<p align="center">
  <img src="diagrams/classe.png" alt="Diagramme de classes de l'application de simulation" width="75%">
</p>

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

### 2.3.3 Diagrammes de Séquence

#### Scénario 1 : Simulation interactive d'un incident en mode Sandbox
Ce diagramme illustre l'injection manuelle d'une anomalie (fuite de gaz) par l'utilisateur et la réponse automatisée du système expert.

<p align="center">
  <img src="diagrams/sequence_1.png" alt="Diagramme de séquence : simulation d'incident en mode Sandbox" width="90%">
</p>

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

#### Scénario 2 : Rejeu temporel CSV et saut direct vers un départ d'incendie
Ce diagramme décrit la commande de téléportation temporelle vers la ligne critique du jeu de données et le traitement en boucle par le moteur de rejeu.

<p align="center">
  <img src="diagrams/sequence_2.png" alt="Diagramme de séquence : rejeu CSV et saut vers l'incendie" width="90%">
</p>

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

### 2.3.4 Diagrammes d'Activités

#### Activité 1 : Processus d'inférence et de décision du Système Expert
Formalise le raisonnement logique et la hiérarchie de règles appliqués à chaque trame reçue :

<p align="center">
  <img src="diagrams/activites_1.png" alt="Diagramme d'activités : processus d'évaluation du Système Expert" width="90%">
</p>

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

#### Activité 2 : Parcours opérationnel de supervision de l'Utilisateur
Formalise le flux de navigation et les choix opérationnels offerts à l'opérateur :

<p align="center">
  <img src="diagrams/activites_2.png" alt="Diagramme d'activités : parcours d'utilisation et choix du mode de simulation" width="85%">
</p>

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

## 2.4 Architecture de l'Application

### 2.4.1 Architecture Globale à 3 Couches

L'application adopte une **architecture modulaire orientée événements** garantissant le découplage entre la génération de données, le raisonnement du système expert et le rendu graphique :

<p align="center">
  <img src="diagrams/Architecture.png" alt="Architecture logicielle modulaire de la plateforme AURA" width="95%">
</p>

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

---

### 2.4.2 Pipeline de Télémétrie et Flux de Données

Le traitement d'une trame télémétrique suit un pipeline déterministe en 5 étapes garantissant l'intégrité des données et la rapidité d'exécution :

$$\text{Source (CSV / Sandbox)} \xrightarrow[\text{POST / JSON}]{\text{Ingestion}} \text{Validation Pydantic} \xrightarrow{\text{Système Expert}} \text{Règles \& Prédiction} \xrightarrow{\text{Broadcast}} \text{WebSocket Push} \xrightarrow{\text{< 50 ms}} \text{Maquette 2D}$$

1. **Ingestion :** Réception des grandeurs simulées sous forme d'objet typé `SensorTelemetry`.
2. **Validation :** Vérification stricte des types numériques et des bornes physiques par **Pydantic**.
3. **Inférence et Prédiction :** Évaluation de la base de règles pour déterminer l'action corrective immédiate et calcul du gradient d'évolution pour l'aide à la décision prédictive.
4. **Diffusion WebSocket :** Sérialisation de la décision et envoi instantané vers l'interface cliente sans rechargement de page.
5. **Restitution Interactive :** Mise à jour visuelle du plan architectural 2D, activation des animations des actionneurs virtuels et actualisation des graphiques.
