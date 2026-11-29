import type { Etat } from "../types";
import { pourcentage } from "../format";

const NIVEAUX = [
  ["manuel", "Manuel", "Vous commandez les équipements. NURA n'envoie aucun plan de confort. La garde peut encore couper l'eau ou signaler une fumée."],
  ["conseiller", "Conseiller", "NURA compare et recommande. Elle n'exécute pas les plans de confort ni d'énergie."],
  ["copilote", "Copilote", "NURA exécute les plans à faible risque. Elle demande confirmation pour un risque de budget ou un conflit. C'est le mode recommandé."],
  ["autonome", "Autonomie avancée", "NURA peut exécuter un plan seulement proposé pour manque de confiance, tant qu'il reste réalisable et sous le seuil de risque."],
] as const;

export function Settings({ etat, occupe, theme, onTheme, onAgir }: {
  etat: Etat;
  occupe: boolean;
  theme: string;
  onTheme: () => void;
  onAgir: (chemin: string, methode: string, corps?: unknown) => void;
}) {
  const actuel = etat.autonomie || "copilote";
  return (
    <section className="page">
      <h1>Réglages</h1>
      <h2>Autonomie</h2>
      <div className="comparer">
        {NIVEAUX.map(([id, nom, texte]) => (
          <button key={id} type="button" className={`carte choix ${actuel === id ? "actif" : ""}`} disabled={occupe} onClick={() => onAgir("/api/autonomie", "POST", { niveau: id })}>
            <strong>{nom}</strong>
            <span>{texte}</span>
          </button>
        ))}
      </div>
      <p className="muted">La garde reste active dans tous les modes. Heures calmes {etat.maison.heures_calmes}.</p>
      <article className="carte">
        <h2>Priorités du foyer</h2>
        {(["poids_confort", "poids_energie", "poids_calme"] as const).map((cle) => (
          <label key={cle}>{cle === "poids_confort" ? "Confort" : cle === "poids_energie" ? "Énergie" : "Calme"} {pourcentage(Number(etat.maison[cle] ?? 0))}
            <input type="range" min={0.12} max={0.7} step={0.01} value={etat.maison[cle] ?? 0} aria-label={cle} disabled={occupe}
              onChange={(event) => onAgir("/api/contraintes", "PUT", { [cle]: Number(event.target.value) })} />
          </label>
        ))}
      </article>
      <article className="carte">
        <h2>Apparence</h2>
        <button type="button" className="second" onClick={onTheme}>{theme === "clair" ? "Passer au thème sombre" : "Passer au thème clair"}</button>
      </article>
    </section>
  );
}
