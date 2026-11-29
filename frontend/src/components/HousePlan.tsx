import type { KeyboardEvent } from "react";
import type { Equipement, Occupant } from "../types";
import { actif, alarme, lecture, libelleCouche, presenceIncertaine, presenceProbable, temperatureZone, wattsZone } from "../format";
import { EquipementIcone } from "./EquipementIcone";

const PIECES = [
  { id: "entree", x: 40, y: 40, w: 220, h: 240 },
  { id: "salon", x: 260, y: 40, w: 500, h: 240 },
  { id: "cuisine", x: 40, y: 280, w: 340, h: 200 },
  { id: "chambre", x: 380, y: 280, w: 380, h: 200 },
];

const PORTES = [
  { x: 36, y: 150, w: 8, h: 48, arc: "M44 150 A48 48 0 0 1 92 198" },
  { x: 257, y: 110, w: 6, h: 44, arc: "M263 110 A44 44 0 0 1 307 154" },
  { x: 200, y: 277, w: 44, h: 6, arc: "M200 283 A44 44 0 0 0 244 327" },
  { x: 700, y: 277, w: 44, h: 6, arc: "M700 277 A44 44 0 0 1 744 233" },
];

export type Couche = "thermique" | "energie" | "occupation" | "securite" | "iot";

function teinte(temp: number) {
  const ratio = (Math.max(16, Math.min(26, temp)) - 16) / 10;
  const froid = [80, 150, 190];
  const chaud = [214, 140, 70];
  return `rgb(${froid.map((canal, index) => Math.round(canal + (chaud[index] - canal) * ratio)).join(",")})`;
}

function Mobilier({ id }: { id: string }) {
  const trait = { fill: "none", stroke: "var(--muted)", strokeWidth: 1.6, opacity: 0.85 };
  if (id === "salon") {
    return (
      <g {...trait}>
        <rect x="300" y="186" width="190" height="58" rx="10" />
        <rect x="300" y="186" width="190" height="16" rx="6" />
        <rect x="300" y="186" width="18" height="58" rx="6" />
        <rect x="472" y="186" width="18" height="58" rx="6" />
        <rect x="355" y="128" width="80" height="34" rx="6" />
        <line x1="560" y1="56" x2="700" y2="56" strokeWidth="4" />
      </g>
    );
  }
  if (id === "chambre") {
    return (
      <g {...trait}>
        <rect x="584" y="356" width="136" height="104" rx="8" />
        <rect x="594" y="364" width="54" height="24" rx="6" />
        <rect x="656" y="364" width="54" height="24" rx="6" />
        <line x1="584" y1="398" x2="720" y2="398" />
        <rect x="728" y="358" width="26" height="30" rx="4" />
      </g>
    );
  }
  if (id === "cuisine") {
    return (
      <g {...trait}>
        <rect x="324" y="296" width="40" height="136" rx="4" />
        <rect x="331" y="306" width="26" height="36" rx="6" />
        <circle cx="344" cy="374" r="9" />
        <circle cx="344" cy="406" r="9" />
        <circle cx="210" cy="392" r="30" />
      </g>
    );
  }
  return (
    <g {...trait}>
      <rect x="112" y="128" width="120" height="44" rx="6" strokeDasharray="4 4" />
      <rect x="196" y="58" width="44" height="22" rx="4" />
    </g>
  );
}

export function HousePlan({
  zones, equipements, occupants, couche, selection, onSelect,
}: {
  zones: { id: string; nom: string }[];
  equipements: Equipement[];
  occupants: Occupant[];
  couche: Couche;
  selection: string;
  onSelect: (id: string) => void;
}) {
  const nom = (id: string) => zones.find((zone) => zone.id === id)?.nom ?? id;
  const clavier = (id: string) => (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(id); }
  };
  return (
    <div className="plan-cadre">
      <svg className="plan-maison" viewBox="0 0 800 520" role="group" aria-label={`Plan schématique de la maison, couche ${libelleCouche(couche)}`}>
        {PIECES.map((piece) => {
          const temp = temperatureZone(equipements, piece.id);
          const watts = wattsZone(equipements, piece.id);
          const liste = equipements.filter((e) => e.zone_id === piece.id);
          const probables = occupants.filter((o) => o.zone_id === piece.id && presenceProbable(o));
          const incertains = occupants.filter((o) => o.zone_id === piece.id && presenceIncertaine(o));
          const enAlerte = liste.some(alarme);
          const indisponibles = liste.filter((e) => !e.joignable).length;
          const detail = couche === "energie"
            ? `${Math.round(watts)} W déclarés`
            : couche === "occupation"
              ? (probables.length ? `Probable : ${probables.map((o) => o.nom).join(", ")}` : incertains.length ? "Présence incertaine" : "Aucune présence estimée")
              : couche === "securite"
                ? (enAlerte ? "Alerte" : "Calme")
                : couche === "iot"
                  ? `${liste.length - indisponibles}/${liste.length} en ligne`
                  : (temp == null ? "Pas de sonde" : `${temp.toFixed(1)} °C`);
          const choisie = selection === piece.id;
          const gens = [...probables, ...incertains];
          return (
            <g
              key={piece.id}
              className="piece-hit"
              role="button"
              tabIndex={0}
              aria-pressed={choisie}
              aria-label={`${nom(piece.id)}, ${detail}`}
              onClick={() => onSelect(piece.id)}
              onKeyDown={clavier(piece.id)}
            >
              <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} fill="var(--carte)" />
              {couche === "thermique" && temp != null && <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} fill={teinte(temp)} opacity="0.35" />}
              {couche === "securite" && enAlerte && <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} fill="var(--danger)" opacity="0.28" />}
              {couche === "iot" && indisponibles > 0 && <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} fill="var(--warn)" opacity="0.18" />}
              {choisie && <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} fill="var(--accent)" opacity="0.08" />}
              <Mobilier id={piece.id} />
              <rect className="contour" x={piece.x} y={piece.y} width={piece.w} height={piece.h} fill="none" stroke={choisie ? "var(--accent)" : "var(--encre)"} strokeWidth={choisie ? 4 : 2.5} />
              <text x={piece.x + 18} y={piece.y + 34} fill="var(--encre)" fontSize="21" fontWeight="600">{nom(piece.id)}</text>
              <text x={piece.x + 18} y={piece.y + 60} fill="var(--muted)" fontSize="17">{detail}</text>
              {gens.map((occupant, index) => {
                const probable = presenceProbable(occupant);
                const cx = piece.x + piece.w - 32 - index * 42;
                const cy = piece.y + 34;
                return (
                  <g key={occupant.id}>
                    <title>{`${occupant.nom} : présence ${probable ? "probable" : "incertaine"}, ${Math.round((occupant.probabilite || 0) * 100)} % estimé`}</title>
                    <circle cx={cx} cy={cy} r="17" fill={probable ? "var(--accent)" : "none"} stroke={probable ? "var(--accent)" : "var(--warn)"} strokeWidth="2.5" strokeDasharray={probable ? undefined : "4 3"} />
                    <text x={cx} y={cy + 6} textAnchor="middle" fontSize="16" fontWeight="700" fill={probable ? "var(--accent-encre)" : "var(--warn)"}>{occupant.nom[0]}{probable ? "" : "?"}</text>
                  </g>
                );
              })}
              {liste.map((equipement, index) => {
                const cx = piece.x + 30 + index * 40;
                const cy = piece.y + piece.h - 32;
                const enMarche = actif(equipement);
                const danger = alarme(equipement);
                return (
                  <g key={equipement.id}>
                    <title>{`${equipement.nom} : ${lecture(equipement)}${equipement.joignable ? "" : " · indisponible"}. Position illustrative.`}</title>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="16"
                      fill={danger ? "var(--danger)" : enMarche ? "var(--accent)" : "var(--surface)"}
                      stroke={equipement.joignable ? "var(--ligne)" : "var(--warn)"}
                      strokeWidth="2"
                      strokeDasharray={equipement.joignable ? undefined : "3 3"}
                    />
                    <EquipementIcone equipement={equipement} x={cx - 9} y={cy - 9} size={18} color={danger || enMarche ? "var(--accent-encre)" : "var(--muted)"} aria-hidden="true" />
                  </g>
                );
              })}
            </g>
          );
        })}
        <rect x="40" y="40" width="720" height="440" fill="none" stroke="var(--encre)" strokeWidth="6" />
        {PORTES.map((porte, index) => (
          <g key={index}>
            <rect x={porte.x} y={porte.y} width={porte.w} height={porte.h} fill="var(--carte)" />
            <path d={porte.arc} fill="none" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="3 3" />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function Legende({ couche }: { couche: Couche }) {
  const pastille = (couleur: string, texte: string, pointille = false) => (
    <span className="pastille-legende">
      <i style={{ background: pointille ? "transparent" : couleur, borderColor: couleur, borderStyle: pointille ? "dashed" : "solid" }} />
      {texte}
    </span>
  );
  return (
    <div className="legende" aria-label={`Légende ${libelleCouche(couche)}`}>
      {couche === "thermique" && (
        <>
          <span className="pastille-legende"><i className="degrade" /> 16 °C → 26 °C, seulement si une sonde mesure la pièce</span>
          {pastille("var(--ligne)", "Pas de sonde : fond neutre")}
        </>
      )}
      {couche === "energie" && <span>Somme des puissances déclarées par les équipements de la pièce, en watts.</span>}
      {couche === "occupation" && (
        <>
          {pastille("var(--accent)", "Présence probable : estimation à 45 % ou plus")}
          {pastille("var(--warn)", "Présence incertaine : entre 20 et 45 %", true)}
        </>
      )}
      {couche === "securite" && (
        <>
          {pastille("var(--danger)", "Fuite ou fumée signalée")}
          {pastille("var(--ligne)", "Calme")}
        </>
      )}
      {couche === "iot" && (
        <>
          {pastille("var(--ligne)", "En ligne")}
          {pastille("var(--warn)", "Indisponible", true)}
        </>
      )}
      {pastille("var(--accent)", "Équipement actif")}
      <span>Les positions des équipements sont illustratives, pas mesurées.</span>
    </div>
  );
}
