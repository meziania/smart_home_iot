import type { FormEvent } from "react";
import type { Etat, Plan } from "../types";
import { heure, lireMesures, presentCertain, resume, temperatureZone } from "../format";
import { HousePlan } from "../components/HousePlan";
import { MetricCard } from "../components/MetricCard";

export function Overview({
  etat, piece, texte, occupe,   onPiece, onTexte, onMaison, onDecision, onEnvoyer,
}: {
  etat: Etat;
  piece: string;
  texte: string;
  occupe: boolean;
  onPiece: (id: string) => void;
  onTexte: (valeur: string) => void;
  onMaison: () => void;
  onDecision: () => void;
  onEnvoyer: (event: FormEvent) => void;
}) {
  const presents = etat.occupants.filter(presentCertain);
  const energie = etat.prevision.deja_kwh ?? etat.maison.deja_kwh;
  const budget = etat.maison.budget_kwh;
  const marge = energie == null ? null : budget - energie;
  const ratio = energie != null && budget > 0 ? (energie / budget) * 100 : undefined;
  const plan = etat.plans.find((item) => item.statut === "propose" || item.statut === "arbitrage" || item.statut === "en_cours");
  const mesures = lireMesures(plan);
  const occupees = etat.zones
    .map((zone) => ({ zone, temp: temperatureZone(etat.equipements, zone.id), gens: etat.occupants.filter((o) => o.zone_id === zone.id && presentCertain(o)) }))
    .filter((item) => item.gens.length && item.temp != null);
  const routines = etat.routines.filter((routine) => routine.statut === "confirmee");
  return (
    <section className="page">
      <div>
        <p className="muted">Votre maison, maintenant</p>
        <h1>{titre(etat, plan)}</h1>
      </div>
      <div className="metrics">
        <MetricCard label="Déjà compté" valeur={energie == null ? "inconnu" : `${energie.toFixed(1)} kWh`} detail={`Budget ${budget} kWh`} ratio={ratio} />
        <MetricCard label="Marge restante" valeur={marge == null ? "inconnue" : `${marge.toFixed(1)} kWh`} detail={etat.prevision.depasse ? "La prévision du jour dépasse le budget" : `Prévision du jour ${etat.prevision.energie_jour_kwh} kWh`} />
        <MetricCard label="Pièces occupées" valeur={occupees.length ? occupees.map((item) => `${item.zone.nom} ${item.temp?.toFixed(1)} °C`).join(" · ") : "Aucune sonde occupée"} detail={`${presents.length} occupant${presents.length > 1 ? "s" : ""} certain${presents.length > 1 ? "s" : ""}`} />
        <MetricCard label="Sécurité" valeur={etat.contraintes.length ? "Alerte" : "Normale"} detail={etat.diagnostic?.length ? `${etat.diagnostic.length} anomalie(s)` : "Pas d'anomalie signalée"} />
      </div>
      <div className="deux">
        <article className="carte">
          <h2>Plan de la maison</h2>
          <HousePlan zones={etat.zones} equipements={etat.equipements} occupants={etat.occupants} couche="thermique" selection={piece} onSelect={(id) => { onPiece(id); onMaison(); }} />
        </article>
        <div className="carte">
          <h2>{plan ? (plan.statut === "en_cours" ? "NURA agit" : "NURA anticipe") : "Rien à arbitrer"}</h2>
          {plan ? (
            <>
              <p>{resume(plan.trace?.raison || "Décision sans explication calculée.")}</p>
              {mesures?.incompatible && <p className="warn">Le plan est irréalisable. Aucune commande de confort ne part.</p>}
              {mesures?.kwh_24h != null && <p>Impact estimé : {mesures.kwh_24h} kWh sur 24 h.</p>}
              <button type="button" className="action" onClick={onDecision}>Voir la décision</button>
            </>
          ) : <p>Aucune décision ne demande votre intervention.</p>}
          <h3>À venir</h3>
          <ul className="liste">
            {mesures?.sequence?.slice(0, 4).map((pas) => (
              <li key={pas.heure}>Prévision, dans {pas.heure} h · {Object.entries(pas.consignes).map(([zone, valeur]) => `${zone} ${valeur} °C`).join(", ")}</li>
            ))}
            {routines.map((routine) => (
              <li key={routine.id}>Engagement confirmé · {routine.libelle} · {String(routine.heure).padStart(2, "0")}:{String(routine.minute).padStart(2, "0")}</li>
            ))}
            {!mesures?.sequence?.length && !routines.length && <li>Aucune séquence ni habitude confirmée.</li>}
          </ul>
          <form className="saisie" onSubmit={onEnvoyer}>
            <input aria-label="Intention" placeholder="Que souhaitez-vous pour votre maison ?" value={texte} onChange={(event) => onTexte(event.target.value)} />
            <button className="action" type="submit" disabled={occupe || !texte.trim()}>Envoyer</button>
          </form>
          <p className="muted">Horloge {heure(etat.clock.iso)}{etat.clock.mode === "acceleree" ? " · accélérée" : ""}.</p>
        </div>
      </div>
    </section>
  );
}

function titre(etat: Etat, plan: Plan | undefined) {
  if (etat.contraintes.length) return "Une protection est active.";
  if (plan?.statut === "propose" || plan?.statut === "arbitrage") return "Une décision vous attend.";
  if (plan?.statut === "en_cours") return "NURA exécute un plan.";
  return "Tout est calme.";
}
