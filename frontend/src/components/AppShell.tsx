import type { ReactNode } from "react";
import { Brain, FlaskConical, Home, LayoutDashboard, MessageCircle, Settings, Activity } from "lucide-react";
import type { Espace, Humeur, Vue } from "../types";
import { NuraSymbol } from "./NuraSymbol";

const RESIDENT: { id: Vue; nom: string; icone: typeof Home }[] = [
  { id: "accueil", nom: "Accueil", icone: LayoutDashboard },
  { id: "assistant", nom: "Assistant", icone: MessageCircle },
  { id: "jumeau", nom: "Ma maison", icone: Home },
  { id: "futurs", nom: "Future Lab", icone: FlaskConical },
  { id: "decisions", nom: "Décisions", icone: Brain },
  { id: "memoire", nom: "Mémoire", icone: Brain },
  { id: "reglages", nom: "Réglages", icone: Settings },
];

const INGENIEUR: { id: Vue; nom: string; icone: typeof Home }[] = [
  { id: "sante", nom: "Supervision", icone: Activity },
  { id: "jumeau", nom: "Ma maison", icone: Home },
  { id: "decisions", nom: "Décisions", icone: Brain },
];

export function AppShell({
  espace, vue, humeur, onVue, onEspace,   offline, autonomie, attente, sourceMaison, horloge, plus, onPlus, children,
}: {
  espace: Espace;
  vue: Vue;
  humeur: Humeur;
  onVue: (vue: Vue) => void;
  onEspace: () => void;
  offline: boolean;
  autonomie: string;
  attente: number;
  sourceMaison: string;
  horloge: string;
  plus: boolean;
  onPlus: () => void;
  children: ReactNode;
}) {
  const liens = espace === "resident" ? RESIDENT : INGENIEUR;
  const mobile = [
    { id: "accueil" as Vue, nom: "Accueil", icone: LayoutDashboard },
    { id: "assistant" as Vue, nom: "Assistant", icone: MessageCircle },
    { id: "jumeau" as Vue, nom: "Ma maison", icone: Home },
    { id: "futurs" as Vue, nom: "Futurs", icone: FlaskConical },
  ];
  return (
    <div className="coquille">
      <aside className="sidebar">
        <div className="marque">
          <NuraSymbol humeur={humeur} />
          <div>
            <strong>NURA</strong>
            <span>Collaborez avec elle.</span>
          </div>
        </div>
        <nav className="nav-liste" aria-label="Navigation principale">
          {liens.map((lien) => {
            const Icone = lien.icone;
            return (
              <button key={lien.id} type="button" className={vue === lien.id ? "actif" : ""} onClick={() => onVue(lien.id)}>
                <Icone size={18} /> {lien.nom}
              </button>
            );
          })}
        </nav>
        <button type="button" className="second espace-bouton" onClick={onEspace}>
          {espace === "resident" ? "Espace ingénieur" : "Espace résident"}
        </button>
      </aside>
      <div className="contenu">
        <header className="entete">
          <p className="muted">Ne contrôlez plus votre maison. Collaborez avec elle.</p>
          <div className="puces-etat">
            <span className={`pilule ${offline ? "danger" : "ok"}`}>{offline ? "Hors ligne" : "Connecté"}</span>
            <span className="pilule">{sourceMaison}</span>
            <span className="pilule">{autonomie}</span>
            <span className={`pilule ${attente ? "warn" : ""}`}>{attente ? `${attente} en attente` : "Rien en attente"}</span>
            <span className="pilule">{horloge}</span>
          </div>
        </header>
        {children}
      </div>
      <nav className="nav-mobile" aria-label="Navigation mobile">
        {mobile.map((lien) => {
          const Icone = lien.icone;
          return (
            <button key={lien.id} type="button" className={vue === lien.id ? "actif" : ""} onClick={() => { if (plus) onPlus(); onVue(lien.id); }}>
              <Icone size={18} /> {lien.nom}
            </button>
          );
        })}
        <button type="button" className={plus ? "actif" : ""} onClick={onPlus} aria-expanded={plus}>Plus</button>
      </nav>
      <div className={`plus ${plus ? "ouvert" : ""}`}>
        {["decisions", "memoire", "reglages", "sante"].map((id) => (
          <button key={id} type="button" className="second" onClick={() => { onVue(id as Vue); onPlus(); }}>
            {id === "decisions" ? "Décisions" : id === "memoire" ? "Mémoire" : id === "reglages" ? "Réglages" : "Supervision"}
          </button>
        ))}
        <button type="button" className="second" onClick={() => { onEspace(); onPlus(); }}>
          {espace === "resident" ? "Espace ingénieur" : "Espace résident"}
        </button>
      </div>
    </div>
  );
}
