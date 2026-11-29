import { Scatter, ScatterChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Occupant, Plan } from "../types";
import { libelleSource, libelleStatut, lireMesures, resume } from "../format";

export function DecisionCard({
  plan, occupants, occupe, simulation = false, onAccepter, onRefuser, onAnnuler, onArbitrage,
}: {
  plan: Plan;
  occupants: Occupant[];
  occupe: boolean;
  simulation?: boolean;
  onAccepter?: () => void;
  onRefuser?: () => void;
  onAnnuler?: () => void;
  onArbitrage?: (choix: string) => void;
}) {
  const mesures = lireMesures(plan);
  const risque = mesures?.incertitude?.probabilite_budget;
  const irrealisable = Boolean(mesures?.incompatible) || plan.source === "simulation" || simulation;
  const sensible = risque != null && risque >= 0.5;
  return (
    <article className="carte">
      <div className="puces">
        <span className="pilule">{libelleStatut(plan.statut)}</span>
        <span className="pilule">{libelleSource(plan.source)}</span>
        {irrealisable && <span className="pilule warn">Irréalisable ou non exécutable</span>}
      </div>
      <h2>{plan.intention?.texte_source || resume(plan.trace?.raison || "Décision sans objectif textuel")}</h2>
      <p>{resume(plan.trace?.raison || "Aucune raison calculée.")}</p>
      {mesures?.kwh_24h != null && <p>Conséquence estimée : {mesures.kwh_24h} kWh sur 24 h{mesures.ecart_c != null ? `, écart moyen ${mesures.ecart_c} °C` : ""}.</p>}
      {mesures?.violation_budget_kwh != null && mesures.incompatible && <p className="warn">Dépassement calculé : {mesures.violation_budget_kwh} kWh. Revoir le budget ou la charge avant d'exécuter.</p>}
      {risque != null && <p>Risque de dépasser le budget : {Math.round(risque * 100)} %, issu du tirage.</p>}
      {mesures?.incertitude_kwh && <p>Intervalle {mesures.incertitude_kwh[0]} – {mesures.incertitude_kwh[1]} kWh.</p>}
      {mesures?.contrefactuel && <p>{mesures.contrefactuel}</p>}
      {plan.actions.length > 0 && (
        <ul className="liste">
          {plan.actions.map((action, index) => (
            <li key={`${action.equipement_id}-${index}`}>{action.equipement_nom || action.equipement_id} · {action.capacite} → {action.valeur}</li>
          ))}
        </ul>
      )}
      {mesures?.pareto && mesures.pareto.length > 1 && (
        <figure>
          <figcaption className="muted">Chaque point est un compromis calculé. Vers la droite, davantage d'énergie. Vers le haut, davantage d'écart de confort.</figcaption>
          <div className="graphique">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid stroke="var(--ligne)" />
                <XAxis dataKey="kwh" name="kWh" unit=" kWh" tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <YAxis dataKey="ecart" name="écart" unit=" °C" tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <Tooltip />
                <Scatter data={mesures.pareto} fill="#39BBA5" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </figure>
      )}
      <details>
        <summary>Trace complète</summary>
        <p>{plan.trace?.raison || "Pas de trace."}</p>
      </details>
      {!simulation && plan.source !== "simulation" && (
        <div className="puces">
          {plan.statut === "propose" && !mesures?.incompatible && onAccepter && (
            <button type="button" className="action" disabled={occupe} onClick={onAccepter}>
              {sensible ? "Valider malgré le risque" : "Accepter"}
            </button>
          )}
          {plan.statut === "propose" && mesures?.incompatible && <p className="warn">Ce plan ne peut pas être exécuté. Ajustez les contraintes dans Réglages.</p>}
          {plan.statut === "arbitrage" && onArbitrage && occupants.filter((o) => o.present).map((occupant) => (
            <button key={occupant.id} type="button" className="second" disabled={occupe} onClick={() => onArbitrage(occupant.id)}>
              {occupant.nom} · {occupant.temperature_preferee} °C
            </button>
          ))}
          {plan.statut === "arbitrage" && onArbitrage && (
            <button type="button" className="second" disabled={occupe} onClick={() => onArbitrage("compromis")}>Compromis</button>
          )}
          {plan.statut === "propose" && onRefuser && <button type="button" className="second" disabled={occupe} onClick={onRefuser}>Refuser</button>}
          {plan.statut === "en_cours" && onAnnuler && <button type="button" className="second" disabled={occupe} onClick={onAnnuler}>Annuler le plan actif</button>}
          {plan.statut === "arbitrage" && onAnnuler && <button type="button" className="second" disabled={occupe} onClick={onAnnuler}>Annuler l'arbitrage</button>}
        </div>
      )}
      {(simulation || plan.source === "simulation") && <p className="muted">Simulation. Aucune commande MQTT n'est proposée.</p>}
    </article>
  );
}
