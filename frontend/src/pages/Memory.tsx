import { useState, type ReactNode } from "react";
import { Clock, DoorOpen, Lightbulb } from "lucide-react";
import type { Agir, Etat, Occupant, Routine } from "../types";
import { libellePresence, lireRoutine, pourcentage, presenceIncertaine, presenceProbable } from "../format";

const PROVENANCE = "Calculée à partir des observations enregistrées. Les observations du 21 au 28 novembre 2026 sont des données de démonstration écrites dans le catalogue, pas des mesures du foyer.";

function Avatar({ occupant }: { occupant: Occupant }) {
  const classe = presenceProbable(occupant) ? "probable" : presenceIncertaine(occupant) ? "incertain" : "absent";
  return <span className={`avatar ${classe}`} aria-hidden="true">{occupant.nom.slice(0, 1)}</span>;
}

function Habitude({ routine, children }: { routine: Routine; children?: ReactNode }) {
  const lu = lireRoutine(routine.libelle, routine.recurrence, routine.heure, routine.minute);
  const texte = routine.libelle.toLowerCase();
  const Icone = texte.includes("lumi") ? Lightbulb : texte.includes("quitter") ? DoorOpen : Clock;
  return (
    <div className="carte habitude">
      <div className="ligne">
        <span className="icone-habitude" aria-hidden="true"><Icone size={18} /></span>
        <div>
          <h3>{lu.titre}</h3>
          <p className="muted petit">{lu.quand} vers <strong>{lu.horaire}</strong>{lu.marge ? ` (± ${lu.marge} min)` : ""}</p>
        </div>
      </div>
      <p className="petit">Confiance {pourcentage(routine.confiance)} · repérée dans les observations, pas déclarée.</p>
      {children}
    </div>
  );
}

function Preference({ occupant, occupe, onAgir }: { occupant: Occupant; occupe: boolean; onAgir: Agir }) {
  const [brouillon, setBrouillon] = useState<number | null>(null);
  const valeur = brouillon ?? occupant.temperature_preferee;
  const enregistrer = async () => {
    if (brouillon == null) return;
    const ok = await onAgir(`/api/occupants/${occupant.id}/preference`, "PUT", { temperature: brouillon }, `Préférence de ${occupant.nom} enregistrée.`);
    if (ok) setBrouillon(null);
  };
  return (
    <>
      <label>Préférence déclarée
        <span className="temperature">{valeur} °C</span>
        <input type="range" min={17} max={24} step={0.5} value={valeur} aria-label={`Préférence de ${occupant.nom}`} disabled={occupe} onChange={(event) => setBrouillon(Number(event.target.value))} />
      </label>
      {brouillon != null && (
        <div className="puces">
          <button type="button" className="action" disabled={occupe} onClick={enregistrer}>Enregistrer</button>
          <button type="button" className="second" onClick={() => setBrouillon(null)}>Annuler</button>
        </div>
      )}
    </>
  );
}

export function Memory({ etat, occupe, onAgir }: { etat: Etat; occupe: boolean; onAgir: Agir }) {
  const proposees = etat.routines.filter((routine) => routine.statut === "proposee");
  const confirmees = etat.routines.filter((routine) => routine.statut === "confirmee");
  const nom = (id: string) => etat.occupants.find((o) => o.id === id)?.nom ?? id;
  return (
    <section className="page">
      <h1>Mémoire</h1>
      <p className="muted">La température affichée est déclarée. Un refus de plan ne la modifie pas. La présence est une estimation par pièce, sans caméra.</p>
      <div className="comparer">
        {etat.occupants.map((occupant) => (
          <article key={occupant.id} className="carte occupant">
            <div className="ligne">
              <Avatar occupant={occupant} />
              <div>
                <h2>{occupant.nom}</h2>
                <p className="muted petit">{libellePresence(occupant, etat.zones)}</p>
              </div>
            </div>
            <Preference occupant={occupant} occupe={occupe} onAgir={onAgir} />
          </article>
        ))}
      </div>
      <article className="carte">
        <h2>Habitudes proposées</h2>
        <p className="muted petit">{PROVENANCE}</p>
        <p>{etat.habitudes?.semaine?.message || "Semaine : pas assez d'observations."}</p>
        <p>{etat.habitudes?.weekend?.message || "Week-end : pas assez d'observations."}</p>
        <div className="comparer">
          {proposees.map((routine) => (
            <Habitude key={routine.id} routine={routine}>
              <div className="puces">
                <button type="button" className="action" disabled={occupe} onClick={() => onAgir(`/api/routines/${routine.id}`, "POST", { statut: "confirmee" }, "Habitude confirmée.")}>Confirmer</button>
                <button type="button" className="second" disabled={occupe} onClick={() => onAgir(`/api/routines/${routine.id}`, "POST", { statut: "rejetee" }, "Habitude rejetée.")}>Rejeter</button>
              </div>
            </Habitude>
          ))}
        </div>
        {!proposees.length && <p className="muted">Aucune habitude en attente.</p>}
      </article>
      <article className="carte">
        <h2>Habitudes confirmées</h2>
        <p className="muted petit">Vous les avez validées. NURA peut les rappeler dans « À venir ».</p>
        <div className="comparer">
          {confirmees.map((routine) => <Habitude key={routine.id} routine={routine} />)}
        </div>
        {!confirmees.length && <p className="muted">Aucune habitude confirmée.</p>}
      </article>
      <article className="carte">
        <h2>Préférences observées</h2>
        <p className="muted petit">Ces poids sont recalculés en mémoire à partir de vos acceptations et refus. Ils disparaissent au redémarrage du service.</p>
        {(etat.preferences || []).map((profil) => (
          <p key={profil.occupant_id}><strong>{nom(profil.occupant_id)}</strong> · confort {pourcentage(profil.poids.confort)} · énergie {pourcentage(profil.poids.energie)} · {profil.comparaisons} comparaison{profil.comparaisons > 1 ? "s" : ""}</p>
        ))}
        {!etat.preferences?.length && <p>Aucune comparaison enregistrée.</p>}
        <button type="button" className="second" disabled={occupe} onClick={() => onAgir("/api/apprentissage", "POST", { actif: !(etat.apprentissage ?? true) }, etat.apprentissage === false ? "Apprentissage réactivé." : "Apprentissage suspendu.")}>
          {etat.apprentissage === false ? "Réactiver l'apprentissage" : "Suspendre l'apprentissage"}
        </button>
      </article>
    </section>
  );
}
