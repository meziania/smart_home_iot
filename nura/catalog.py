"""Catalogue déclaré de la maison de démonstration.

Le planificateur ne cite aucun de ces identifiants : il choisit les
équipements par capacité, zone, et attributs essential / deferrable.
"""

TOPIC_ROOT = "nura/v1/demo"

CAPACITES = {
    "power": {"unite": "", "min": 0, "max": 1, "commandable": True},
    "brightness": {"unite": "%", "min": 0, "max": 100, "commandable": True},
    "setpoint": {"unite": "°C", "min": 16, "max": 28, "commandable": True},
    "lock": {"unite": "", "min": 0, "max": 1, "commandable": True},
    "water_valve": {"unite": "", "min": 0, "max": 1, "commandable": True},
    "alert": {"unite": "", "min": 0, "max": 1, "commandable": True},
    "leak": {"unite": "", "min": 0, "max": 1, "commandable": False},
    "smoke": {"unite": "", "min": 0, "max": 1, "commandable": False},
    "presence": {"unite": "", "min": 0, "max": 1, "commandable": False},
}

ZONES = [
    {"id": "entree", "nom": "Entrée", "etage": "RDC"},
    {"id": "salon", "nom": "Salon", "etage": "RDC"},
    {"id": "cuisine", "nom": "Cuisine", "etage": "RDC"},
    {"id": "chambre", "nom": "Chambre", "etage": "RDC"},
]

OCCUPANTS = [
    {"id": "aya", "nom": "Aya", "temperature_preferee": 22.0, "zone_id": "salon", "probabilite": 0.9},
    {"id": "yanis", "nom": "Yanis", "temperature_preferee": 19.0, "zone_id": None, "probabilite": 0.08},
]

MAISON = {
    "nom": "NURA",
    "budget_kwh": 8.0,
    "deja_kwh": 6.4,
    "regle_arbitrage": "demander",
    "heures_calmes": "22:00-07:00",
    "poids_confort": 0.45,
    "poids_energie": 0.35,
    "poids_calme": 0.2,
    "seuil_confiance": 0.52,
}


def caps(*noms: str) -> list[dict]:
    return [{"nom": nom, **CAPACITES[nom]} for nom in noms]


DEVICES = [
    {
        "id": "entree-serrure",
        "nom": "Serrure",
        "zone_id": "entree",
        "essential": True,
        "deferrable": False,
        "nominal_w": 2,
        "capacites": caps("lock"),
        "etat": {"lock": 0, "power_w": 0},
    },
    {
        "id": "entree-fumee",
        "nom": "Capteur de fumée",
        "zone_id": "entree",
        "essential": True,
        "deferrable": False,
        "nominal_w": 0,
        "capacites": caps("smoke"),
        "etat": {"smoke": 0},
    },
    {
        "id": "entree-alerte",
        "nom": "Alerte",
        "zone_id": "entree",
        "essential": True,
        "deferrable": False,
        "nominal_w": 3,
        "capacites": caps("alert"),
        "etat": {"alert": 0, "power_w": 0},
    },
    {
        "id": "entree-presence",
        "nom": "Présence entrée",
        "zone_id": "entree",
        "essential": True,
        "deferrable": False,
        "nominal_w": 0,
        "capacites": caps("presence"),
        "etat": {"presence": 0},
        "miroir_presence": True,
    },
    {
        "id": "salon-lumiere",
        "nom": "Lumière salon",
        "zone_id": "salon",
        "essential": False,
        "deferrable": False,
        "nominal_w": 9,
        "capacites": caps("power", "brightness"),
        "etat": {"power": 1, "brightness": 55, "power_w": 9},
    },
    {
        "id": "salon-climatisation",
        "nom": "Climatisation salon",
        "zone_id": "salon",
        "essential": False,
        "deferrable": False,
        "nominal_w": 80,
        "capacites": caps("setpoint"),
        "etat": {"setpoint": 21, "temperature": 21.5, "power_w": 80},
    },
    {
        "id": "salon-presence",
        "nom": "Présence salon",
        "zone_id": "salon",
        "essential": True,
        "deferrable": False,
        "nominal_w": 0,
        "capacites": caps("presence"),
        "etat": {"presence": 1},
        "miroir_presence": True,
    },
    {
        "id": "cuisine-lumiere",
        "nom": "Lumière cuisine",
        "zone_id": "cuisine",
        "essential": False,
        "deferrable": False,
        "nominal_w": 11,
        "capacites": caps("power", "brightness"),
        "etat": {"power": 0, "brightness": 0, "power_w": 0},
    },
    {
        "id": "cuisine-lave-vaisselle",
        "nom": "Lave-vaisselle",
        "zone_id": "cuisine",
        "essential": False,
        "deferrable": True,
        "nominal_w": 1200,
        "fin_avant_heure": 19,
        "duree_cycle_min": 90,
        "capacites": caps("power"),
        "etat": {"power": 1, "power_w": 1200},
    },
    {
        "id": "cuisine-frigo",
        "nom": "Réfrigérateur",
        "zone_id": "cuisine",
        "essential": True,
        "deferrable": False,
        "nominal_w": 90,
        "capacites": caps("power"),
        "etat": {"power": 1, "power_w": 90},
    },
    {
        "id": "cuisine-vanne",
        "nom": "Vanne d'eau",
        "zone_id": "cuisine",
        "essential": True,
        "deferrable": False,
        "nominal_w": 0,
        "capacites": caps("water_valve"),
        "etat": {"water_valve": 1},
    },
    {
        "id": "cuisine-fuite",
        "nom": "Capteur de fuite",
        "zone_id": "cuisine",
        "essential": True,
        "deferrable": False,
        "nominal_w": 0,
        "capacites": caps("leak"),
        "etat": {"leak": 0},
    },
    {
        "id": "cuisine-presence",
        "nom": "Présence cuisine",
        "zone_id": "cuisine",
        "essential": True,
        "deferrable": False,
        "nominal_w": 0,
        "capacites": caps("presence"),
        "etat": {"presence": 0},
        "miroir_presence": True,
    },
    {
        "id": "chambre-lumiere",
        "nom": "Lumière chambre",
        "zone_id": "chambre",
        "essential": False,
        "deferrable": False,
        "nominal_w": 8,
        "capacites": caps("power", "brightness"),
        "etat": {"power": 0, "brightness": 0, "power_w": 0},
    },
    {
        "id": "chambre-climatisation",
        "nom": "Climatisation chambre",
        "zone_id": "chambre",
        "essential": False,
        "deferrable": False,
        "nominal_w": 70,
        "capacites": caps("setpoint"),
        "etat": {"setpoint": 20, "temperature": 20.2, "power_w": 70},
    },
    {
        "id": "chambre-presence",
        "nom": "Présence chambre",
        "zone_id": "chambre",
        "essential": True,
        "deferrable": False,
        "nominal_w": 0,
        "capacites": caps("presence"),
        "etat": {"presence": 0},
        "miroir_presence": True,
    },
]

# Quatre matins de semaine observés avant la démo (23-26 novembre 2026).
OBSERVATION_JOURS = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26"]

OBSERVATION_ACTIONS = {
    (7, 40): [
        ("cuisine-lumiere", "power", 1),
        ("cuisine-lumiere", "brightness", 70),
    ],
    (8, 15): [
        ("cuisine-lumiere", "power", 0),
        ("salon-lumiere", "power", 0),
        ("cuisine-lave-vaisselle", "power", 0),
        ("salon-climatisation", "setpoint", 17),
        ("chambre-climatisation", "setpoint", 17),
        ("entree-serrure", "lock", 1),
    ],
}
