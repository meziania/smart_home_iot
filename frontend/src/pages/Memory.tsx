import type { Etat } from "../types";
import { pourcentage, presentCertain } from "../format";

export function Memory({ etat, occupe, onAgir }: { etat: Etat; occupe: boolean; onAgir: (chemin: string, methode: string, corps?: unknown) => void }) {
  const proposees = etat.routines.filter((routine) => routine.statut === "proposee");
  const confirmees = etat.routines.filter((routine) => routine.statut === "confirmee");
  return (
    <section className="page">
      <h1>Mémoire</h1>
      <p className="muted">La température affichée est déclarée. Un refus de plan ne la modifie pas. Les habitudes appartiennent au foyer, pas à une personne.</p>
      <div className="deux">
        {etat.occupants.map((occupant) => (
          <article key={occupant.id} className="carte">
            <h2>{occupant.nom}</h2>
            <p>{presentCertain(occupant) ? `Présent dans ${occupant.zone_id}, probabilité ${pourcentage(occupant.probabilite || 0)}` : `Présence non établie · ${pourcentage(occupant.probabilite || 0)}`}</p>
            <label>Préférence déclarée {occupant.temperature_preferee} °C
              <input type="range" min={17} max={24} step={0.5} value={occupant.temperature_preferee} aria-label={`Préférence de ${occupant.nom}`} disabled={occupe}
                onChange={(event) => onAgir(`/api/occupants/${occupant.id}/preference`, "PUT", { temperature: Number(event.target.value) })} />
            </label>
          </article>
        ))}
      </div>
      <article className="carte">
        <h2>Habitudes proposées</h2>
        <p>{etat.habitudes?.semaine?.message || "Semaine : pas assez d'observations."}</p>
        <p>{etat.habitudes?.weekend?.message || "Week-end : pas assez d'observations."}</p>
        {proposees.map((routine) => (
          <div key={routine.id}>
            <h3>{routine.libelle}</h3>
            <p>{String(routine.heure).padStart(2, "0")}:{String(routine.minute).padStart(2, "0")} · {routine.recurrence} · {pourcentage(routine.confiance)} · origine : observations du foyer</p>
            <div className="puces">
              <button type="button" className="action" disabled={occupe} onClick={() => onAgir(`/api/routines/${routine.id}`, "POST", { statut: "confirmee" })}>Confirmer</button>
              <button type="button" className="second" disabled={occupe} onClick={() => onAgir(`/api/routines/${routine.id}`, "POST", { statut: "rejetee" })}>Rejeter</button>
            </div>
          </div>
        ))}
        {!proposees.length && <p className="muted">Aucune habitude en attente.</p>}
      </article>
      <article className="carte">
        <h2>Habitudes confirmées</h2>
        {confirmees.map((routine) => (
          <p key={routine.id}>{routine.libelle} · {String(routine.heure).padStart(2, "0")}:{String(routine.minute).padStart(2, "0")} · {routine.recurrence}</p>
        ))}
        {!confirmees.length && <p className="muted">Aucune habitude confirmée.</p>}
      </article>
      <article className="carte">
        <h2>Préférences observées</h2>
        <p className="muted">Ces poids sont recalculés en mémoire. Ils disparaissent au redémarrage du service.</p>
        {(etat.preferences || []).map((profil) => (
          <p key={profil.occupant_id}>{profil.occupant_id} · confort {pourcentage(profil.poids.confort)} · énergie {pourcentage(profil.poids.energie)} · {profil.comparaisons} comparaison{profil.comparaisons > 1 ? "s" : ""}</p>
        ))}
        {!etat.preferences?.length && <p>Aucune comparaison enregistrée.</p>}
        <button type="button" className="second" disabled={occupe} onClick={() => onAgir("/api/apprentissage", "POST", { actif: !(etat.apprentissage ?? true) })}>
          {etat.apprentissage === false ? "Réactiver l'apprentissage" : "Suspendre l'apprentissage"}
        </button>
      </article>
    </section>
  );
}
