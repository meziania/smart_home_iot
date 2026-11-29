import type { Etat } from "../types";
import { DecisionCard } from "../components/DecisionCard";

export function Decisions({ etat, occupe, onAgir }: { etat: Etat; occupe: boolean; onAgir: (chemin: string, methode: string, corps?: unknown) => void }) {
  const humains = etat.plans.filter((plan) => plan.statut === "propose" || plan.statut === "arbitrage");
  const cours = etat.plans.filter((plan) => plan.statut === "en_cours");
  const historique = etat.plans.filter((plan) => plan.statut !== "propose" && plan.statut !== "arbitrage" && plan.statut !== "en_cours");
  const carte = (plan: Etat["plans"][number]) => (
    <DecisionCard
      key={plan.id}
      plan={plan}
      occupants={etat.occupants}
      occupe={occupe}
      onAccepter={() => onAgir(`/api/plans/${plan.id}/appliquer`, "POST")}
      onRefuser={() => onAgir(`/api/plans/${plan.id}/annuler`, "POST")}
      onAnnuler={() => onAgir(`/api/plans/${plan.id}/annuler`, "POST")}
      onArbitrage={(choix) => onAgir(`/api/plans/${plan.id}/arbitrage`, "POST", { choix })}
    />
  );
  return (
    <section className="page">
      <h1>Décisions</h1>
      <p className="muted">Les raisons, intervalles et compromis viennent du moteur. Un plan irréalisable ne propose pas d'exécution.</p>
      <h2>À traiter</h2>
      {humains.length ? humains.map(carte) : <p className="muted">Aucune décision ne demande une action.</p>}
      <h2>En cours</h2>
      {cours.length ? cours.map(carte) : <p className="muted">Aucun plan n'est en cours d'exécution.</p>}
      <h2>Historique</h2>
      {historique.length ? historique.slice(0, 8).map(carte) : <p className="muted">L'historique est vide.</p>}
    </section>
  );
}
