import type { FormEvent } from "react";
import type { Etat, Plan } from "../types";
import { decrireAction, demandeHumaine, estSimulation, heure, lireMesures, lireRoutine, pourcentage, presenceIncertaine, presenceProbable, raisonPlan, resume, temperatureZone, titrePlan } from "../format";
import { HousePlan } from "../components/HousePlan";
import { MetricCard } from "../components/MetricCard";

export function Overview({
  etat, piece, texte, occupe, onPiece, onTexte, onMaison, onDecision, onEnvoyer,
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
  const presents = etat.occupants.filter(presenceProbable);
  const energie = etat.prevision.deja_kwh ?? etat.maison.deja_kwh;
  const budget = etat.maison.budget_kwh;
  const marge = energie == null ? null : budget - energie;
  const ratio = energie != null && budget > 0 ? (energie / budget) * 100 : undefined;
  const humain = etat.plans.find(demandeHumaine);
  const enCours = etat.plans.find((item) => item.statut === "en_cours" && !estSimulation(item));
  const plan = humain ?? enCours;
  const mesures = lireMesures(plan);
  const mesuresCours = lireMesures(enCours);
  const nomZone = (id: string) => etat.zones.find((zone) => zone.id === id)?.nom ?? id;
  const nomEquipement = (id: string) => etat.equipements.find((e) => e.id === id)?.nom;
  const occupees = etat.zones
    .map((zone) => ({ zone, temp: temperatureZone(etat.equipements, zone.id), gens: etat.occupants.filter((o) => o.zone_id === zone.id && presenceProbable(o)) }))
    .filter((item) => item.gens.length && item.temp != null);
  const incertains = etat.occupants.filter(presenceIncertaine);
  const presenceResumee = presents.length ? `${presents.length} personne${presents.length > 1 ? "s" : ""} à la maison` : incertains.length ? "Incertaine" : "Maison vide";
  const presenceDetail = [...presents, ...incertains]
    .map((o) => `${o.nom} · ${nomZone(o.zone_id ?? "")} ${pourcentage(o.probabilite || 0)}`)
    .join(" · ") || "Aucune présence estimée";
  const projection = `${Math.round((etat.prevision.horizon_minutes ?? 120) / 60)} h`;
  const routines = etat.routines.filter((routine) => routine.statut === "confirmee");
  const maintenant = new Date(etat.clock.iso).getTime();
  const reports = (mesuresCours?.reports ?? []).filter((item) => new Date(item.quand).getTime() > maintenant);
  const sequence = (mesures?.sequence ?? []).slice(0, 4);
  return (
    <section className="page">
      <div>
        <p className="muted">Votre maison, maintenant</p>
        <h1>{titre(etat, plan)}</h1>
      </div>
      <div className="metrics">
        <MetricCard label="Consommation aujourd'hui" valeur={energie == null ? "inconnue" : `${energie.toFixed(1)} kWh`} detail={`Valeur de départ déclarée par le banc, non mesurée · budget ${budget} kWh`} ratio={ratio} />
        <MetricCard label="Budget énergétique restant" valeur={marge == null ? "inconnu" : `${marge.toFixed(1)} kWh`} detail={`${etat.prevision.depasse ? "Dépassement prévu · " : ""}Projection sur ${projection} : ${etat.prevision.energie_jour_kwh} kWh (aujourd'hui + ${projection})`} />
        <MetricCard label="Présence estimée" valeur={presenceResumee} detail={`${presenceDetail}${occupees.length ? ` · ${occupees.map((item) => `${item.zone.nom} ${item.temp?.toFixed(1)} °C`).join(", ")}` : ""} · sans caméra`} />
        <MetricCard label="Sécurité" valeur={etat.contraintes.length ? "Alerte" : "Normale"} detail={etat.diagnostic?.length ? `${etat.diagnostic.length} anomalie(s)` : "Pas d'anomalie signalée"} />
      </div>
      <div className="deux">
        <article className="carte">
          <h2>Plan de la maison</h2>
          <HousePlan zones={etat.zones} equipements={etat.equipements} occupants={etat.occupants} couche="thermique" selection={piece} onSelect={(id) => { onPiece(id); onMaison(); }} />
        </article>
        <div className="carte">
          <h2>{humain ? "Une décision vous attend" : enCours ? "NURA agit" : "Rien à décider"}</h2>
          {plan ? (
            <>
              <p><strong>{titrePlan(plan)}</strong></p>
              <p>{resume(raisonPlan(plan))}</p>
              {mesures?.incompatible && <p className="danger">Le plan est irréalisable. Aucune commande de confort ne part.</p>}
              {mesures?.kwh_24h != null && (
                <p className="muted petit">Ce plan consommerait {mesures.kwh_24h} kWh sur les 24 prochaines heures. NURA compare ces 24 h glissantes au budget restant du jour ({marge == null ? "inconnu" : `${marge.toFixed(1)} kWh`}) : la comparaison est prudente, car elle inclut aussi des heures de demain.</p>
              )}
              <button type="button" className="action" onClick={onDecision}>{humain ? (mesures?.incompatible ? "Revoir le plan" : "Décider") : "Voir la décision"}</button>
            </>
          ) : <p>Aucune décision ne demande votre intervention.</p>}
          <h3>À venir</h3>
          <ul className="liste chronologie">
            {reports.slice(0, 4).map((item, index) => (
              <li key={`r-${index}`}><span className="pilule ok">Action planifiée</span> {heure(item.quand)} · {decrireAction({ ...item, equipement_nom: nomEquipement(item.equipement_id) })}</li>
            ))}
            {routines.map((routine) => {
              const lu = lireRoutine(routine.libelle, routine.recurrence, routine.heure, routine.minute);
              return <li key={routine.id}><span className="pilule ok">Habitude confirmée</span> {lu.quand.toLowerCase()} vers {lu.horaire} · {lu.titre}</li>;
            })}
            {sequence.map((pas) => (
              <li key={`s-${pas.heure}`}><span className="pilule">Prévision de NURA</span> {pas.heure ? `Dans ${pas.heure} h` : "Maintenant"} · {Object.entries(pas.consignes).map(([zone, valeur]) => `${nomZone(zone)} ${valeur} °C`).join(", ")}</li>
            ))}
            {!reports.length && !routines.length && !sequence.length && <li className="muted">Aucune action planifiée, habitude confirmée ni prévision.</li>}
          </ul>
          <p className="muted petit">Une prévision de NURA n'est pas une commande : elle est recalculée à chaque pas.</p>
          <form className="saisie" onSubmit={onEnvoyer}>
            <input aria-label="Intention" placeholder="Que souhaitez-vous pour votre maison ?" value={texte} onChange={(event) => onTexte(event.target.value)} />
            <button className="action" type="submit" disabled={occupe || !texte.trim()}>Envoyer</button>
          </form>
          <p className="muted petit">Horloge {heure(etat.clock.iso)}{etat.clock.mode === "acceleree" ? " · accélérée" : ""}.</p>
        </div>
      </div>
    </section>
  );
}

function titre(etat: Etat, plan: Plan | undefined) {
  if (etat.contraintes.length) return "Une protection est active.";
  if (plan && demandeHumaine(plan)) return "Une décision vous attend.";
  if (plan?.statut === "en_cours") return "NURA exécute un plan.";
  return "Tout est calme.";
}
