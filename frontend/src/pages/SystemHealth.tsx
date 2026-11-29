import type { Agir, Etat } from "../types";
import { lireMesures } from "../format";

export function SystemHealth({ etat, occupe, onAgir }: { etat: Etat; occupe: boolean; onAgir: Agir }) {
  const plan = etat.plans.find((item) => lireMesures(item)?.temps_ms != null);
  const mesures = lireMesures(plan);
  const materiel = etat.equipements.some((item) => item.origine === "esp32");
  return (
    <section className="page">
      <h1>Supervision</h1>
      <p className="muted">Cette vue décrit le banc logiciel et les calculs disponibles. La latence MQTT n'est pas mesurée.</p>
      <div className="metrics">
        <article className="carte metrique"><span>Source thermique</span><strong>{etat.prevision.modele?.source || "absente"}</strong><span>RMSE {etat.prevision.modele?.rmse ?? "inconnue"} °C · {etat.prevision.modele?.points ?? 0} pas</span></article>
        <article className="carte metrique"><span>Solveur</span><strong>{mesures?.methode || "aucun plan calculé"}</strong><span>{mesures?.temps_ms != null ? `${mesures.temps_ms} ms` : "Temps non disponible"}</span></article>
        <article className="carte metrique"><span>Maison</span><strong>{materiel ? "Annonce ESP32 vue" : "Banc simulé"}</strong><span>Météo {etat.prevision.meteo.source}</span></article>
        <article className="carte metrique"><span>Anomalies</span><strong>{etat.diagnostic?.length ?? 0}</strong><span>Horloge {etat.clock.mode}</span></article>
      </div>
      <article className="carte">
        <h2>Coefficients identifiés</h2>
        <table className="tableau">
          <thead><tr><th>Zone</th><th>a</th><th>b</th><th>Source</th></tr></thead>
          <tbody>
            {Object.entries(etat.identification || {}).map(([zone, coef]) => (
              <tr key={zone}><td>{zone}</td><td>{coef.a ?? "—"}</td><td>{coef.b ?? "—"}</td><td>{coef.source || "rls"}</td></tr>
            ))}
            {!Object.keys(etat.identification || {}).length && <tr><td colSpan={4}>Le RLS n'a pas encore été mis à jour par une télémesure.</td></tr>}
          </tbody>
        </table>
        <p className="muted">Le modèle annoncé « jeu simulé » n'est pas une mesure physique.</p>
      </article>
      <article className="carte">
        <h2>Équipements</h2>
        <table className="tableau">
          <thead><tr><th>Nom</th><th>Zone</th><th>Lien</th><th>Origine</th></tr></thead>
          <tbody>
            {etat.equipements.map((equipement) => (
              <tr key={equipement.id}>
                <td>{equipement.nom}</td>
                <td>{equipement.zone_id}</td>
                <td>{equipement.joignable ? "En ligne" : "Indisponible"}</td>
                <td>{equipement.origine === "esp32" ? "Annonce logicielle ESP32" : "Catalogue simulé"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
      <article className="carte">
        <h2>Diagnostics</h2>
        {(etat.diagnostic || []).map((item, index) => <p key={index}>{item.message}</p>)}
        {!etat.diagnostic?.length && <p className="muted">Aucune anomalie en mémoire.</p>}
        {mesures?.kwh_24h != null && <p>Dernier plan retenu : {mesures.kwh_24h} kWh · écart {mesures.ecart_c ?? "inconnu"} °C.</p>}
      </article>
      <article className="carte">
        <h2>Banc de simulation</h2>
        <p className="muted">Ces boutons injectent des messages. Ils ne branchent pas une carte réelle.</p>
        {etat.occupants.map((occupant) => (
          <label key={occupant.id}>{occupant.nom}
            <select value={occupant.zone_id ?? ""} disabled={occupe} onChange={(event) => onAgir(`/api/occupants/${occupant.id}/presence`, "POST", { zone_id: event.target.value || null }, `Présence de ${occupant.nom} simulée.`)}>
              <option value="">Absent</option>
              {etat.zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.nom}</option>)}
            </select>
          </label>
        ))}
        <div className="puces">
          <button type="button" className="second" disabled={occupe} onClick={() => onAgir("/api/horloge", "POST", { mode: "acceleree", iso: "2026-11-24T07:39:00" }, "Horloge de démonstration réglée à 7 h 39.")}>Horloge de démonstration 7 h 39</button>
          <button type="button" className="second" disabled={occupe} onClick={() => onAgir("/api/lab/annoncer", "POST", undefined, "Annonce ESP32 simulée publiée.")}>Simuler l'annonce d'un ESP32</button>
          <button type="button" className="second" disabled={occupe} onClick={() => onAgir("/api/lab/inject", "POST", { equipement_id: "cuisine-fuite", etat: { leak: 1 } }, "Fuite simulée injectée.")}>Injecter une fuite</button>
          <button type="button" className="second" disabled={occupe} onClick={() => onAgir("/api/lab/inject", "POST", { equipement_id: "cuisine-fuite", etat: { leak: 0 } }, "Fuite simulée écartée.")}>Écarter la fuite</button>
        </div>
      </article>
    </section>
  );
}
