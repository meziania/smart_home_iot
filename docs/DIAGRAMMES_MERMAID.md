# 📊 Diagrammes UML & Architecture (Version Simplifiée & Accessible)
> **Projet :** Simulateur de Maison Intelligente (AURA)  
> **Auteurs :** Elyasse EL HATTAB ELIBRAHIMI & Abderrahmane MEZIANI  
> **Note :** Cette version utilise des termes clairs, sans jargon informatique complexe, idéale pour la présentation devant le jury.  
> **Pour visualiser et exporter en image :** Copiez le code dans [https://mermaid.live](https://mermaid.live)

---

## 1. Diagramme des Cas d'Utilisation (Ce que fait le système)

Ce diagramme montre simplement qui utilise le système (l'utilisateur et les capteurs) et les actions possibles.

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

## 2. Diagramme de Classes (Les éléments du système)

Modélisation claire des concepts métier (la maison, les pièces, les mesures, les alertes et les équipements de secours).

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

## 3. Diagramme de Séquence 1 : Détection d'un Danger et Réaction Automatique

Montre comment le système réagit en quelques millisecondes quand un capteur détecte une anomalie (ex: départ de feu ou fumée).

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

## 4. Diagramme de Séquence 2 : Test d'un Scénario par l'Utilisateur (Simulation)

Montre comment l'utilisateur teste le système en simulant manuellement une situation d'urgence.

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

## 5. Diagramme d'Architecture Simplifiée (3 Niveaux Clairs)

Une architecture visuelle facile à expliquer à l'oral en 30 secondes.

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
