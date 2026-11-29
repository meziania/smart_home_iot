import type { ActionPlan, Equipement, Mesures, Occupant, Plan } from "./types";

export function heure(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso.slice(11, 16) : date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export function lireMesures(plan: Plan | undefined): Mesures | null {
  if (!plan?.trace?.mesures?.startsWith("{")) return null;
  try { return JSON.parse(plan.trace.mesures) as Mesures; }
  catch { return null; }
}

export function temperatureZone(equipements: Equipement[], zone: string) {
  const clim = equipements.find((e) => e.zone_id === zone && e.etat.temperature != null);
  return clim ? Number(clim.etat.temperature) : null;
}

export function wattsZone(equipements: Equipement[], zone: string) {
  return equipements.filter((e) => e.zone_id === zone).reduce((somme, e) => somme + Number(e.etat.power_w || 0), 0);
}

export function consigneReglable(equipements: Equipement[], zone: string) {
  return equipements.some((e) => e.zone_id === zone && e.capacites.some((c) => c.nom === "setpoint" && c.commandable));
}

export function presenceProbable(occupant: Occupant) {
  return occupant.present && (occupant.probabilite || 0) >= 0.45 && Boolean(occupant.zone_id);
}

export function presenceIncertaine(occupant: Occupant) {
  return !presenceProbable(occupant) && Boolean(occupant.zone_id) && (occupant.probabilite || 0) > 0.2;
}

export function libellePresence(occupant: Occupant, zones: { id: string; nom: string }[]) {
  const piece = zones.find((zone) => zone.id === occupant.zone_id)?.nom ?? occupant.zone_id;
  const p = pourcentage(occupant.probabilite || 0);
  if (presenceProbable(occupant)) return `Présence probable · ${piece} · ${p} estimé`;
  if (presenceIncertaine(occupant)) return `Présence incertaine · ${piece} · ${p} estimé`;
  return `Absence probable · ${p} estimé`;
}

export function estSimulation(plan: Plan) {
  return plan.source === "simulation";
}

export function demandeHumaine(plan: Plan) {
  return !estSimulation(plan) && (plan.statut === "propose" || plan.statut === "arbitrage");
}

export function libelleStatut(statut: string) {
  const noms: Record<string, string> = {
    propose: "À valider",
    en_cours: "En cours",
    arbitrage: "Arbitrage",
    annule: "Annulé",
    termine: "Terminé",
    bloque: "Bloqué",
  };
  return noms[statut] ?? statut;
}

export function libelleSource(source: string) {
  const noms: Record<string, string> = {
    intention: "Intention",
    simulation: "Simulation",
    prevision: "Prévision",
    contrainte: "Garde",
    routine: "Habitude",
  };
  return noms[source] ?? source;
}

export function libelleGenre(genre: string) {
  const noms: Record<string, string> = {
    explication: "Explication",
    prevision: "Prévision",
    simulation: "Simulation",
    priorite: "Priorité",
    intention: "Intention",
    erreur: "Échec",
  };
  return noms[genre] ?? genre;
}

export function libelleCouche(couche: string) {
  const noms: Record<string, string> = {
    thermique: "Thermique",
    energie: "Énergie",
    occupation: "Occupation",
    securite: "Sécurité",
    iot: "Connectivité",
  };
  return noms[couche] ?? couche;
}

export function titrePlan(plan: Plan) {
  const texte = plan.intention?.texte_source?.trim();
  if (texte) return `« ${texte.charAt(0).toUpperCase()}${texte.slice(1)} »`;
  if (plan.source === "prevision") return "Report d'un appareil pour tenir le budget";
  if (plan.source === "contrainte") return "Protection fuite ou fumée";
  if (plan.source === "routine") return "Habitude confirmée";
  return resume(plan.trace?.raison || "Décision sans objectif textuel");
}

export function raisonPlan(plan: Plan) {
  const brute = plan.trace?.raison || "Aucune raison calculée.";
  const reste = brute.replace(/^(Objectif|Intention) « [^»]*» ?[:.]? ?/, "").trim();
  return reste ? reste.charAt(0).toUpperCase() + reste.slice(1) : brute;
}

export function lireRoutine(libelle: string, recurrence: string, heureH: number, minute: number) {
  const [entete, detail = libelle] = libelle.split(" — ");
  const marge = entete.match(/± (\d+) min/)?.[1];
  const action = detail.charAt(0).toUpperCase() + detail.slice(1);
  const quand = recurrence === "weekend" ? "Le week-end" : "En semaine";
  const horaire = `${String(heureH).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return { titre: action, horaire, quand, marge: marge == null ? null : Number(marge) };
}

export function resume(texte: string) {
  const phrase = texte.split(/(?<=\.)\s/)[0] ?? texte;
  return phrase.length > 220 ? `${phrase.slice(0, 217)}…` : phrase;
}

export function decrireAction(action: Pick<ActionPlan, "capacite" | "valeur" | "equipement_nom" | "equipement_id">) {
  const nom = action.equipement_nom || action.equipement_id;
  const v = Number(action.valeur);
  switch (action.capacite) {
    case "power": return v >= 1 ? `Allumer ${nom}` : `Éteindre ${nom}`;
    case "setpoint": return `${nom} : consigne ${Number.isInteger(v) ? v : v.toFixed(1)} °C`;
    case "lock": return v >= 1 ? `Verrouiller ${nom}` : `Déverrouiller ${nom}`;
    case "water_valve": return v >= 1 ? `Ouvrir ${nom}` : `Fermer ${nom}`;
    case "brightness": return `${nom} : luminosité ${Math.round(v)} %`;
    case "alert": return v >= 1 ? `Déclencher ${nom}` : `Arrêter ${nom}`;
    default: return `${nom} · ${action.capacite} → ${action.valeur}`;
  }
}

export function lecture(equipement: Equipement) {
  const e = equipement.etat;
  if ("leak" in e) return e.leak >= 1 ? "Fuite détectée" : "Sec";
  if ("smoke" in e) return e.smoke >= 1 ? "Fumée détectée" : "Air clair";
  if ("presence" in e) return e.presence >= 1 ? "Présence mesurée" : "Pas de présence mesurée";
  if ("lock" in e) return e.lock >= 1 ? "Verrouillée" : "Ouverte";
  if ("water_valve" in e) return e.water_valve >= 1 ? "Vanne ouverte" : "Vanne fermée";
  if ("setpoint" in e) {
    const air = e.temperature == null ? "" : ` · air ${Number(e.temperature).toFixed(1)} °C`;
    return `Consigne ${e.setpoint} °C${air}`;
  }
  if ("power" in e) {
    if (e.power < 1) return "Éteint";
    const puissance = e.power_w ? ` · ${Math.round(e.power_w)} W` : "";
    return `Allumé${puissance}`;
  }
  if ("alert" in e) return e.alert >= 1 ? "Alerte active" : "Silencieuse";
  if ("brightness" in e) return `Luminosité ${Math.round(e.brightness)} %`;
  return "État non renseigné";
}

export function actif(equipement: Equipement) {
  const e = equipement.etat;
  if ("leak" in e) return e.leak >= 1;
  if ("smoke" in e) return e.smoke >= 1;
  if ("presence" in e) return e.presence >= 1;
  if ("lock" in e) return e.lock >= 1;
  if ("water_valve" in e) return e.water_valve >= 1;
  if ("alert" in e) return e.alert >= 1;
  if ("power" in e) return e.power >= 1;
  if ("setpoint" in e) return Number(e.power_w || 0) > 0;
  return false;
}

export function alarme(equipement: Equipement) {
  return (equipement.etat.leak || 0) >= 1 || (equipement.etat.smoke || 0) >= 1;
}

export function roleEquipement(equipement: Equipement) {
  if (equipement.essential) return "Essentiel";
  if (equipement.deferrable) return "Reportable";
  return "Ordinaire";
}

export function pourcentage(valeur: number) {
  return `${Math.round(valeur * 100)} %`;
}

export const GROUPES_SUGGESTIONS = [
  {
    titre: "Confort",
    texte: "Préparer une pièce pour quelqu'un.",
    phrases: [
      { genre: "intention", texte: "Je rentre à 18 h" },
      { genre: "intention", texte: "Confort" },
      { genre: "intention", texte: "Soirée" },
      { genre: "intention", texte: "Sommeil" },
    ],
  },
  {
    titre: "Énergie",
    texte: "Rester dans le budget du jour.",
    phrases: [
      { genre: "intention", texte: "Économiser jusqu'à 19 h" },
      { genre: "priorite", texte: "Je préfère économiser" },
    ],
  },
  {
    titre: "Anticipation",
    texte: "Prévoir ou essayer sans rien commander.",
    phrases: [
      { genre: "prevision", texte: "Combien vais-je consommer aujourd'hui ?" },
      { genre: "simulation", texte: "Et si je pars trois heures ?" },
      { genre: "intention", texte: "Je pars trois heures" },
    ],
  },
  {
    titre: "Compréhension",
    texte: "Relire la dernière raison calculée.",
    phrases: [
      { genre: "explication", texte: "Pourquoi la climatisation fonctionne ?" },
    ],
  },
];
