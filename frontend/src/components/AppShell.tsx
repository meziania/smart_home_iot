import type { ReactNode } from "react";
import { Activity, Brain, ClipboardCheck, FlaskConical, Home, LayoutDashboard, MessageCircle, MoreHorizontal, Settings, User, Wrench } from "lucide-react";
import type { Espace, Humeur, Lien, Vue } from "../types";
import { NuraSymbol } from "./NuraSymbol";

type Entree = { id: Vue; nom: string; icone: typeof Home };

const RESIDENT: Entree[] = [
  { id: "accueil", nom: "Accueil", icone: LayoutDashboard },
  { id: "assistant", nom: "Assistant", icone: MessageCircle },
  { id: "jumeau", nom: "Ma maison", icone: Home },
  { id: "futurs", nom: "Future Lab", icone: FlaskConical },
  { id: "decisions", nom: "Décisions", icone: ClipboardCheck },
  { id: "memoire", nom: "Mémoire", icone: Brain },
  { id: "reglages", nom: "Réglages", icone: Settings },
];

const INGENIEUR: Entree[] = [
  { id: "sante", nom: "Supervision", icone: Activity },
  { id: "jumeau", nom: "Ma maison", icone: Home },
  { id: "decisions", nom: "Décisions", icone: ClipboardCheck },
];

const MOBILE_RESIDENT: Entree[] = [
  { id: "accueil", nom: "Accueil", icone: LayoutDashboard },
  { id: "assistant", nom: "Assistant", icone: MessageCircle },
  { id: "jumeau", nom: "Maison", icone: Home },
  { id: "futurs", nom: "Futurs", icone: FlaskConical },
];

const PLUS_RESIDENT: Entree[] = [
  { id: "decisions", nom: "Décisions", icone: ClipboardCheck },
  { id: "memoire", nom: "Mémoire", icone: Brain },
  { id: "reglages", nom: "Réglages", icone: Settings },
];

const AUTONOMIE: Record<string, string> = {
  manuel: "Manuel",
  conseiller: "Conseiller",
  copilote: "Copilote",
  autonome: "Autonomie avancée",
};

export function AppShell({
  espace, vue, humeur, onVue, onEspace, lien, majLe, autonomie, attente, sourceMaison, horloge, plus, onPlus, children,
}: {
  espace: Espace;
  vue: Vue;
  humeur: Humeur;
  onVue: (vue: Vue) => void;
  onEspace: () => void;
  lien: Lien;
  majLe: string | null;
  autonomie: string;
  attente: number;
  sourceMaison: string;
  horloge: string;
  plus: boolean;
  onPlus: () => void;
  children: ReactNode;
}) {
  const liens = espace === "resident" ? RESIDENT : INGENIEUR;
  const mobile = espace === "resident" ? MOBILE_RESIDENT : INGENIEUR;
  const aller = (id: Vue) => { if (plus) onPlus(); onVue(id); };
  const connexion = lien === "connecte"
    ? { classe: "ok", texte: "Connecté" }
    : lien === "connexion"
      ? { classe: "", texte: "Connexion…" }
      : { classe: "danger", texte: majLe ? `Hors ligne · données de ${majLe}` : "Hors ligne" };
  return (
    <div className="coquille">
      <aside className="sidebar">
        <div className="marque">
          <NuraSymbol humeur={humeur} />
          <div>
            <strong>NURA</strong>
            <span>{espace === "resident" ? "Espace résident" : "Espace ingénieur"}</span>
          </div>
        </div>
        <nav className="nav-liste" aria-label="Navigation principale">
          {liens.map((entree) => {
            const Icone = entree.icone;
            return (
              <button key={entree.id} type="button" className={vue === entree.id ? "actif" : ""} aria-current={vue === entree.id ? "page" : undefined} onClick={() => onVue(entree.id)}>
                <Icone size={18} aria-hidden="true" /> {entree.nom}
              </button>
            );
          })}
        </nav>
        <button type="button" className="second espace-bouton" onClick={onEspace}>
          {espace === "resident" ? <><Wrench size={16} aria-hidden="true" /> Espace ingénieur</> : <><User size={16} aria-hidden="true" /> Retour à l'espace résident</>}
        </button>
      </aside>
      <div className="contenu">
        <header className="entete">
          <div className="marque marque-mobile">
            <NuraSymbol humeur={humeur} />
            <strong>NURA</strong>
          </div>
          <p className="muted slogan">Ne contrôlez plus votre maison. Collaborez avec elle.</p>
          <div className="puces-etat">
            <span className={`pilule ${connexion.classe}`} role="status">{connexion.texte}</span>
            <span className="pilule source">{sourceMaison}</span>
            <span className="pilule">{AUTONOMIE[autonomie] ?? autonomie}</span>
            <span className={`pilule ${attente ? "warn" : ""}`}>{attente ? `${attente} à décider` : "Rien à décider"}</span>
            <span className="pilule">{horloge}</span>
          </div>
        </header>
        {children}
      </div>
      <nav className="nav-mobile" aria-label="Navigation mobile">
        {mobile.map((entree) => {
          const Icone = entree.icone;
          return (
            <button key={entree.id} type="button" className={vue === entree.id ? "actif" : ""} aria-current={vue === entree.id ? "page" : undefined} onClick={() => aller(entree.id)}>
              <Icone size={18} aria-hidden="true" /> {entree.nom}
            </button>
          );
        })}
        {espace === "resident" ? (
          <button type="button" className={plus ? "actif" : ""} onClick={onPlus} aria-expanded={plus} aria-controls="menu-plus">
            <MoreHorizontal size={18} aria-hidden="true" /> Plus
          </button>
        ) : (
          <button type="button" onClick={onEspace}>
            <User size={18} aria-hidden="true" /> Résident
          </button>
        )}
      </nav>
      {espace === "resident" && (
        <div id="menu-plus" className={`plus ${plus ? "ouvert" : ""}`}>
          {PLUS_RESIDENT.map((entree) => {
            const Icone = entree.icone;
            return (
              <button key={entree.id} type="button" className={`second ${vue === entree.id ? "actif" : ""}`} onClick={() => aller(entree.id)}>
                <Icone size={16} aria-hidden="true" /> {entree.nom}
              </button>
            );
          })}
          <button type="button" className="second" onClick={onEspace}>
            <Wrench size={16} aria-hidden="true" /> Espace ingénieur
          </button>
        </div>
      )}
    </div>
  );
}
