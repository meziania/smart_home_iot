import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Point } from "../types";

function duree(minute: number) {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return h ? `${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}` : `${m} min`;
}

const AXE = { fontSize: 11, fill: "var(--muted)" };
const BULLE = { background: "var(--surface)", border: "1px solid var(--ligne)", borderRadius: 10, color: "var(--encre)" };

export function ForecastChart({ points, titre, note, temperature = "Température du salon" }: { points: Point[]; titre: string; note: string; temperature?: string }) {
  if (!points.length) return <p className="muted">Aucune courbe calculée.</p>;
  const horizon = points[points.length - 1].minute;
  const graphique = (cle: "temperature" | "kwh", nom: string, unite: string, couleur: string) => (
    <div className="graphique">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 6, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--ligne)" />
          <XAxis dataKey="minute" tickFormatter={duree} tick={AXE} />
          <YAxis tick={AXE} width={52} unit={unite} domain={cle === "temperature" ? ["auto", "auto"] : [0, "auto"]} />
          <Tooltip contentStyle={BULLE} labelFormatter={(valeur) => `Dans ${duree(Number(valeur))}`} formatter={(valeur) => [`${valeur}${unite}`, nom]} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line dataKey={cle} name={`${nom} (${unite.trim()})`} stroke={couleur} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
  return (
    <figure className="courbes">
      <figcaption>
        <strong>{titre}</strong>
        <p className="muted petit">{note} Horizon : {duree(horizon)}.</p>
      </figcaption>
      {graphique("temperature", temperature, " °C", "#39BBA5")}
      {graphique("kwh", "Énergie cumulée de la maison", " kWh", "#D8A768")}
    </figure>
  );
}
