import { useState } from "react";
import type { Etat } from "../types";
import { lecture, roleEquipement, temperatureZone } from "../format";
import { ForecastChart } from "../components/ForecastChart";
import { HousePlan, Legende, type Couche } from "../components/HousePlan";

const COUCHES: Couche[] = ["thermique", "energie", "occupation", "securite", "iot"];

export function DigitalTwin({ etat, piece, onPiece }: { etat: Etat; piece: string; onPiece: (id: string) => void }) {
  const [couche, setCouche] = useState<Couche>("thermique");
  const zone = etat.zones.find((item) => item.id === piece);
  const equipements = etat.equipements.filter((item) => item.zone_id === piece);
  const temp = temperatureZone(etat.equipements, piece);
  const note = piece === "salon"
    ? "Cette courbe suit la température du salon et les kWh cumulés de la maison, sur 2 h."
    : `La courbe disponible suit le salon, pas ${zone?.nom ?? "la pièce"}. Portée : maison entière, horizon 2 h.`;
  return (
    <section className="page">
      <h1>Ma maison</h1>
      <div className="puces">
        {COUCHES.map((nom) => (
          <button key={nom} type="button" className={couche === nom ? "action" : "second"} onClick={() => setCouche(nom)}>{nom}</button>
        ))}
      </div>
      <Legende couche={couche} />
      <article className="carte">
        <HousePlan zones={etat.zones} equipements={etat.equipements} occupants={etat.occupants} couche={couche} selection={piece} onSelect={onPiece} />
      </article>
      <article className="carte">
        <h2>{zone?.nom ?? "Pièce"}</h2>
        <p className="muted">{temp == null ? "Aucune température mesurée dans cette pièce." : `Air ${temp.toFixed(1)} °C.`}</p>
        <ul className="liste">
          {equipements.map((equipement) => (
            <li key={equipement.id}>
              <strong>{equipement.nom}</strong> · {lecture(equipement)} · {equipement.joignable ? "joint" : "muet"} · {roleEquipement(equipement)}
            </li>
          ))}
          {!equipements.length && <li>Aucun équipement dans cette pièce.</li>}
        </ul>
        <ForecastChart points={etat.prevision.courbe || []} titre="Trajectoire calculée" note={note} />
      </article>
    </section>
  );
}
