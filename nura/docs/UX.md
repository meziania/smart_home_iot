# Parcours et contrats de l'interface NURA

Deux espaces partagent les mêmes données. L'espace résident montre la maison, l'assistant, les futurs, la mémoire et les réglages. L'espace ingénieur montre la supervision, les décisions détaillées et le jumeau. Le banc de test n'apparaît que dans la supervision.

## Ce que chaque geste fait

- Une intention (« je rentre à 18 h ») passe par l'assistant, puis par le planificateur. Le niveau d'autonomie décide si des commandes MQTT partent.
- « Pourquoi » relit la dernière trace calculée. « Combien » relit la prévision. « Et si » crée un plan de source `simulation`, jamais envoyé.
- Futurs appelle `POST /api/futurs`. Le simulateur copie l'état et ne publie rien.
- Accepter un plan proposé appelle `POST /api/plans/{id}/appliquer`. Refuser appelle l'annulation. Un conflit entre occupants passe par l'arbitrage.
- La garde (fuite, fumée) envoie toujours, quel que soit le mode.

## Niveaux

`manuel` et `conseiller` enregistrent le plan sans l'envoyer. `copilote` envoie seulement un plan `en_cours` dont le risque budgétaire est sous 0,5 et qui n'est pas marqué irréalisable. `autonome` peut exécuter un plan seulement proposé pour manque de confiance, avec les mêmes blocages. Le défaut est `copilote`.

## Contrats ajoutés

- `POST /api/autonomie` `{ "niveau": "manuel|conseiller|copilote|autonome" }`
- `POST /api/assistant` `{ "texte" }` renvoie `{ "genre", "texte", "plan?" }`
- `POST /api/futurs` `{ "zone_id", "consigne", "lave", "delta_exterieur" }` renvoie une estimation, `mqtt: false`
- `PUT /api/occupants/{id}/preference` `{ "temperature" }`
- `POST /api/apprentissage` `{ "actif": true|false }`
- `GET /api/etat` et le WebSocket `/ws` ajoutent `autonomie` et `apprentissage`

Les courbes, intervalles et compromis affichés sont ceux du champ `mesures` du plan ou de la prévision. Si la source du modèle thermique indique un jeu simulé, l'interface le dit. La latence MQTT n'est pas affichée comme un chiffre : elle n'est pas mesurée.

## Protocole d'évaluation, sans résultat

Pour chaque tâche (formuler une intention, lire une prévision, comparer deux consignes, accepter, refuser, simuler sans exécution, arbitrer un conflit, annoncer un équipement, déclencher une fuite), noter si la tâche aboutit, le temps, le nombre d'actions, si la personne peut redire la raison du plan, et si elle accepte une automatisation seulement lorsque le risque affiché est faible. Ne pas remplir ces cases avec des valeurs inventées.
