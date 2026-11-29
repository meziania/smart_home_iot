# Modèle de décision NURA

Le planteur physique utilisé pour comparer les contrôleurs est celui du banc, pas celui du solveur.

Un pas de 15 minutes suit

    T' = T + a (u - T) + b (Text - T)

avec a = 0.28 et b = 0.06 dans l'évaluation commune. La puissance d'une climatisation vaut min(900, 35 + 70 |u - T|) watts. Ces deux formules sont le modèle de référence des trois approches.

Le solveur travaille à l'heure. Quatre pas de 15 minutes à consigne et météo constantes se composent en

    T_h = alpha T + beta u + gamma Text
    alpha = (1 - a - b)^4
    beta = a (1 - alpha_pas) / (a + b)
    gamma = b (1 - alpha_pas) / (a + b)

HiGHS résout le programme mixte : consignes continues par pièce et par heure, démarrage binaire de chaque charge reportable, écarts thermiques et effort de climatisation par variables d'écart, dépassement de budget autorisé seulement par une variable d'écart fortement pénalisée. Si cette variable est positive, ou si l'échéance ne laisse aucune heure de départ, le plan est incompatible et n'est pas envoyé sans accord.

La première heure seule est commandée. Les heures suivantes sont une prévision, recalculée au prochain passage.

Les coefficients par pièce sont d'abord identifiés sur un jeu simulé, puis mis à jour en ligne par moindres carrés récursifs à oubli 0,98 dès qu'une température, une consigne et l'extérieur sont observés ensemble.

L'incertitude vient de 24 tirages Monte-Carlo : météo gaussienne, coefficients multipliés par un facteur entre 0,85 et 1,15, cible décalée d'un degré avec probabilité 0,25. Le plan est suspendu si la probabilité de dépasser le budget restant atteint 0,5.

Une confirmation ou un refus enregistre une comparaison entre le plan et l'inaction. Les poids de confort et d'énergie de l'occupant bougent. Sa température préférée ne bouge pas.

La lecture « 34 kWh contre 7 kWh » n'est pas une preuve que le solveur économise 27 kWh de chauffage. Sur les commandes brutes, les recettes de confort laissent le lave-vaisselle à 1200 W pendant les 24 heures, alors que le prédictif le limite à son cycle. La seconde lecture arrête ce cycle au bout de 90 minutes pour les trois contrôleurs. Seul l'écart qui reste est attribuable aux consignes.
