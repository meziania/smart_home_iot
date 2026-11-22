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
### *Maquette virtuelle 2D, système expert d'aide à la décision, prédiction IA (XGBoost) et alertes automatisées*

---

<br>

**Domaine :** Internet des Objets (IoT) — Simulation Logicielle, Intelligence Artificielle & Sécurité Domotique  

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
    - [2.4.1 Architecture Globale à 4 Couches](#241-architecture-globale-à-4-couches)
    - [2.4.2 Pipeline de Télémétrie, Inférence IA et Notification](#242-pipeline-de-télémétrie-inférence-ia-et-notification)

---

<div style="page-break-after: always;"></div>

# Chapitre 1 : Introduction et Cadrage du Projet

## 1.1 Contexte Général

L'habitat moderne connaît une mutation technologique profonde sous l'impulsion de l'**Internet des Objets (IoT)**, de l'informatique ubiquitaire et de l'automatisation résidentielle. Aujourd'hui, les bâtiments intègrent un réseau dense d'équipements interconnectés : capteurs environnementaux (température, humidité relative), détecteurs de gaz nocifs (Composés Organiques Volatils Totaux — TVOC, dioxyde de carbone équivalent — $\text{eCO}_2$, hydrogène moléculaire — $\text{H}_2$), détecteurs de fumée optiques et capteurs de présence humaine (PIR).

Dans ce contexte, la **sécurité domestique** et l'**aide à la décision prédictive** soulèvent des enjeux majeurs d'ingénierie :

1. **Prévention des sinistres domestiques :** Les accidents liés aux départs d'incendie ou aux fuites de gaz toxiques et inflammables exigent une détection précoce, une évaluation automatique des risques et une réaction automatisée immédiate afin de protéger les occupants et les infrastructures.
2. **Limites des expérimentations sur installations physiques :** Concevoir, calibrer et valider des algorithmes de sécurité sur une habitation réelle s'avère complexe, coûteux et dangereux (impossibilité de déclencher un incendie réel ou une fuite de gaz toxique en environnement académique).
3. **Apport de la simulation logicielle, de l'Intelligence Artificielle et des Systèmes Experts :** Avant tout déploiement matériel réel, le recours à un **simulateur logiciel interactif** couplé à un **modèle d'Intelligence Artificielle (XGBoost)** et à un **système expert déterministe** permet de modéliser fidèlement l'environnement, de prédire le risque en amont, de piloter les actionneurs de sécurité, de consigner les alertes en base de données et de notifier immédiatement les gestionnaires par email.

---

## 1.2 Présentation du Projet

Le projet **AURA (Smart Home Interactive Simulator)** consiste en la conception et la réalisation d'une plateforme logicielle complète dédiée à la simulation, la surveillance temps réel, l'inférence prédictive par Machine Learning et l'aide à la décision pour une maison intelligente multizone (*Cuisine, Salon, Chambre, Sas d'entrée*).

La plateforme AURA est articulée autour de **4 blocs fonctionnels complémentaires** :

1. **Sources de Données & Simulation :**
   - *Mode Manuel (Sandbox) :* Manipulation libre des grandeurs physiques par curseurs interactifs et déclenchement instantané de scénarios types (*Normal, Surchauffe, Fuite de Gaz, Incendie*).
   - *Mode Données Historiques (Replayer CSV) :* Rejeu cadencé d'un jeu de données réel issu de capteurs IoT comportant **62 630 relevés** (`smoke_detection_iot.csv`) avec contrôles multimédias (Play, Pause, Vitesse $1\times$ à $10\times$, et saut direct vers l'événement d'incendie à la ligne 3170).
2. **Cœur Intelligent (Serveur FastAPI) :**
   - *Système Expert à base de règles :* Évaluation instantanée des seuils de criticité environnementale.
   - *Modèle d'Intelligence Artificielle (XGBoost) :* Classifieur entraîné sur 62 630 mesures réelles, calculant à chaque trame une probabilité prédictive de risque d'incendie (`scoreRisqueIA` en %).
3. **Stockage & Alertes :**
   - *Base de Données PostgreSQL 16 (via SQLAlchemy) :* Persistance structurée et historisation des alertes critiques (`status`, `action`, `ai_risk_score`, `temperature`, `tvoc`, `room`, `timestamp`).
   - *Service Messagerie SMTP (Mailpit) :* Envoi automatique d'emails d'alerte HTML détaillés au gestionnaire de sécurité dès qu'une anomalie grave est identifiée.
4. **Interface Utilisateur Interactive (React 19 & TypeScript) :**
   - Plan architectural 2D multizone avec animations vectorielles en direct (flammes de combustion, nappes de gaz toxique, rotation d'hélice d'extraction, climatisation, sas de secours).
   - Jauge dynamique de prédiction IA (XGBoost), graphiques télémétriques temps réel et synthétiseur sonore Web Audio API.

---

## 1.3 Problématique

La conception d'une plateforme logicielle de simulation domotique orientée sécurité soulève plusieurs défis majeurs :

- **Comment valider et éprouver des règles de sécurité domotique** face à des scénarios d'urgence sans recourir à des installations matérielles destructives ou onéreuses ?
- **Comment combiner la flexibilité d'une simulation manuelle (Sandbox) et la rigueur d'un banc d'essai sur données réelles (Replayer CSV 62k)** tout en évitant toute collision de données ?
- **Comment enrichir l'évaluation classique par seuils grâce à l'Intelligence Artificielle**, afin d'obtenir un score prédictif fiable de probabilité de sinistre ?
- **Comment assurer une chaîne complète d'action post-détection**, incluant l'actionnement immédiat des équipements de secours virtuels, la persistance des preuves d'audit en base de données relationnelle et la notification par messagerie ?

---

## 1.4 Objectifs du Projet

### 1.4.1 Objectifs Fonctionnels

- **Modélisation multi-capteurs :** Prise en charge des variables d'ambiance clés : Température ($^\circ\text{C}$), Humidité ($\%$), Gaz TVOC ($\text{ppb}$), Dioxyde de carbone équivalent $\text{eCO}_2$ ($\text{ppm}$), Hydrogène brut ($\text{Raw H}_2$) et Détection de présence (PIR).
- **Règles d'actionnement du Système Expert :**
  - *Confort thermique :* Déclenchement automatique de la climatisation dès que $T > 28^\circ\text{C}$.
  - *Fuite de gaz / Pollution :* Fermeture immédiate de l'électrovanne de gaz et démarrage de l'extracteur d'air mécanique dès que $\text{TVOC} > 300\text{ ppb}$ ou $\text{eCO}_2 > 1000\text{ ppm}$.
  - *Urgence incendie :* Déclenchement de la sirène d'alarme générale, déverrouillage de sécurité du sas d'évacuation et coupure de la vanne lorsque $\text{Fire Alarm} == 1$ ou $T > 50^\circ\text{C}$.
- **Inférence IA prédictive :** Intégration d'un modèle **XGBoost** sérialisé (`model_xgb.json`) délivrant une précision d'apprentissage supérieure à $99.9\%$ et calculant le score de risque à chaque cycle.
- **Persistance & Notification automatique :** Enregistrement des événements d'alerte dans PostgreSQL et transmission d'emails d'urgence via SMTP vers Mailpit.

### 1.4.2 Objectifs Techniques

- **Communication temps réel bidirectionnelle :** Utilisation de **WebSockets** assurant une latence de diffusion inférieure à $50\text{ ms}$.
- **Conteneurisation Docker :** Déploiement standardisé des services auxiliaires (PostgreSQL 16 et Mailpit) via `docker-compose.yml`.
- **Découplage architectural :** Séparation stricte entre les couches de simulation, d'inférence décisionnelle/IA, de stockage et d'interface graphique.

---

<div style="page-break-after: always;"></div>

# Chapitre 2 : Analyse, Spécification et Conception

## 2.1 Étude de l'Existant

| Solution | Points Forts | Limites par rapport au besoin |
|---|---|---|
| **Home Assistant / openHAB** | • Écosystème domotique mature.<br>• Nombreux pilotes pour matériel réel. | • Inadapté à la simulation virtuelle d'incidents destructifs.<br>• Pas de rejeu intégré de séries temporelles CSV volumineuses. |
| **Cisco Packet Tracer / Cooja** | • Simulation avancée des protocoles réseau (Zigbee, MQTT, 6LoWPAN). | • Approche abstraite réseau sans représentation spatiale de l'habitat.<br>• Pas de couplage avec un modèle de Machine Learning. |
| **Plateformes Cloud (Azure / AWS IoT)** | • Forte scalabilité industrielle.<br>• Services analytiques hébergés. | • Coût récurrent important.<br>• Dépendance au réseau externe incompatible avec une exécution locale autonome. |
| **Notre Solution : AURA Simulator** | • **100% autonome et léger** (FastAPI + React 19).<br>• **Couplage Système Expert + Modèle XGBoost (99.9% accuracy)**.<br>• **Maquette 2D interactive réactive** + Replayer 62k lignes.<br>• **Persistance PostgreSQL & alertes SMTP Mailpit**. | • Périmètre orienté simulation logicielle multizone (sans interfaces physiques directes dans cette version). |

---

## 2.2 Besoins Fonctionnels et Non Fonctionnels

### 2.2.1 Besoins Fonctionnels

1. **Visualiser le plan 2D et l'état des pièces :** Visualiser en direct les indicateurs de chaque zone (Cuisine, Salon, Couloir, Sas) et l'état dynamique des actionneurs virtuels.
2. **Piloter la simulation en Mode Manuel :** Injecter manuellement des valeurs personnalisées ou tester des scénarios d'urgence prédéfinis.
3. **Rejouer les données réelles (Mode Historique) :** Parcourir les 62 630 mesures réelles avec commandes de lecture, réglage de cadence et téléportation temporelle vers l'incendie (Row 3170).
4. **Consulter la prédiction de risque IA :** Visualiser la jauge de risque calculée en continu par le modèle XGBoost.
5. **Consulter l'historique des alertes et les emails :** Accéder aux alertes sauvegardées en base de données et inspecter les emails d'urgence reçus dans Mailpit.

### 2.2.2 Besoins Non Fonctionnels

- **Performance temps réel :** Délai d'évaluation et de rafraîchissement visuel inférieur à $50\text{ ms}$.
- **Résilience logicielle :** En cas d'indisponibilité temporaire de la base de données ou du serveur SMTP, le cœur de simulation continue son exécution en mode mémoire local sans interruption.
- **Ergonomie visuelle :** Code couleur immédiat (Vert = Normal, Ambre = Avertissement, Rouge clignotant = Urgence critique).

---

## 2.3 Conception Détaillée (Diagrammes UML & Activités)

### 2.3.1 Diagramme des Cas d'Utilisation (Use Case)

Le système est piloté par un acteur unique : l'**Utilisateur (Gestionnaire de Sécurité)**. Les fonctionnalités d'évaluation des règles, d'inférence IA, de sauvegarde et d'alerte par email sont déclenchées de façon automatisée en inclusion.

<p align="center">
  <img src="diagrams/useCase.png" alt="Diagramme des cas d'utilisation du simulateur AURA" width="90%">
</p>

```mermaid
flowchart TD
    User(["👤 Utilisateur\n(Gestionnaire)"]):::actorClass

    subgraph System[" Système AURA — Simulateur de Maison Intelligente "]
        UC1(["Visualiser le plan 2D\net l'état des pièces"])
        UC2(["Tester des scénarios d'incidents\n(Mode Manuel)"])
        UC3(["Rejouer les données réelles\n(Mode Historique)"])
        UC4(["Consulter la prédiction de risque\n(Intelligence Artificielle)"])
        UC5(["Consulter l'historique des alertes\net les emails reçus"])
        UC6(["Analyser les mesures et\névaluer le risque (Règles + IA)"])
        UC7(["Activer les équipements de secours,\nsauvegarder et alerter par email"])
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

Ce diagramme modélise l'architecture objet du système : la structure spatiale de la maison, les mesures capteurs, le système expert qui sollicite le modèle d'IA pour évaluer la situation, produire l'alerte, commander les équipements de secours et déclencher le service de messagerie.

<p align="center">
  <img src="diagrams/classe.png" alt="Diagramme de classes de l'application de simulation" width="90%">
</p>

```mermaid
classDiagram
    class Maison {
        +nom : String
        +etatGlobal : String
        +evaluerEtatGlobal() : String
    }

    class Piece {
        +nom : String
        +etatActuel : String
        +changerEtat(etat : String) : void
    }

    class MesureCapteur {
        +temperature : float
        +humidite : float
        +niveauGaz : float
        +niveauCO2 : float
        +presenceFumee : bool
    }

    class SystemeExpert {
        +seuilTemperature : float
        +seuilGaz : float
        +seuilIncendie : float
        +analyserSituation(m : MesureCapteur) : Alerte
    }

    class ModelePredictionIA {
        +nomAlgorithme : String
        +precision : float
        +calculerProbabiliteRisque(m : MesureCapteur) : float
    }

    class Alerte {
        +dateHeure : DateTime
        +typeDanger : String
        +scoreRisqueIA : float
        +actionDeclenchee : String
        +message : String
    }

    class EquipementSecours {
        +nom : String
        +type : String
        +estActive : bool
        +activer() : void
        +desactiver() : void
    }

    class ServiceEmail {
        +destinataire : String
        +envoyerEmailUrgence(a : Alerte) : void
    }

    Maison "1" *-- "1..*" Piece : contient
    Piece "1" o-- "0..*" MesureCapteur : enregistre
    Piece "1" -- "1..*" EquipementSecours : possède
    SystemeExpert ..> MesureCapteur : analyse
    SystemeExpert --> ModelePredictionIA : consulte
    SystemeExpert --> Alerte : génère
    SystemeExpert ..> ServiceEmail : déclenche
    Alerte --> EquipementSecours : commande
```

---

### 2.3.3 Diagrammes de Séquence

#### Scénario 1 : Simulation interactive en Mode Manuel (Fuite de Gaz)
Décrit l'enchaînement complet lors du déclenchement d'un incident manuel : transmission des grandeurs, vérification des règles, calcul du score IA, sauvegarde en base de données, expédition de l'email d'urgence, actionnement de la vanne et mise à jour de l'affichage 2D.

<p align="center">
  <img src="diagrams/sequence_1.png" alt="Diagramme de séquence : simulation manuelle avec DB et Email" width="90%">
</p>

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 Utilisateur
    participant UI as 🖥️ Plan 2D Maison<br/>(Interface)
    participant Expert as 🧠 Système Expert<br/>& IA (XGBoost)
    participant DB as 🗄️ Base de Données<br/>(Historique)
    participant Mail as ✉️ Messagerie<br/>(Email)

    User->>UI: 1 Déclenche un scénario (ex: Fuite de Gaz)
    activate UI
    UI->>Expert: 2 Envoie les valeurs des capteurs
    activate Expert
    Expert->>Expert: 3 Vérifie les règles + Calcule le risque IA (%)
    Expert-->>UI: 4 Décision : Danger Gaz + Score IA (98%)
    deactivate Expert
    UI->>DB: 5 Enregistre l'alerte dans l'historique
    UI->>Mail: 6 Envoie un email d'urgence au gestionnaire
    UI->>UI: 7 Ferme la vanne de gaz et active la ventilation
    UI-->>User: 8 Affiche l'alerte visuelle et sonore sur le plan 2D
    deactivate UI
```

#### Scénario 2 : Rejeu temporel CSV et saut direct vers un départ d'incendie
Illustre la téléportation temporelle vers la ligne critique 3170 du dataset et le traitement itératif continu par le lecteur de données et le système expert.

<p align="center">
  <img src="diagrams/sequence_2.png" alt="Diagramme de séquence : rejeu CSV et saut vers l'incendie" width="90%">
</p>

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 Utilisateur
    participant UI as 🖥️ Plan 2D Maison<br/>(Interface)
    participant CSV as ⏱️ Lecteur de Données<br/>(Fichier CSV)
    participant Expert as 🧠 Système Expert<br/>& IA (XGBoost)

    User->>UI: 1 Clique sur "Aller à l'événement Incendie"
    activate UI
    UI->>CSV: 2 Positionne la lecture sur la séquence critique
    activate CSV

    loop Lecture continue des relevés
        CSV->>CSV: 3 Lit les mesures (Température, Gaz, Fumée)
        CSV->>Expert: 4 Transmet les mesures pour analyse
        activate Expert
        Expert-->>CSV: 5 Retourne l'état d'alerte + Risque IA (%)
        deactivate Expert
        CSV-->>UI: 6 Met à jour l'état de la maison en direct
        UI->>UI: 7 Déclenche l'alarme, les flammes et évacue
        UI-->>User: 8 Affiche les courbes et l'alerte incendie
    end
    deactivate CSV
    deactivate UI
```

---

### 2.3.4 Diagrammes d'Activités

#### Activité 1 : Processus d'évaluation du Système Expert & IA
Détaille la logique décisionnelle : calcul du pourcentage de risque par XGBoost, embranchement conditionnel sur les règles de sûreté, sauvegarde conditionnelle en base de données et émission de l'email d'alerte.

<p align="center">
  <img src="diagrams/activites_1.png" alt="Diagramme d'activités : processus d'évaluation du Système Expert & IA" width="90%">
</p>

```mermaid
flowchart TD
    Start([● Début]) --> Ingest["Réception des mesures des capteurs"]
    Ingest --> CalcIA["Calcul du pourcentage de risque par l'IA (XGBoost)"]

    CalcIA --> CheckFire{"Fumée détectée\nOU Température > 50°C ?"}
    CheckFire -- Oui --> StFire["État = URGENCE INCENDIE"]
    StFire --> ActFire["Activer la sirène + Déverrouiller la porte de sortie"]

    CheckFire -- Non --> CheckGas{"Gaz TVOC > 300\nOU CO2 > 1000 ?"}
    CheckGas -- Oui --> StGas["État = FUITE DE GAZ"]
    StGas --> ActGas["Fermer l'arrivée de gaz + Activer l'extracteur d'air"]

    CheckGas -- Non --> CheckHeat{"Température > 28°C ?"}
    CheckHeat -- Oui --> StHeat["État = SURCHAUFFE"]
    StHeat --> ActHeat["Activer la climatisation automatiquement"]

    CheckHeat -- Non --> StNorm["État = SITUATION NORMALE"]
    StNorm --> ActNorm["Aucune action de secours requise"]

    ActFire --> CheckCrit{"État critique détecté ?"}
    ActGas --> CheckCrit
    ActHeat --> CheckCrit
    ActNorm --> CheckCrit

    CheckCrit -- Oui --> SaveDB["Sauvegarder l'alerte dans la base de données"]
    SaveDB --> SendMail["Envoyer un email d'alerte au gestionnaire"]
    SendMail --> RefreshUI["Actualiser le plan 2D de la maison et les graphiques"]

    CheckCrit -- Non --> RefreshUI
    RefreshUI --> EndSuccess([◎ Fin])
```

#### Activité 2 : Parcours opérationnel de supervision de l'Utilisateur
Explicite le cheminement de l'utilisateur : sélection du mode d'opération (Manuel ou Données Historiques), observation des réactions en temps réel et consultation du bilan des alertes sauvegardées et des emails d'alerte.

<p align="center">
  <img src="diagrams/activites_2.png" alt="Diagramme d'activités : parcours d'utilisation de l'opérateur" width="85%">
</p>

```mermaid
flowchart TD
    Start([● Début]) --> Open["Ouvrir l'application de supervision AURA"]
    Open --> ViewInitial["Visualiser l'état initial de la maison en 2D"]
    ViewInitial --> Choose{"Quel mode de simulation choisir ?"}

    %% Branche Mode Manuel
    Choose -- Mode Manuel --> Modify["Modifier les curseurs (Température, Gaz) ou lancer un incident"]
    Modify --> Observe["Observer la réaction automatique des équipements et le score IA"]
    Observe --> MoreManual{"Continuer les tests ?"}
    MoreManual -- Oui --> Modify
    MoreManual -- Non --> CheckSummary

    %% Branche Mode Données Historiques
    Choose -- Mode Données Historiques --> StartReplay["Démarrer la lecture automatique des relevés réels"]
    StartReplay --> Adjust["Ajuster la vitesse de lecture ou sauter vers un incident"]
    Adjust --> Track["Suivre l'évolution des courbes et des prédictions IA"]
    Track --> MoreReplay{"Continuer la lecture ?"}
    MoreReplay -- Oui --> Adjust
    MoreReplay -- Non --> CheckSummary

    %% Bilan des Alertes
    CheckSummary{"Consulter le bilan des alertes ?"}
    CheckSummary -- Oui --> VerifyAlerts["Vérifier l'historique sauvegardé et les emails d'alerte"]
    VerifyAlerts --> EndSuccess([◎ Fin])
    CheckSummary -- Non --> EndSuccess
```

---

## 2.4 Architecture de l'Application

### 2.4.1 Architecture Globale à 4 Couches

L'architecture logicielle du projet est structurée en **4 couches modulaires découplées** :

1. **Couche 1 : Sources de Données :** Le fichier de relevés réels (62 630 mesures) et le simulateur manuel (curseurs et scénarios).
2. **Couche 2 : Cœur Intelligent (Serveur) :** Le Système Expert (moteur de règles de sécurité) coopérant en continu avec le modèle d'Intelligence Artificielle (XGBoost).
3. **Couche 3 : Stockage & Alertes :** La base de données PostgreSQL (historique persistant) et le service de messagerie Mailpit (notifications d'urgence SMTP).
4. **Couche 4 : Interface Utilisateur :** Le plan interactif 2D de la maison avec actionneurs virtuels et le tableau de bord avec courbes télémétriques et score IA.

<p align="center">
  <img src="diagrams/Architecture.png" alt="Architecture Logicielle Globale AURA" width="95%">
</p>

```mermaid
graph TB
    subgraph Layer1["1. Sources de Données"]
        CSV["Fichier de Relevés Réels\n(62 630 mesures)"]
        Sandbox["Simulateur Manuel\n(Curseurs & Scénarios)"]
    end

    subgraph Layer2["2. Cœur Intelligent (Serveur)"]
        Expert["Système Expert\n(Règles de Sécurité)"]
        AI["Intelligence Artificielle\n(Prédiction XGBoost)"]
        Expert <-->|Évaluation du risque| AI
    end

    subgraph Layer3["3. Stockage & Alertes"]
        DB[("Base de Données\n(Historique Alertes)")]
        Mail["Service Messagerie\n(Emails d'Urgence)"]
    end

    subgraph Layer4["4. Interface Utilisateur"]
        Plan2D["Plan Interactif 2D\n(Maison & Actionneurs)"]
        Dashboard["Tableau de Bord\n(Courbes & Score IA)"]
    end

    CSV -->|Rejeu temporel| Expert
    Sandbox -->|Tests manuels| Expert

    Expert -->|Sauvegarde| DB
    Expert -.->|Notification email| Mail
    Expert -->|Mise à jour en direct| Plan2D
    Expert -->|Affichage temps réel| Dashboard
```

---

### 2.4.2 Pipeline de Télémétrie, Inférence IA et Notification

Le pipeline de traitement garantit une réactivité complète en 6 étapes :

$$\text{Source Capteur} \xrightarrow{\text{JSON}} \text{FastAPI} \xrightarrow{\text{XGBoost}} \text{Score IA \%} \xrightarrow{\text{Règles}} \text{PostgreSQL / Mailpit} \xrightarrow{\text{WebSocket < 50ms}} \text{Maquette 2D}$$

1. **Ingestion :** Réception de la mesure sous le modèle typé `SensorTelemetry`.
2. **Évaluation IA (XGBoost) :** Le modèle calcule immédiatement la probabilité d'incident (`ai_risk_score`).
3. **Inférence des Règles Métier :** Le système expert détermine l'état général (`NORMAL`, `OVERHEAT`, `GAS_LEAK`, `FIRE_EMERGENCY`) et l'action corrective.
4. **Diffusion WebSocket Temps Réel :** Le payload unifié (données capteurs + décision + score IA) est diffusé aux clients connectés.
5. **Persistance & Notification (Asynchrone) :** Si l'état est critique, l'alerte est inscrite dans PostgreSQL et un email d'alerte est expédié vers Mailpit en tâche de fond non-bloquante.
6. **Mise à Jour de l'IHM :** La maquette 2D réagit instantanément (activation de la climatisation, fermeture de vanne, déclenchement de sirène, nuage de gaz ou flammes animées).
