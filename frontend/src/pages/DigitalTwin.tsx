import { useState } from "react";
import type { Espace, Etat } from "../types";
import { actif, alarme, lecture, libelleCouche, libellePresence, roleEquipement, temperatureZone, wattsZone } from "../format";
import { EquipementIcone } from "../components/EquipementIcone";
import { ForecastChart } from "../components/ForecastChart";
import { HousePlan, Legende, type Couche } from "../components/HousePlan";

const COUCHES: Couche[] = ["thermique", "energie", "occupation", "securite", "iot"];

export function DigitalTwin({ etat, piece, espace, onPiece }: { etat: Etat; piece: string; espace: Espace; onPiece: (id: string) => void }) {
  const [couche, setCouche] = useState<Couche>("thermique");
  const zone = etat.zones.find((item) => item.id === piece);
  const equipements = etat.equipements.filter((item) => item.zone_id === piece);
  const occupants = etat.occupants.filter((o) => o.zone_id === piece);
  const temp = temperatureZone(etat.equipements, piece);
  const note = piece === "salon"
    ? "Cette courbe suit la température du salon et les kWh cumulés de la maison, sur 2 h."
    : `La courbe disponible suit le salon, pas ${zone?.nom ?? "la pièce"}. Portée : maison entière, horizon 2 h.`;
  return (
    <section className="page">
      <h1>Ma maison</h1>
      <div className="puces" role="group" aria-label="Couche affichée">
        {COUCHES.map((nom) => (
          <button key={nom} type="button" className={couche === nom ? "action" : "second"} aria-pressed={couche === nom} onClick={() => setCouche(nom)}>{libelleCouche(nom)}</button>
        ))}
      </div>
      <div className="deux">
        <article className="carte">
          <HousePlan zones={etat.zones} equipements={etat.equipements} occupants={etat.occupants} couche={couche} selection={piece} onSelect={onPiece} />
          <Legende couche={couche} />
        </article>
        <article className="carte">
          <h2>{zone?.nom ?? "Pièce"}</h2>
          <div className="kpis">
            <div className="kpi"><span>Air</span><strong>{temp == null ? "Pas de sonde" : `${temp.toFixed(1)} °C`}</strong></div>
            <div className="kpi"><span>Puissance déclarée</span><strong>{Math.round(wattsZone(etat.equipements, piece))} W</strong></div>
          </div>
          {occupants.length > 0 && (
            <ul className="liste">
              {occupants.map((o) => <li key={o.id}><strong>{o.nom}</strong> · {libellePresence(o, etat.zones)}</li>)}
            </ul>
          )}
          <h3>Équipements</h3>
          <ul className="liste equipements">
            {equipements.map((equipement) => (
              <li key={equipement.id} className={alarme(equipement) ? "danger" : ""}>
                <span className={`icone-equipement ${actif(equipement) ? "actif" : ""}`}><EquipementIcone equipement={equipement} size={18} aria-hidden="true" /></span>
                <span className="texte-equipement">
                  <strong>{equipement.nom}</strong>
                  <span>{lecture(equipement)}</span>
                </span>
                <span className={`pilule ${equipement.joignable ? "ok" : "warn"}`}>{equipement.joignable ? "En ligne" : "Indisponible"}</span>
                {espace === "ingenieur" && <span className="muted petit">{roleEquipement(equipement)} · {equipement.origine === "esp32" ? "annonce ESP32" : "catalogue simulé"}</span>}
              </li>
            ))}
            {!equipements.length && <li className="muted">Aucun équipement dans cette pièce.</li>}
          </ul>
        </article>
      </div>
      <article className="carte">
        <ForecastChart points={etat.prevision.courbe || []} titre="Trajectoire calculée" note={note} />
      </article>
    </section>
  );
}
