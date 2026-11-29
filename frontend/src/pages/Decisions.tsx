import type { Agir, Etat, Plan } from "../types";
import { DecisionCard } from "../components/DecisionCard";
import { demandeHumaine, estSimulation } from "../format";

export function Decisions({ etat, occupe, onAgir, onReglages }: { etat: Etat; occupe: boolean; onAgir: Agir; onReglages: () => void }) {
  const humains = etat.plans.filter(demandeHumaine);
  const cours = etat.plans.filter((plan) => plan.statut === "en_cours" && !estSimulation(plan));
  const simulations = etat.plans.filter(estSimulation);
  const historique = etat.plans.filter((plan) => !estSimulation(plan) && !demandeHumaine(plan) && plan.statut !== "en_cours");
  const carte = (plan: Plan) => (
    <DecisionCard
      key={plan.id}
      plan={plan}
      occupants={etat.occupants}
      equipements={etat.equipements}
      occupe={occupe}
      onReglages={onReglages}
      onAccepter={() => onAgir(`/api/plans/${plan.id}/appliquer`, "POST", undefined, "Plan accepté. Les commandes sont parties sur MQTT.")}
      onRefuser={() => onAgir(`/api/plans/${plan.id}/annuler`, "POST", undefined, "Plan refusé. Aucune commande n'est partie.")}
      onAnnuler={() => onAgir(`/api/plans/${plan.id}/annuler`, "POST", undefined, plan.statut === "en_cours" ? "Plan annulé. Les actions inverses ont été envoyées." : "Arbitrage annulé.")}
      onArbitrage={(choix) => onAgir(`/api/plans/${plan.id}/arbitrage`, "POST", { choix }, "Arbitrage enregistré.")}
    />
  );
  return (
    <section className="page">
      <h1>Décisions</h1>
      <p className="muted">Les raisons, intervalles et compromis viennent du moteur. Un plan irréalisable ou une simulation ne propose pas d'exécution.</p>
      <h2>À décider ({humains.length})</h2>
      {humains.length ? humains.map(carte) : <p className="muted">Aucune décision ne demande votre intervention.</p>}
      <h2>En cours ({cours.length})</h2>
      {cours.length ? cours.map(carte) : <p className="muted">Aucun plan n'est en cours d'exécution.</p>}
      {simulations.length > 0 && (
        <details className="carte">
          <summary>Simulations récentes ({simulations.length}) · non exécutoires</summary>
          {simulations.slice(0, 4).map(carte)}
        </details>
      )}
      <h2>Historique</h2>
      {historique.length ? historique.slice(0, 8).map(carte) : <p className="muted">L'historique est vide.</p>}
    </section>
  );
}
