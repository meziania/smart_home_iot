export function StatusBanner({ ton = "info", titre, texte }: { ton?: "info" | "warn" | "danger"; titre?: string; texte: string }) {
  return (
    <p className={`annonce ${ton === "danger" ? "danger" : ""} ${ton === "warn" ? "warn" : ""}`} role={ton === "danger" ? "alert" : "status"}>
      {titre && <strong>{titre}. </strong>}
      {texte}
    </p>
  );
}
