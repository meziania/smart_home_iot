import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Etat, Scenario } from "../types";
import { calculerFutur } from "../api";
import { ForecastChart } from "../components/ForecastChart";

export function FutureLab({ etat, piece, onPiece }: { etat: Etat; piece: string; onPiece: (id: string) => void }) {
  const [consigne, setConsigne] = useState(21);
  const [lave, setLave] = useState(false);
  const [delta, setDelta] = useState(0);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const courant = scenarios[0];
  const perime = courant != null && (courant.zone !== piece || courant.consigne !== consigne || courant.delta !== delta || courant.lave !== lave);
  const essayer = async () => {
    if (occupe) return;
    setOccupe(true);
    setErreur("");
    try {
      const resultat = await calculerFutur({ zone_id: piece, consigne, lave, delta_exterieur: delta });
      setScenarios((liste) => [{ id: crypto.randomUUID(), zone: piece, consigne, delta, lave, resultat }, ...liste].slice(0, 4));
    } catch (exc) {
      setErreur(exc instanceof Error ? exc.message : "Le calcul a échoué.");
    } finally {
      setOccupe(false);
    }
  };
  const barres = Object.entries(courant?.resultat.par_appareil ?? {}).map(([id, kwh]) => ({
    nom: etat.equipements.find((item) => item.id === id)?.nom ?? id,
    kwh,
  }));
  return (
    <section className="page">
      <h1>Future Lab</h1>
      <p className="annonce warn">Mode expérimental. Aucune commande MQTT n'est envoyée. Le résultat décrit une consommation future simulée, distincte des kilowattheures déjà comptés.</p>
      <div className="deux">
        <article className="carte">
          <h2>Configuration</h2>
          <div className="puces">
            {etat.zones.map((zone) => (
              <button key={zone.id} type="button" className={piece === zone.id ? "action" : "second"} onClick={() => onPiece(zone.id)}>{zone.nom}</button>
            ))}
          </div>
          <p>Consigne de la pièce</p>
          <div className="puces">
            {[19, 20, 21, 22, 23].map((valeur) => (
              <button key={valeur} type="button" className={consigne === valeur ? "action" : "second"} onClick={() => setConsigne(valeur)}>{valeur} °C</button>
            ))}
          </div>
          <label><input type="checkbox" checked={lave} onChange={(event) => setLave(event.target.checked)} /> Inclure un cycle du lave-vaisselle s'il est déjà allumé</label>
          <label>Variation météo {delta > 0 ? `+${delta}` : delta} °C
            <input type="range" min={-4} max={4} step={1} value={delta} aria-label="Variation météo" onChange={(event) => setDelta(Number(event.target.value))} />
          </label>
          <button type="button" className="action" disabled={occupe} onClick={essayer}>{occupe ? "Calcul…" : "Calculer ce futur"}</button>
          {erreur && <p className="danger" role="alert">{erreur}</p>}
        </article>
        <article className="carte">
          <h2>Résultat</h2>
          {!courant && <p className="muted">Aucun scénario calculé dans cette session.</p>}
          {courant && perime && <p className="warn">Les réglages ont changé. Le résultat affiché doit être recalculé.</p>}
          {courant && (
            <>
              <p>Déjà compté aujourd'hui : {etat.prevision.deja_kwh ?? etat.maison.deja_kwh ?? "inconnu"} kWh. Consommation future estimée : {courant.resultat.kwh} kWh.</p>
              <p>Marge sur le budget restant : {courant.resultat.marge_kwh} kWh. Extérieur utilisé : {courant.resultat.exterieur_c} °C.</p>
              <p>{courant.resultat.respecte_budget ? "Ce scénario reste dans le budget restant." : "Ce scénario dépasse le budget restant."}</p>
              <p className="muted">Inconfort {courant.resultat.inconfort_ch ?? "inconnu"} °C·h. MQTT : {courant.resultat.mqtt ? "une commande serait partie" : "aucune commande"}.</p>
              {barres.length > 0 && (
                <div className="graphique">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barres}>
                      <CartesianGrid stroke="var(--ligne)" />
                      <XAxis dataKey="nom" tick={{ fontSize: 11, fill: "var(--muted)" }} interval={0} />
                      <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} />
                      <Tooltip />
                      <Bar dataKey="kwh" name="kWh futurs" fill="#39BBA5" radius={4} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              {courant.resultat.courbe && (
                <ForecastChart points={courant.resultat.courbe} titre="Trajectoire simulée" note={courant.resultat.portee || "Température du salon et kWh cumulés sur l'horizon simulé."} />
              )}
            </>
          )}
        </article>
      </div>
      {scenarios.length > 1 && (
        <div className="comparer">
          {scenarios.map((scenario) => (
            <article key={scenario.id} className="carte">
              <h2>{etat.zones.find((zone) => zone.id === scenario.zone)?.nom} · {scenario.consigne} °C</h2>
              <p>{scenario.resultat.kwh} kWh futurs · marge {scenario.resultat.marge_kwh}</p>
              <p className="muted">Météo {scenario.delta > 0 ? `+${scenario.delta}` : scenario.delta} °C · lave-vaisselle {scenario.lave ? "inclus" : "exclu"}.</p>
            </article>
          ))}
          <p className="muted">Ces cartes se comparent directement seulement lorsqu'elles partagent la même pièce et la même variation météo.</p>
        </div>
      )}
    </section>
  );
}
