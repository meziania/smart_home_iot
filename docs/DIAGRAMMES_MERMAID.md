# 📊 Codes Source des Diagrammes UML, Activités & Architecture (Mermaid)
> **Projet :** Conception et Réalisation d'un Simulateur IoT Interactif pour Maison Intelligente (AURA)  
> **Auteurs :** Elyasse EL HATTAB ELIBRAHIMI & Abderrahmane MEZIANI  
> **Établissement :** EMSI — 5DSI (2026–2027)  
> **Plateforme recommandée pour tester / exporter en PNG/SVG :** [https://mermaid.live](https://mermaid.live)

---

## 1. Diagramme des Cas d'Utilisation (Use Case)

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

## 2. Diagramme de Classes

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

## 3. Diagramme de Séquence 1 : Simulation en Mode Manuel (Fuite de Gaz)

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

---

## 4. Diagramme de Séquence 2 : Rejeu Historique CSV & Saut vers l'Incendie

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

## 5. Diagramme d'Activités 1 : Processus du Système Expert & IA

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

---

## 6. Diagramme d'Activités 2 : Parcours Opérationnel de l'Utilisateur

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

## 7. Diagramme d'Architecture Logicielle (4 Couches / Composants)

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
