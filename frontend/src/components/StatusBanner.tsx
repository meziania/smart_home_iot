export function StatusBanner({ ton = "info", titre, texte }: { ton?: "info" | "ok" | "warn" | "danger"; titre?: string; texte: string }) {
  return (
    <p className={`annonce ${ton}`} role={ton === "danger" ? "alert" : "status"}>
      {titre && <strong>{titre}. </strong>}
      {texte}
    </p>
  );
}
