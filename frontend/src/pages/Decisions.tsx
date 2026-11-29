import { useState } from "react";
import type { Agir, Etat, Plan } from "../types";
import { DecisionCard } from "../components/DecisionCard";
import { demandeHumaine, estSimulation, heure, libelleSource, libelleStatut, lireMesures, titrePlan } from "../format";

type Filtre = "tout" | "decider" | "cours" | "historique" | "simulations";

const TON: Record<string, string> = { propose: "warn", arbitrage: "warn", en_cours: "ok", bloque: "danger" };

export function Decisions({ etat, occupe, onAgir, onReglages }: { etat: Etat; occupe: boolean; onAgir: Agir; onReglages: () => void }) {
  const [filtre, setFiltre] = useState<Filtre>("tout");
  const humains = etat.plans.filter(demandeHumaine);
  const cours = etat.plans.filter((plan) => plan.statut === "en_cours" && !estSimulation(plan));
  const simulations = etat.plans.filter(estSimulation);
  const historique = etat.plans.filter((plan) => !estSimulation(plan) && !demandeHumaine(plan) && plan.statut !== "en_cours");

  const props = (plan: Plan) => ({
    plan,
    occupants: etat.occupants,
    equipements: etat.equipements,
    occupe,
    onReglages,
    onAccepter: () => onAgir(`/api/plans/${plan.id}/appliquer`, "POST", undefined, "Plan accepté. Les commandes ont été envoyées. Leur réception par les équipements n'est pas confirmée."),
    onRefuser: () => onAgir(`/api/plans/${plan.id}/annuler`, "POST", undefined, "Plan refusé. Aucune commande n'est partie."),
    onAnnuler: () => onAgir(`/api/plans/${plan.id}/annuler`, "POST", undefined, plan.statut === "en_cours" ? "Plan annulé. Les actions inverses ont été envoyées. Leur réception n'est pas confirmée." : "Arbitrage annulé. Aucune commande supplémentaire n'est envoyée."),
    onArbitrage: (choix: string) => onAgir(`/api/plans/${plan.id}/arbitrage`, "POST", { choix }, "Arbitrage enregistré."),
  });

  const compacte = (plan: Plan) => {
    const mesures = lireMesures(plan);
    const ton = estSimulation(plan) ? "" : TON[plan.statut] ?? "";
    return (
      <details key={plan.id} className={`carte compacte decision ${ton}`}>
        <summary>
          <span className={`pilule ${ton}`}>{estSimulation(plan) ? "Essai" : libelleStatut(plan.statut)}</span>
          <strong>{titrePlan(plan)}</strong>
          <span className="muted petit">{libelleSource(plan.source)} · {heure(plan.cree_le)}{mesures?.kwh_24h != null ? ` · ${mesures.kwh_24h} kWh / 24 h` : ""}{mesures?.incompatible ? " · irréalisable" : ""}</span>
        </summary>
        <DecisionCard {...props(plan)} imbriquee />
      </details>
    );
  };

  const montrer = (cle: Filtre) => filtre === "tout" || filtre === cle;
  const synthese: { cle: Filtre; nom: string; nombre: number; ton?: string }[] = [
    { cle: "decider", nom: "À décider", nombre: humains.length, ton: humains.length ? "warn" : "" },
    { cle: "cours", nom: "En cours", nombre: cours.length, ton: cours.length ? "ok" : "" },
    { cle: "historique", nom: "Historique", nombre: historique.length },
    { cle: "simulations", nom: "Simulations", nombre: simulations.length },
  ];

  return (
    <section className="page">
      <h1>Décisions</h1>
      <p className="muted">Les raisons, intervalles et compromis viennent du moteur. Un plan irréalisable ou une simulation ne propose pas d'exécution.</p>
      <div className="synthese" role="group" aria-label="Filtrer les décisions">
        <button type="button" className={`carte choix ${filtre === "tout" ? "actif" : ""}`} aria-pressed={filtre === "tout"} onClick={() => setFiltre("tout")}>
          <strong>{etat.plans.length}</strong><span>Tout</span>
        </button>
        {synthese.map((item) => (
          <button key={item.cle} type="button" className={`carte choix ${filtre === item.cle ? "actif" : ""}`} aria-pressed={filtre === item.cle} onClick={() => setFiltre(item.cle)}>
            <strong className={item.ton}>{item.nombre}</strong><span>{item.nom}</span>
          </button>
        ))}
      </div>
      {montrer("decider") && (
        <>
          <h2>À décider ({humains.length})</h2>
          {humains.length ? humains.map((plan) => <DecisionCard key={plan.id} {...props(plan)} />) : <p className="muted">Aucune décision ne demande votre intervention.</p>}
        </>
      )}
      {montrer("cours") && (
        <>
          <h2>En cours ({cours.length})</h2>
          {cours.length ? cours.map(compacte) : <p className="muted">Aucun plan n'est en cours d'exécution.</p>}
        </>
      )}
      {montrer("historique") && (
        <>
          <h2>Historique ({historique.length})</h2>
          {historique.length ? historique.slice(0, filtre === "historique" ? 30 : 6).map(compacte) : <p className="muted">L'historique est vide.</p>}
          {filtre === "tout" && historique.length > 6 && <button type="button" className="second" onClick={() => setFiltre("historique")}>Voir tout l'historique</button>}
        </>
      )}
      {montrer("simulations") && simulations.length > 0 && (
        <>
          <h2>Simulations ({simulations.length}) · non exécutoires</h2>
          {simulations.slice(0, filtre === "simulations" ? 30 : 3).map(compacte)}
        </>
      )}
    </section>
  );
}
