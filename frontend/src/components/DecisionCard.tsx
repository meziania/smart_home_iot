import { Scatter, ScatterChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Equipement, Occupant, Plan } from "../types";
import { decrireAction, demandeHumaine, estSimulation, heure, libelleSource, libelleStatut, lireMesures, raisonPlan, resume, titrePlan } from "../format";

const TON_STATUT: Record<string, string> = {
  propose: "warn",
  arbitrage: "warn",
  en_cours: "ok",
  bloque: "danger",
};

export function DecisionCard({
  plan, occupants, equipements = [], occupe, figee = false, imbriquee = false, onAccepter, onRefuser, onAnnuler, onArbitrage, onReglages,
}: {
  plan: Plan;
  imbriquee?: boolean;
  occupants: Occupant[];
  equipements?: Equipement[];
  occupe: boolean;
  figee?: boolean;
  onAccepter?: () => void;
  onRefuser?: () => void;
  onAnnuler?: () => void;
  onArbitrage?: (choix: string) => void;
  onReglages?: () => void;
}) {
  const mesures = lireMesures(plan);
  const risque = mesures?.incertitude?.probabilite_budget;
  const simulation = estSimulation(plan);
  const irrealisable = Boolean(mesures?.incompatible);
  const sensible = risque != null && risque >= 0.5;
  const ton = simulation ? "" : TON_STATUT[plan.statut] ?? "";
  const nom = (id: string) => equipements.find((e) => e.id === id)?.nom;
  const executable = !simulation && !figee;
  const titre = titrePlan(plan);
  const raison = resume(raisonPlan(plan));
  return (
    <article className={`${imbriquee ? "imbriquee" : "carte"} decision ${ton}`}>
      {!imbriquee && (
        <div className="puces">
          <span className={`pilule ${ton}`}>{simulation ? "Essai" : libelleStatut(plan.statut)}</span>
          <span className="pilule">{libelleSource(plan.source)}</span>
          {simulation && <span className="pilule">Simulation · non exécutoire</span>}
          {irrealisable && <span className="pilule danger">Irréalisable</span>}
          {sensible && !irrealisable && <span className="pilule warn">Risque de budget</span>}
          <span className="muted petit">{heure(plan.cree_le)}</span>
        </div>
      )}
      {!imbriquee && <h2>{titre}</h2>}
      {raison !== titre && <p>{raison}</p>}
      {(mesures?.kwh_24h != null || risque != null || mesures?.incertitude_kwh || mesures?.ecart_c != null) && (
        <div className="kpis">
          {mesures?.kwh_24h != null && <div className="kpi"><span>Ce plan sur 24 h glissantes</span><strong>{mesures.kwh_24h} kWh</strong></div>}
          {mesures?.incertitude_kwh && <div className="kpi"><span>Intervalle</span><strong>{mesures.incertitude_kwh[0]} – {mesures.incertitude_kwh[1]} kWh</strong></div>}
          {risque != null && <div className={`kpi ${sensible ? "warn" : ""}`}><span>Risque de dépasser le budget</span><strong>{Math.round(risque * 100)} %</strong></div>}
          {mesures?.ecart_c != null && <div className="kpi"><span>Écart moyen de confort</span><strong>{mesures.ecart_c} °C</strong></div>}
        </div>
      )}
      {irrealisable && (
        <div className="annonce danger">
          <p>Ce plan est irréalisable{mesures?.violation_budget_kwh != null ? ` : dépassement calculé de ${mesures.violation_budget_kwh} kWh` : ""}. Aucune commande ne peut partir.</p>
          {onReglages && demandeHumaine(plan) && <button type="button" className="second" onClick={onReglages}>Revoir les contraintes</button>}
        </div>
      )}
      {mesures?.contrefactuel && <p className="muted">{mesures.contrefactuel}</p>}
      {plan.actions.length > 0 && (
        <>
          <h3>{simulation ? "Ce qui serait fait" : plan.statut === "en_cours" ? "Ce qui est fait" : plan.statut === "arbitrage" ? "Déjà envoyé, sans toucher au chauffage" : demandeHumaine(plan) ? "Ce qui serait fait après accord" : "Actions du plan"}</h3>
          <ul className="liste">
            {plan.actions.map((action, index) => (
              <li key={`${action.equipement_id}-${index}`}>{decrireAction({ ...action, equipement_nom: action.equipement_nom || nom(action.equipement_id) })}</li>
            ))}
          </ul>
        </>
      )}
      {mesures?.pareto && mesures.pareto.length > 1 && (
        <details>
          <summary>Compromis étudiés ({mesures.pareto.length})</summary>
          <p className="muted">Chaque point est un compromis calculé. Vers la droite, davantage d'énergie. Vers le haut, davantage d'écart de confort.</p>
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
        </details>
      )}
      <details>
        <summary>Trace technique</summary>
        <p>{plan.trace?.raison || "Pas de trace."}</p>
        <ul className="liste petit">
          {plan.actions.map((action, index) => (
            <li key={index}><code>{action.equipement_id} · {action.capacite} = {action.valeur}</code></li>
          ))}
          {mesures?.methode && <li>Méthode {mesures.methode}{mesures.temps_ms != null ? ` · ${mesures.temps_ms} ms` : ""}</li>}
          <li>Plan {plan.id}</li>
        </ul>
      </details>
      {figee && !simulation && <p className="muted">Ce plan n'apparaît plus dans l'état récent. Ouvrez Décisions pour voir son statut actuel.</p>}
      {executable && (
        <div className="puces">
          {plan.statut === "propose" && !irrealisable && onAccepter && (
            <button type="button" className="action" disabled={occupe} onClick={onAccepter}>
              {sensible ? "Valider malgré le risque" : "Accepter"}
            </button>
          )}
          {plan.statut === "arbitrage" && onArbitrage && occupants.filter((o) => o.present).map((occupant) => (
            <button key={occupant.id} type="button" className="second" disabled={occupe} onClick={() => onArbitrage(occupant.id)}>
              Préférence de {occupant.nom} · {occupant.temperature_preferee} °C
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
      {simulation && <p className="muted">Simulation : aucun équipement ne sera modifié et aucune exécution n'est proposée.</p>}
    </article>
  );
}
