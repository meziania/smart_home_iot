import { useEffect, useRef, type FormEvent } from "react";
import { CalendarClock, CircleHelp, MessageCircle, Mic, Send, Thermometer, Volume2, VolumeX, Zap, type LucideIcon } from "lucide-react";
import type { Agir, Bulle, Etat, Humeur, Prevision } from "../types";
import { GROUPES_SUGGESTIONS, estSimulation, libelleGenre } from "../format";
import { DecisionCard } from "../components/DecisionCard";
import { NuraSymbol } from "../components/NuraSymbol";

const ICONES: Record<string, LucideIcon> = { Confort: Thermometer, Énergie: Zap, Anticipation: CalendarClock, Compréhension: CircleHelp };

function CartePrevision({ prevision }: { prevision: Prevision }) {
  const reste = prevision.budget_kwh - prevision.energie_jour_kwh;
  return (
    <div className="kpis">
      <div className="kpi"><span>Consommation aujourd'hui</span><strong>{prevision.deja_kwh ?? "inconnue"}{prevision.deja_kwh != null ? " kWh" : ""}</strong></div>
      <div className="kpi"><span>Deux prochaines heures</span><strong>+{prevision.energie_kwh_2h} kWh</strong></div>
      <div className={`kpi ${prevision.depasse ? "danger" : ""}`}><span>Total projeté dans 2 h</span><strong>{prevision.energie_jour_kwh} kWh</strong></div>
      <div className={`kpi ${reste < 0 ? "danger" : ""}`}><span>Budget restant après 2 h</span><strong>{reste.toFixed(1)} kWh sur {prevision.budget_kwh}</strong></div>
      <p className="muted petit">Météo {prevision.meteo.source}, {prevision.meteo.exterieur_c} °C. Prévision calculée, pas une mesure.</p>
    </div>
  );
}

export function Assistant({
  bulles, texte, occupe, bloque, humeur, voix, etat, onTexte, onParler, onEcouter, onLire, lire, onAgir,
}: {
  bulles: Bulle[];
  texte: string;
  occupe: boolean;
  bloque: boolean;
  humeur: Humeur;
  voix: string;
  lire: boolean;
  etat: Etat;
  onTexte: (valeur: string) => void;
  onParler: (event?: FormEvent) => void;
  onEcouter: () => void;
  onLire: () => void;
  onAgir: Agir;
}) {
  const fin = useRef<HTMLDivElement>(null);
  const saisie = useRef<HTMLInputElement>(null);
  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [bulles.length, occupe]);
  const choisir = (phrase: string) => { onTexte(phrase); saisie.current?.focus(); };
  return (
    <section className="page assistant">
      <h1>Assistant</h1>
      <p className="muted">Une question explique. « Combien » prévoit. « Et si » simule sans toucher aux équipements. Une intention suit le niveau d'autonomie choisi.</p>
      <div className="conversation" aria-live="polite">
        {!bulles.length && (
          <div className="accueil-assistant">
            <NuraSymbol humeur={humeur} grand />
            <h2>Bonjour, que souhaitez-vous pour la maison ?</h2>
            <p className="muted">Dites un objectif, posez une question ou partez d'une suggestion.</p>
            <div className="suggestions">
              {GROUPES_SUGGESTIONS.flatMap((groupe) => {
                const Icone = ICONES[groupe.titre] ?? MessageCircle;
                return groupe.phrases.map((phrase) => (
                  <button key={phrase.texte} type="button" className="suggestion" onClick={() => choisir(phrase.texte)}>
                    <Icone size={16} aria-hidden="true" />
                    <span>{phrase.texte}<small>{groupe.titre} · {libelleGenre(phrase.genre)}</small></span>
                  </button>
                ));
              })}
            </div>
          </div>
        )}
        {bulles.map((bulle, index) => {
          const instantane = bulle.plan;
          const vivant = instantane && !estSimulation(instantane) ? etat.plans.find((plan) => plan.id === instantane.id) : undefined;
          const plan = vivant ?? instantane;
          return (
            <article key={index} className={`carte bulle ${bulle.role === "moi" ? "moi" : ""} ${bulle.genre === "erreur" ? "echec" : ""}`}>
              {bulle.genre && <span className={`pilule ${bulle.genre === "erreur" ? "danger" : ""}`}>{libelleGenre(bulle.genre)}</span>}
              <p>{bulle.texte}</p>
              {bulle.genre === "prevision" && bulle.prevision && <CartePrevision prevision={bulle.prevision} />}
              {plan && (
                <DecisionCard
                  plan={plan}
                  occupants={etat.occupants}
                  equipements={etat.equipements}
                  occupe={bloque}
                  figee={!vivant}
                  onAccepter={() => onAgir(`/api/plans/${plan.id}/appliquer`, "POST", undefined, "Plan accepté. Les commandes ont été envoyées. Leur réception par les équipements n'est pas confirmée.")}
                  onRefuser={() => onAgir(`/api/plans/${plan.id}/annuler`, "POST", undefined, "Plan refusé. Aucune commande n'est partie.")}
                  onAnnuler={() => onAgir(`/api/plans/${plan.id}/annuler`, "POST", undefined, plan.statut === "en_cours" ? "Plan annulé. Les actions inverses ont été envoyées. Leur réception n'est pas confirmée." : "Arbitrage annulé. Aucune commande supplémentaire n'est envoyée.")}
                  onArbitrage={(choix) => onAgir(`/api/plans/${plan.id}/arbitrage`, "POST", { choix }, "Arbitrage enregistré.")}
                />
              )}
            </article>
          );
        })}
        {occupe && <p className="muted" role="status">NURA prépare une réponse…</p>}
        <div ref={fin} />
      </div>
      <form className="bas-conversation" onSubmit={onParler}>
        <input ref={saisie} aria-label="Message à NURA" value={texte} onChange={(event) => onTexte(event.target.value)} placeholder="Je rentre à 18 h. Prépare le salon." />
        <div className="boutons-saisie">
          <button type="button" className="second" aria-pressed={voix === "écoute"} onClick={onEcouter} disabled={bloque}>
            <Mic size={16} aria-hidden="true" /> {voix === "écoute" ? "Écoute…" : "Voix"}
          </button>
          <button type="button" className="second" aria-pressed={lire} title={lire ? "Les réponses sont lues" : "Les réponses ne sont pas lues"} onClick={onLire}>
            {lire ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />} Lecture
          </button>
          <button className="action" type="submit" disabled={bloque || !texte.trim()}>
            <Send size={16} aria-hidden="true" /> Envoyer
          </button>
        </div>
      </form>
      <p className="muted petit">{voix === "absent" ? "Ce navigateur n'expose pas la reconnaissance vocale. Le micro n'est pas requis." : "La voix est optionnelle et fournie par le navigateur."}</p>
    </section>
  );
}
