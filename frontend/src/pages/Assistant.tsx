import type { FormEvent } from "react";
import { Mic } from "lucide-react";
import type { Bulle, Etat } from "../types";
import { SUGGESTIONS, libelleGenre } from "../format";
import { DecisionCard } from "../components/DecisionCard";
import { NuraSymbol } from "../components/NuraSymbol";
import type { Humeur } from "../types";

export function Assistant({
  bulles, texte, occupe, humeur, voix, etat, onTexte, onParler, onEcouter, onLire, lire, onDecision,
}: {
  bulles: Bulle[];
  texte: string;
  occupe: boolean;
  humeur: Humeur;
  voix: string;
  lire: boolean;
  etat: Etat;
  onTexte: (valeur: string) => void;
  onParler: (event?: FormEvent) => void;
  onEcouter: () => void;
  onLire: () => void;
  onDecision: (chemin: string, methode: string, corps?: unknown) => void;
}) {
  return (
    <section className="page">
      <h1>Assistant</h1>
      <p className="muted">Une question explique. « Combien » prévoit. « Et si » simule sans MQTT. Une intention suit le niveau d'autonomie. L'analyseur reconnaît le retour, l'absence, le sommeil, la soirée, l'économie et le confort.</p>
      <div className="conversation">
        {!bulles.length && (
          <div className="accueil-assistant">
            <NuraSymbol humeur={humeur} grand />
            <p>Dites un objectif que la maison peut traiter.</p>
            <div className="puces">
              {SUGGESTIONS.map((suggestion) => (
                <button key={suggestion.texte} type="button" className="second" onClick={() => onTexte(suggestion.texte)}>
                  {libelleGenre(suggestion.genre)} · {suggestion.texte}
                </button>
              ))}
            </div>
          </div>
        )}
        {bulles.map((bulle, index) => (
          <article key={index} className={`carte bulle ${bulle.role === "moi" ? "moi" : ""}`}>
            {bulle.genre && <span className="pilule">{libelleGenre(bulle.genre)}</span>}
            <p>{bulle.texte}</p>
            {bulle.genre === "prevision" && bulle.prevision && (
              <p>Déjà compté {bulle.prevision.deja_kwh ?? "inconnu"} kWh · prévision 2 h {bulle.prevision.energie_kwh_2h} kWh · journée {bulle.prevision.energie_jour_kwh} kWh · budget {bulle.prevision.budget_kwh} kWh.</p>
            )}
            {bulle.plan && (
              <DecisionCard
                plan={bulle.plan}
                occupants={etat.occupants}
                occupe={occupe}
                simulation={bulle.genre === "simulation" || bulle.plan.source === "simulation"}
                onAccepter={() => onDecision(`/api/plans/${bulle.plan?.id}/appliquer`, "POST")}
                onRefuser={() => onDecision(`/api/plans/${bulle.plan?.id}/annuler`, "POST")}
                onAnnuler={() => onDecision(`/api/plans/${bulle.plan?.id}/annuler`, "POST")}
                onArbitrage={(choix) => onDecision(`/api/plans/${bulle.plan?.id}/arbitrage`, "POST", { choix })}
              />
            )}
          </article>
        ))}
        {occupe && <p className="muted">NURA prépare une réponse…</p>}
      </div>
      <form className="bas-conversation" onSubmit={onParler}>
        <input aria-label="Message à NURA" value={texte} onChange={(event) => onTexte(event.target.value)} placeholder="Je rentre à 18 h. Prépare le salon et respecte mon budget." />
        <button type="button" className="second" aria-pressed={voix === "écoute"} onClick={onEcouter} disabled={occupe}>
          <Mic size={16} /> {voix === "écoute" ? "Écoute…" : "Voix"}
        </button>
        <button type="button" className="second" aria-pressed={lire} onClick={onLire}>Lecture {lire ? "oui" : "non"}</button>
        <button className="action" type="submit" disabled={occupe || !texte.trim()}>Envoyer</button>
      </form>
      <p className="muted">{voix === "absent" ? "Ce navigateur n'expose pas la reconnaissance vocale. Le micro n'est pas requis." : "La voix est optionnelle et fournie par le navigateur."} {lire ? "Les réponses sont lues." : "Les réponses ne sont pas lues."}</p>
    </section>
  );
}
