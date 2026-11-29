import { useState, type FormEvent } from "react";
import { Bot, Hand, Lightbulb, ShieldCheck } from "lucide-react";
import type { Agir, Etat } from "../types";
import { pourcentage } from "../format";

const NIVEAUX = [
  { id: "manuel", nom: "Manuel", icone: Hand, texte: "Vous commandez les équipements. NURA n'envoie aucun plan de confort. La garde peut encore couper l'eau ou signaler une fumée." },
  { id: "conseiller", nom: "Conseiller", icone: Lightbulb, texte: "NURA compare et recommande. Elle n'exécute pas les plans de confort ni d'énergie." },
  { id: "copilote", nom: "Copilote", icone: ShieldCheck, texte: "NURA exécute les plans à faible risque. Elle demande confirmation pour un risque de budget ou un conflit." },
  { id: "autonome", nom: "Autonomie avancée", icone: Bot, texte: "NURA peut exécuter un plan seulement proposé pour manque de confiance, tant qu'il reste réalisable et sous le seuil de risque." },
] as const;

const POIDS = [
  ["poids_confort", "Confort"],
  ["poids_energie", "Énergie"],
  ["poids_calme", "Calme"],
] as const;

type Cle = (typeof POIDS)[number][0];
type Maison = Etat["maison"];

export function Settings({ etat, occupe, theme, onTheme, onAgir }: {
  etat: Etat;
  occupe: boolean;
  theme: string;
  onTheme: () => void;
  onAgir: Agir;
}) {
  const actuel = etat.autonomie || "copilote";
  const [budget, setBudget] = useState(String(etat.maison.budget_kwh));
  const [budgetMsg, setBudgetMsg] = useState<{ ton: string; texte: string } | null>(null);
  const [brouillon, setBrouillon] = useState<Record<Cle, number> | null>(null);
  const [poidsMsg, setPoidsMsg] = useState("");
  const valeurs = brouillon ?? { poids_confort: etat.maison.poids_confort, poids_energie: etat.maison.poids_energie, poids_calme: etat.maison.poids_calme };
  const nombre = Number(budget.replace(",", "."));
  const budgetValide = budget.trim() !== "" && Number.isFinite(nombre) && nombre > 0 && nombre <= 100;

  const appliquerBudget = async (event: FormEvent) => {
    event.preventDefault();
    if (!budgetValide) { setBudgetMsg({ ton: "danger", texte: "Entrez un nombre de kWh strictement positif, au plus 100." }); return; }
    const maison = await onAgir("/api/contraintes", "PUT", { budget_kwh: nombre }) as Maison | null;
    if (maison) {
      setBudget(String(maison.budget_kwh));
      setBudgetMsg({ ton: "ok", texte: `Budget retenu par le service : ${maison.budget_kwh} kWh par jour. Les prochains plans l'utiliseront.` });
    } else {
      setBudgetMsg({ ton: "danger", texte: "Le budget n'a pas été modifié." });
    }
  };

  const appliquerPoids = async () => {
    if (!brouillon) return;
    const maison = await onAgir("/api/contraintes", "PUT", brouillon) as Maison | null;
    if (maison) {
      setBrouillon(null);
      setPoidsMsg(`Retenu : confort ${pourcentage(maison.poids_confort)}, énergie ${pourcentage(maison.poids_energie)}, calme ${pourcentage(maison.poids_calme)}.`);
    } else {
      setPoidsMsg("Les priorités n'ont pas été modifiées.");
    }
  };

  return (
    <section className="page">
      <h1>Réglages</h1>
      <h2>Autonomie</h2>
      <div className="niveaux" role="radiogroup" aria-label="Niveau d'autonomie">
        {NIVEAUX.map(({ id, nom, icone: Icone, texte }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={actuel === id}
            className={`carte choix niveau ${actuel === id ? "actif" : ""}`}
            disabled={occupe}
            onClick={() => { if (actuel !== id) onAgir("/api/autonomie", "POST", { niveau: id }, `Niveau d'autonomie : ${nom}.`); }}
          >
            <Icone size={22} aria-hidden="true" />
            <span className="texte-niveau">
              <strong>{nom} {id === "copilote" && <span className="pilule ok">Mode recommandé</span>} {actuel === id && <span className="pilule">Actif</span>}</strong>
              <span>{texte}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="muted">La garde fuite et fumée reste active dans tous les modes. Heures calmes {etat.maison.heures_calmes}.</p>
      <div className="deux">
        <form className="carte" onSubmit={appliquerBudget}>
          <h2>Budget énergétique du jour</h2>
          <label>Budget en kWh
            <input type="number" inputMode="decimal" min={0.1} max={100} step={0.1} value={budget} aria-invalid={!budgetValide} onChange={(event) => { setBudget(event.target.value); setBudgetMsg(null); }} />
          </label>
          <p className="muted petit">Actuel : {etat.maison.budget_kwh} kWh · déjà compté {etat.prevision.deja_kwh ?? etat.maison.deja_kwh ?? "inconnu"} kWh.</p>
          <button type="submit" className="action" disabled={occupe || !budgetValide || nombre === etat.maison.budget_kwh}>Appliquer le budget</button>
          {budgetMsg && <p className={budgetMsg.ton} role={budgetMsg.ton === "danger" ? "alert" : "status"}>{budgetMsg.texte}</p>}
        </form>
        <article className="carte">
          <h2>Priorités du foyer</h2>
          {POIDS.map(([cle, nom]) => (
            <label key={cle}>{nom} {pourcentage(valeurs[cle] ?? 0)}
              <input type="range" min={0.12} max={0.7} step={0.01} value={valeurs[cle] ?? 0} aria-label={`Poids ${nom}`} disabled={occupe}
                onChange={(event) => { setPoidsMsg(""); setBrouillon({ ...valeurs, [cle]: Number(event.target.value) }); }} />
            </label>
          ))}
          <div className="puces">
            <button type="button" className="action" disabled={occupe || !brouillon} onClick={appliquerPoids}>Appliquer les priorités</button>
            {brouillon && <button type="button" className="second" onClick={() => setBrouillon(null)}>Annuler</button>}
          </div>
          {brouillon && <p className="warn petit">Brouillon non envoyé.</p>}
          {poidsMsg && <p className="petit" role="status">{poidsMsg}</p>}
          <p className="muted petit">Ces poids servent aux prochains plans. Ils ne commandent aucun appareil.</p>
        </article>
      </div>
      <article className="carte">
        <h2>Apparence</h2>
        <button type="button" className="second" onClick={onTheme}>{theme === "clair" ? "Passer au thème sombre" : "Passer au thème clair"}</button>
      </article>
    </section>
  );
}
