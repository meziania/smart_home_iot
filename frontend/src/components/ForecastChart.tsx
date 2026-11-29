import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Point } from "../types";

export function ForecastChart({ points, titre, note }: { points: Point[]; titre: string; note: string }) {
  if (!points.length) return <p className="muted">Aucune courbe calculée.</p>;
  return (
    <figure>
      <figcaption>
        <strong>{titre}</strong>
        <p className="muted">{note}</p>
      </figcaption>
      <div className="graphique">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points}>
            <CartesianGrid stroke="var(--ligne)" />
            <XAxis dataKey="minute" unit=" min" tick={{ fontSize: 11, fill: "var(--muted)" }} />
            <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} />
            <Tooltip />
            <Line dataKey="temperature" name="°C salon" stroke="#39BBA5" dot={false} />
            <Line dataKey="kwh" name="kWh cumulés" stroke="#D8A768" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
