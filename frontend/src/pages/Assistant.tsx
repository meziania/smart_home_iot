import { useEffect, useRef, type FormEvent } from "react";
import { Mic, Send, Volume2, VolumeX } from "lucide-react";
import type { Agir, Bulle, Etat, Humeur, Prevision } from "../types";
import { GROUPES_SUGGESTIONS, estSimulation, libelleGenre } from "../format";
import { DecisionCard } from "../components/DecisionCard";
import { NuraSymbol } from "../components/NuraSymbol";

function CartePrevision({ prevision }: { prevision: Prevision }) {
  const reste = prevision.budget_kwh - prevision.energie_jour_kwh;
  return (
    <div className="kpis">
      <div className="kpi"><span>Déjà compté</span><strong>{prevision.deja_kwh ?? "inconnu"}{prevision.deja_kwh != null ? " kWh" : ""}</strong></div>
      <div className="kpi"><span>Deux prochaines heures</span><strong>+{prevision.energie_kwh_2h} kWh</strong></div>
      <div className={`kpi ${prevision.depasse ? "danger" : ""}`}><span>Journée prévue</span><strong>{prevision.energie_jour_kwh} kWh</strong></div>
      <div className={`kpi ${reste < 0 ? "danger" : ""}`}><span>Budget</span><strong>{prevision.budget_kwh} kWh · marge {reste.toFixed(1)}</strong></div>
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
    <section className="page">
      <h1>Assistant</h1>
      <p className="muted">Une question explique. « Combien » prévoit. « Et si » simule sans MQTT. Une intention suit le niveau d'autonomie.</p>
      <div className="conversation" aria-live="polite">
        {!bulles.length && (
          <div className="accueil-assistant">
            <NuraSymbol humeur={humeur} grand />
            <p>Dites un objectif que la maison peut traiter, ou partez d'une suggestion.</p>
            <div className="groupes">
              {GROUPES_SUGGESTIONS.map((groupe) => (
                <article key={groupe.titre} className="carte groupe">
                  <h2>{groupe.titre}</h2>
                  <p className="muted petit">{groupe.texte}</p>
                  <div className="puces">
                    {groupe.phrases.map((phrase) => (
                      <button key={phrase.texte} type="button" className="second" onClick={() => choisir(phrase.texte)} title={libelleGenre(phrase.genre)}>
                        {phrase.texte}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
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
                  onAccepter={() => onAgir(`/api/plans/${plan.id}/appliquer`, "POST", undefined, "Plan accepté. Les commandes sont parties sur MQTT.")}
                  onRefuser={() => onAgir(`/api/plans/${plan.id}/annuler`, "POST", undefined, "Plan refusé. Aucune commande n'est partie.")}
                  onAnnuler={() => onAgir(`/api/plans/${plan.id}/annuler`, "POST", undefined, plan.statut === "en_cours" ? "Plan annulé. Les actions inverses ont été envoyées." : "Arbitrage annulé.")}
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
