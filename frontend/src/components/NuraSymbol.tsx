import type { Humeur } from "../types";

const COULEURS: Record<Humeur, string> = {
  calme: "#39BBA5",
  attente: "#39BBA5",
  arbitrage: "#D8A768",
  alerte: "#E07A68",
};

export function NuraSymbol({ humeur = "calme", grand = false }: { humeur?: Humeur; grand?: boolean }) {
  const couleur = COULEURS[humeur];
  return (
    <svg className={`symbole ${grand ? "grand" : ""} ${humeur}`} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="6" y="6" width="52" height="52" rx="16" fill="none" stroke={couleur} strokeWidth="2" />
      <path d="M18 36 L32 22 L46 36" fill="none" stroke={couleur} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M24 36 V46 H40 V36" fill="none" stroke={couleur} strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="32" cy="40" r="2.2" fill={couleur} />
    </svg>
  );
}
