import type { Equipement, Occupant } from "../types";
import { presentCertain, temperatureZone, wattsZone } from "../format";

const PIECES = [
  { id: "entree", x: 36, y: 36, w: 210, h: 210, porte: "bas" },
  { id: "salon", x: 246, y: 36, w: 518, h: 250, porte: "gauche" },
  { id: "cuisine", x: 36, y: 246, w: 360, h: 238, porte: "haut" },
  { id: "chambre", x: 396, y: 286, w: 368, h: 198, porte: "gauche" },
];

export type Couche = "thermique" | "energie" | "occupation" | "securite" | "iot";

function teinte(temp: number | null) {
  if (temp == null) return "var(--carte)";
  const t = Math.max(16, Math.min(26, temp));
  const ratio = (t - 16) / 10;
  const froid = [28, 58, 64];
  const chaud = [120, 86, 42];
  const couleur = froid.map((canal, index) => Math.round(canal + (chaud[index] - canal) * ratio));
  return `rgb(${couleur.join(",")})`;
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
  return (
    <svg className="plan-maison" viewBox="0 0 800 520" role="img" aria-label="Plan schématique de la maison">
      <rect x="20" y="20" width="760" height="480" rx="18" fill="var(--fond)" stroke="var(--encre)" strokeWidth="3" />
      {PIECES.map((piece) => {
        const temp = temperatureZone(equipements, piece.id);
        const watts = wattsZone(equipements, piece.id);
        const gens = occupants.filter((o) => o.zone_id === piece.id && presentCertain(o));
        const incertains = occupants.filter((o) => o.zone_id === piece.id && !presentCertain(o) && (o.probabilite || 0) > 0.2);
        const alerte = equipements.some((e) => e.zone_id === piece.id && ((e.etat.leak || 0) >= 1 || (e.etat.smoke || 0) >= 1));
        const liste = equipements.filter((e) => e.zone_id === piece.id);
        const muets = liste.filter((e) => !e.joignable).length;
        const detail = couche === "energie"
          ? `${Math.round(watts)} W`
          : couche === "occupation"
            ? (gens.map((o) => o.nom).join(", ") || (incertains.length ? "incertain" : "non détecté"))
            : couche === "securite"
              ? (alerte ? "alerte" : "calme")
              : couche === "iot"
                ? `${liste.length - muets}/${liste.length} joints`
                : (temp == null ? "pas de sonde" : `${temp.toFixed(1)} °C`);
        return (
          <g key={piece.id} onClick={() => onSelect(piece.id)} className="piece-hit">
            <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} rx="8" fill="var(--carte)" stroke={selection === piece.id ? "var(--accent)" : "var(--encre)"} strokeWidth={selection === piece.id ? 3 : 1.5} />
            {couche === "thermique" && temp != null && <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} rx="8" fill={teinte(temp)} opacity="0.55" />}
            {couche === "securite" && alerte && <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} rx="8" fill="#E07A68" opacity="0.35" />}
            {piece.id === "salon" && <rect x={piece.x + 36} y={piece.y + 70} width="150" height="54" rx="10" fill="none" stroke="var(--muted)" />}
            {piece.id === "cuisine" && <rect x={piece.x + 24} y={piece.y + 28} width={piece.w - 48} height="28" rx="4" fill="none" stroke="var(--muted)" />}
            {piece.id === "chambre" && <rect x={piece.x + 40} y={piece.y + 70} width="120" height="70" rx="8" fill="none" stroke="var(--muted)" />}
            {piece.id === "entree" && <circle cx={piece.x + 70} cy={piece.y + 120} r="16" fill="none" stroke="var(--muted)" />}
            {piece.porte === "bas" && <rect x={piece.x + piece.w / 2 - 16} y={piece.y + piece.h - 6} width="32" height="12" fill="var(--fond)" />}
            {piece.porte === "haut" && <rect x={piece.x + piece.w / 2 - 16} y={piece.y - 6} width="32" height="12" fill="var(--fond)" />}
            {piece.porte === "gauche" && <rect x={piece.x - 6} y={piece.y + 48} width="12" height="36" fill="var(--fond)" />}
            <text x={piece.x + 16} y={piece.y + 28} fill="var(--encre)" fontSize="16">{nom(piece.id)}</text>
            <text x={piece.x + 16} y={piece.y + 52} fill="var(--muted)" fontSize="14">{detail}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function Legende({ couche }: { couche: Couche }) {
  const textes: Record<Couche, string> = {
    thermique: "La teinte n'apparaît que si une température est mesurée dans la pièce. Sans sonde, le fond reste neutre.",
    energie: "La valeur est la somme des puissances déclarées dans la pièce, en watts.",
    occupation: "Un nom n'apparaît que si la probabilité de présence atteint 45 %. En dessous, la pièce reste non détectée ou incertaine.",
    securite: "Calme signifie aucune fuite ni fumée signalée dans la pièce.",
    iot: "Joints compte les équipements qui répondent. Muet signifie que la dernière télémesure les marque injoignables.",
  };
  return <p className="legende">{textes[couche]}</p>;
}
