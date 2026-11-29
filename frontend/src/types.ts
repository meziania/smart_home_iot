export type Equipement = {
  id: string;
  nom: string;
  zone_id: string;
  essential: boolean;
  deferrable: boolean;
  joignable: boolean;
  origine?: string;
  capacites: { nom: string; commandable: boolean }[];
  etat: Record<string, number>;
};

export type Occupant = {
  id: string;
  nom: string;
  temperature_preferee: number;
  zone_id: string | null;
  present: boolean;
  probabilite: number;
};

export type ActionPlan = {
  equipement_id: string;
  equipement_nom?: string;
  capacite: string;
  valeur: number;
};

export type Plan = {
  id: string;
  cree_le: string;
  statut: string;
  source: string;
  intention: { type: string; texte_source: string } | null;
  actions: ActionPlan[];
  trace: { raison: string; mesures: string } | null;
};

export type Routine = {
  id: string;
  libelle: string;
  recurrence: string;
  confiance: number;
  statut: string;
  heure: number;
  minute: number;
};

export type Point = { minute: number; temperature: number; kwh: number };

export type Mesures = {
  courbe?: Point[];
  contrefactuel?: string;
  pareto?: { kwh: number; ecart: number; nom: string }[];
  incertitude_kwh?: number[];
  incertitude?: { probabilite_budget?: number };
  incompatible?: boolean;
  sequence?: { heure: number; consignes: Record<string, number> }[];
  temps_ms?: number;
  methode?: string;
  violation_budget_kwh?: number;
  kwh_24h?: number;
  ecart_c?: number;
  reports?: { equipement_id: string; capacite: string; valeur: number; quand: string }[];
};

export type Prevision = {
  horizon_minutes?: number;
  temperature_actuelle: number | null;
  temperature_estimee: number | null;
  energie_jour_kwh: number;
  budget_kwh: number;
  energie_kwh_2h: number;
  puissance_w: number;
  depasse: boolean;
  deja_kwh?: number;
  meteo: { exterieur_c: number; source: string };
  courbe: Point[];
  appareils: { nom: string; watts: number; kwh_2h: number; reportable: boolean }[];
  presents: string[];
  modele?: { source: string; rmse: number | null; points: number; a?: number; b?: number };
};

export type Etat = {
  clock: { iso: string; mode: string };
  maison: {
    budget_kwh: number;
    deja_kwh?: number;
    regle_arbitrage: string;
    heures_calmes: string;
    poids_confort: number;
    poids_energie: number;
    poids_calme: number;
  };
  zones: { id: string; nom: string }[];
  occupants: Occupant[];
  equipements: Equipement[];
  plans: Plan[];
  routines: Routine[];
  prevision: Prevision;
  habitudes: { semaine: { confiance: number; message: string }; weekend: { confiance: number; message: string } };
  contraintes: { type: string }[];
  autonomie?: string;
  apprentissage?: boolean;
  diagnostic?: { equipement_id?: string; type?: string; message: string }[];
  preferences?: { occupant_id: string; poids: { confort: number; energie: number }; comparaisons: number }[];
  identification?: Record<string, { a?: number; b?: number; source?: string }>;
};

export type Vue = "accueil" | "assistant" | "jumeau" | "futurs" | "decisions" | "memoire" | "reglages" | "sante";
export type Espace = "resident" | "ingenieur";
export type Humeur = "calme" | "attente" | "arbitrage" | "alerte";
export type Lien = "connexion" | "connecte" | "hors_ligne";
export type Agir = (chemin: string, methode: string, corps?: unknown, succes?: string) => Promise<unknown>;

export type ReponseAssistant = {
  genre: string;
  texte: string;
  plan?: Plan;
  prevision?: Prevision;
};

export type Bulle = {
  role: "moi" | "nura";
  texte: string;
  genre?: string;
  plan?: Plan;
  prevision?: Prevision;
};

export type Futur = {
  kwh: number;
  marge_kwh: number;
  respecte_budget: boolean;
  inconfort_ch: number | null;
  exterieur_c: number;
  mqtt: boolean;
  simulation?: boolean;
  par_appareil?: Record<string, number>;
  courbe?: Point[];
  portee?: string;
  depart?: Depart;
};

export type Depart = {
  horloge: string;
  zone_id: string;
  budget_kwh: number;
  deja_kwh: number;
  reste_kwh: number;
  exterieur_base_c: number;
  meteo_source: string;
  delta_exterieur: number;
  exterieur_c: number;
  cible_c: number;
  temperatures_zone: Record<string, number>;
  temperature_courbe_c: number | null;
  reportables_allumes: string[];
  actions_simulees: { equipement_id: string; capacite: string; valeur: number }[];
  pas: number;
  pas_minutes: number;
};

export type Scenario = {
  id: string;
  zone: string;
  consigne: number | null;
  delta: number;
  lave: boolean;
  resultat: Futur;
  calcule_le: string;
};
