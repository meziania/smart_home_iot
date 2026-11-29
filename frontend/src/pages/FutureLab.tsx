import { useRef, useState } from "react";
import { Thermometer, Wallet, Zap } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Depart, Etat, Scenario } from "../types";
import { RejetServeur, calculerFutur } from "../api";
import { consigneReglable, heure } from "../format";
import { ForecastChart } from "../components/ForecastChart";
import { MetricCard } from "../components/MetricCard";

const CIBLE_PAR_DEFAUT = 21;

function memes(a: number[], b: number[]) {
  return a.length === b.length && a.every((valeur, index) => Math.abs(valeur - b[index]) <= 0.2);
}

function differences(a: Depart | undefined, b: Depart | undefined) {
  if (!a || !b) return ["conditions de départ inconnues"];
  const ecarts: string[] = [];
  if (a.zone_id !== b.zone_id) ecarts.push("pièce");
  if (a.budget_kwh !== b.budget_kwh) ecarts.push("budget");
  if (a.deja_kwh !== b.deja_kwh) ecarts.push("kWh déjà comptés");
  if (a.reportables_allumes.join() !== b.reportables_allumes.join()) ecarts.push("appareils reportables allumés");
  if (!memes(Object.values(a.temperatures_zone), Object.values(b.temperatures_zone))) ecarts.push("température de départ");
  if (Math.abs(a.exterieur_base_c - b.exterieur_base_c) > 0.1) ecarts.push("météo de base");
  return ecarts;
}

function texteDepart(depart: Depart, nomEquipement: (id: string) => string) {
  const temperatures = Object.entries(depart.temperatures_zone);
  const air = temperatures.length
    ? temperatures.map(([id, valeur]) => `${nomEquipement(id)} ${valeur.toFixed(1)} °C`).join(", ")
    : "aucune sonde dans la pièce";
  const reportables = depart.reportables_allumes.length ? depart.reportables_allumes.join(", ") : "aucun";
  return `Horloge maison ${heure(depart.horloge)}. Budget ${depart.budget_kwh} kWh, déjà compté ${depart.deja_kwh} kWh, reste ${depart.reste_kwh} kWh. `
    + `Air : ${air}. Courbe partant de ${depart.temperature_courbe_c ?? "?"} °C (salon). `
    + `Météo ${depart.meteo_source} ${depart.exterieur_base_c} °C, variation ${depart.delta_exterieur > 0 ? "+" : ""}${depart.delta_exterieur} °C. `
    + `Cible ${depart.cible_c} °C. Reportables allumés : ${reportables}. ${depart.pas} pas de ${depart.pas_minutes} min.`;
}

export function FutureLab({ etat, piece, horsLigne, onPiece }: { etat: Etat; piece: string; horsLigne: boolean; onPiece: (id: string) => void }) {
  const [consigne, setConsigne] = useState(CIBLE_PAR_DEFAUT);
  const [lave, setLave] = useState(false);
  const [delta, setDelta] = useState(0);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const enVol = useRef(false);
  const reglable = consigneReglable(etat.equipements, piece);
  const laveAllume = etat.equipements.some((e) => e.deferrable && Number(e.etat.power || 0) >= 1);
  const laisser = laveAllume && lave;
  const courant = scenarios[0];
  const perime = courant != null && (courant.zone !== piece || (reglable && courant.consigne !== consigne) || courant.delta !== delta || courant.lave !== laisser);
  const nomZone = (id: string) => etat.zones.find((zone) => zone.id === id)?.nom ?? id;
  const nomEquipement = (id: string) => etat.equipements.find((e) => e.id === id)?.nom ?? id;

  const essayer = async () => {
    if (enVol.current || horsLigne) return;
    enVol.current = true;
    setOccupe(true);
    setErreur("");
    try {
      const resultat = await calculerFutur({ zone_id: piece, consigne: reglable ? consigne : CIBLE_PAR_DEFAUT, lave: laisser, delta_exterieur: delta });
      setScenarios((liste) => [{ id: crypto.randomUUID(), zone: piece, consigne: reglable ? consigne : null, delta, lave: laisser, resultat, calcule_le: new Date().toISOString() }, ...liste].slice(0, 4));
    } catch (exc) {
      setErreur(exc instanceof RejetServeur
        ? `Calcul refusé par le service : ${exc.message}`
        : "Calcul non reçu : la connexion a été perdue. Une simulation ne commande aucun appareil ; relancez le calcul une fois reconnecté.");
    } finally {
      enVol.current = false;
      setOccupe(false);
    }
  };

  const barres = Object.entries(courant?.resultat.par_appareil ?? {}).map(([id, kwh]) => ({ nom: nomEquipement(id), kwh }));
  const ecarts = courant ? [...new Set(scenarios.slice(1).flatMap((s) => differences(courant.resultat.depart, s.resultat.depart)))] : [];
  const depart = courant?.resultat.depart;

  return (
    <section className="page">
      <h1>Future Lab</h1>
      <p className="annonce warn">Mode expérimental. Horizon simulé de 24 h. Aucun équipement ne sera modifié. Le résultat décrit une consommation future simulée, distincte des kilowattheures déjà comptés.</p>
      <div className="deux">
        <article className="carte">
          <h2>Configuration</h2>
          <div className="puces" role="group" aria-label="Pièce">
            {etat.zones.map((zone) => (
              <button key={zone.id} type="button" className={piece === zone.id ? "action" : "second"} aria-pressed={piece === zone.id} onClick={() => onPiece(zone.id)}>{zone.nom}</button>
            ))}
          </div>
          <h3>Consigne de la pièce</h3>
          <div className="puces" role="group" aria-label="Consigne">
            {[19, 20, 21, 22, 23].map((valeur) => (
              <button key={valeur} type="button" className={reglable && consigne === valeur ? "action" : "second"} aria-pressed={reglable && consigne === valeur} disabled={!reglable} onClick={() => setConsigne(valeur)}>{valeur} °C</button>
            ))}
          </div>
          {!reglable && <p className="warn petit">Aucun équipement de {nomZone(piece)} ne règle une consigne. La simulation garde {CIBLE_PAR_DEFAUT} °C comme cible de confort, sans action thermique.</p>}
          <label className={`case ${laveAllume ? "" : "inactive"}`}><input type="checkbox" checked={laveAllume && lave} disabled={!laveAllume} onChange={(event) => setLave(event.target.checked)} /> Laisser tourner les appareils reportables</label>
          <p className="muted petit">{laveAllume ? "Un appareil reportable est allumé maintenant. Décoché, la simulation l'éteint." : "Option indisponible : aucun appareil reportable n'est allumé, elle ne changerait rien au résultat."}</p>
          <label>Variation météo {delta > 0 ? `+${delta}` : delta} °C
            <input type="range" min={-4} max={4} step={1} value={delta} aria-label="Variation météo" onChange={(event) => setDelta(Number(event.target.value))} />
          </label>
          <button type="button" className="action" disabled={occupe || horsLigne} onClick={essayer}>{occupe ? "Calcul…" : "Calculer ce futur"}</button>
          {horsLigne && <p className="warn petit">Hors ligne : le calcul demande le service local.</p>}
          {erreur && <p className="danger" role="alert">{erreur}</p>}
        </article>
        <article className="carte">
          <h2>Résultat</h2>
          {!courant && (
            <div className="explorer">
              <p className="muted">Choisissez une pièce et des réglages, puis lancez le calcul. Le simulateur déroule les 24 prochaines heures et montrera :</p>
              <div className="impacts">
                <div><Zap size={18} aria-hidden="true" /><strong>Énergie</strong><span className="muted petit">Les kWh futurs, au total et par appareil.</span></div>
                <div><Thermometer size={18} aria-hidden="true" /><strong>Confort</strong><span className="muted petit">L'écart à la cible, en degrés-heures, et la trajectoire de température.</span></div>
                <div><Wallet size={18} aria-hidden="true" /><strong>Budget</strong><span className="muted petit">La marge laissée sur le budget restant du jour.</span></div>
              </div>
              <p className="muted petit">Aucun scénario n'est encore calculé dans cette session. Aucun équipement ne sera modifié.</p>
            </div>
          )}
          {courant && perime && <p className="warn">Les réglages ont changé. Le résultat affiché correspond au scénario précédent.</p>}
          {courant && (
            <>
              <p className="muted petit">
                {nomZone(courant.zone)} · {courant.consigne == null ? "sans consigne réglable" : `consigne ${courant.consigne} °C`} · calculé à {heure(courant.calcule_le)} (heure réelle).
              </p>
              {depart
                ? <p className="muted petit"><strong>Conditions utilisées par le simulateur.</strong> {texteDepart(depart, nomEquipement)}</p>
                : <p className="warn petit">Le service n'a pas renvoyé ses conditions de départ. Redémarrez le backend pour les obtenir.</p>}
              <div className="metrics compact">
                <MetricCard label="kWh futurs (24 h)" valeur={`${courant.resultat.kwh} kWh`} />
                <MetricCard label="Marge sur le budget restant" valeur={`${courant.resultat.marge_kwh} kWh`} detail={courant.resultat.respecte_budget ? "Dans le budget" : "Dépasse le budget"} />
                <MetricCard label="Inconfort" valeur={courant.resultat.inconfort_ch == null ? "inconnu" : `${courant.resultat.inconfort_ch} °C·h`} />
                <MetricCard label="Extérieur utilisé" valeur={`${courant.resultat.exterieur_c} °C`} detail={depart ? `Météo de base ${depart.exterieur_base_c} °C (${depart.meteo_source})` : undefined} />
              </div>
              <p className={courant.resultat.mqtt ? "warn petit" : "muted petit"}>{courant.resultat.mqtt ? "Le service signale qu'une commande accompagnerait ce scénario." : "Aucun équipement ne sera modifié."}</p>
              {barres.length > 0 && (
                <figure>
                  <figcaption className="muted petit">kWh futurs par appareil sur 24 h simulées.</figcaption>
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
                </figure>
              )}
              {courant.resultat.courbe && (
                <ForecastChart points={courant.resultat.courbe} titre="Trajectoire simulée" note={courant.resultat.portee || "Température du salon et kWh cumulés sur l'horizon simulé."} />
              )}
            </>
          )}
        </article>
      </div>
      {scenarios.length > 1 && (
        <>
          <h2>Comparaison</h2>
          {ecarts.length > 0 && <p className="annonce warn">Conditions de départ différentes ({ecarts.join(", ")}). La comparaison directe n'est pas équitable.</p>}
          <div className="comparer">
            {scenarios.map((scenario, index) => {
              const d = scenario.resultat.depart;
              return (
                <article key={scenario.id} className={`carte ${index === 0 ? "choix actif" : ""}`}>
                  <h3>{nomZone(scenario.zone)} · {scenario.consigne == null ? "sans consigne" : `${scenario.consigne} °C`}</h3>
                  <p><strong>{scenario.resultat.kwh} kWh</strong> futurs · marge {scenario.resultat.marge_kwh} kWh</p>
                  <p className="muted petit">Inconfort {scenario.resultat.inconfort_ch ?? "inconnu"} °C·h · extérieur {scenario.resultat.exterieur_c} °C · reportables {scenario.lave ? "laissés" : "coupés si allumés"}.</p>
                  <p className="muted petit">{d ? `Horloge ${heure(d.horloge)} · départ ${d.deja_kwh} / ${d.budget_kwh} kWh · courbe à ${d.temperature_courbe_c ?? "?"} °C` : "Conditions de départ non renvoyées"}.</p>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
