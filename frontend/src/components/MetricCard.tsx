export function MetricCard({ label, valeur, detail, ratio }: { label: string; valeur: string; detail?: string; ratio?: number }) {
  return (
    <article className="carte metrique">
      <span>{label}</span>
      <strong>{valeur}</strong>
      {detail && <span>{detail}</span>}
      {ratio != null && <div className="jauge" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, ratio))}%` }} /></div>}
    </article>
  );
}
