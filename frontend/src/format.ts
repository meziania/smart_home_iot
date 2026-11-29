import type { Equipement, Mesures, Occupant, Plan } from "./types";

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

export function presentCertain(occupant: Occupant) {
  return occupant.present && (occupant.probabilite || 0) >= 0.45 && Boolean(occupant.zone_id);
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
  };
  return noms[genre] ?? genre;
}

export function resume(texte: string) {
  const phrase = texte.split(/(?<=\.)\s/)[0] ?? texte;
  return phrase.length > 220 ? `${phrase.slice(0, 217)}…` : phrase;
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
  if ("brightness" in e) return `Luminosité ${Math.round(e.brightness)} %`;
  return "État non renseigné";
}

export function roleEquipement(equipement: Equipement) {
  if (equipement.essential) return "Essentiel";
  if (equipement.deferrable) return "Reportable";
  return "Ordinaire";
}

export function pourcentage(valeur: number) {
  return `${Math.round(valeur * 100)} %`;
}

export const SUGGESTIONS = [
  { genre: "intention", texte: "Je rentre à 18 h" },
  { genre: "intention", texte: "Je pars trois heures" },
  { genre: "intention", texte: "Sommeil" },
  { genre: "intention", texte: "Soirée" },
  { genre: "intention", texte: "Économiser jusqu'à 19 h" },
  { genre: "intention", texte: "Confort" },
  { genre: "explication", texte: "Pourquoi la climatisation fonctionne ?" },
  { genre: "prevision", texte: "Combien vais-je consommer aujourd'hui ?" },
  { genre: "simulation", texte: "Et si je baisse le salon ?" },
  { genre: "priorite", texte: "Je préfère économiser" },
];
