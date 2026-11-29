import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Activity, Brain, FlaskConical, Home, MessageCircle, Mic, Settings } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import "./App.css";

const API = "http://127.0.0.1:8000";

type Equipement = {
  id: string; nom: string; zone_id: string; essential: boolean; deferrable: boolean; joignable: boolean;
  origine?: string;
  capacites: { nom: string; commandable: boolean }[];
  etat: Record<string, number>;
};
type Occupant = { id: string; nom: string; temperature_preferee: number; zone_id: string | null; present: boolean; probabilite: number };
type Plan = {
  id: string; cree_le: string; statut: string; source: string;
  intention: { type: string; texte_source: string } | null;
  actions: { equipement_id: string; equipement_nom?: string; capacite: string; valeur: number }[];
  trace: { raison: string; mesures: string } | null;
};
type Routine = { id: string; libelle: string; recurrence: string; confiance: number; statut: string; heure: number; minute: number };
type Point = { minute: number; temperature: number; kwh: number };
type Mesures = {
  courbe?: Point[];
  contrefactuel?: string;
  pareto?: { kwh: number; ecart: number; nom: string }[];
  incertitude_kwh?: number[];
  incertitude?: { probabilite_budget?: number };
  incompatible?: boolean;
  sequence?: { heure: number; consignes: Record<string, number> }[];
  temps_ms?: number;
  methode?: string;
  violation_budget_kwh?: number;
  kwh_24h?: number;
  ecart_c?: number;
};
type Etat = {
  clock: { iso: string; mode: string };
  maison: { budget_kwh: number; deja_kwh?: number; regle_arbitrage: string; heures_calmes: string; poids_confort: number; poids_energie: number; poids_calme: number };
  zones: { id: string; nom: string }[];
  occupants: Occupant[];
  equipements: Equipement[];
  plans: Plan[];
  routines: Routine[];
  prevision: {
    temperature_actuelle: number | null; temperature_estimee: number | null; energie_jour_kwh: number; budget_kwh: number;
    energie_kwh_2h: number; puissance_w: number; depasse: boolean; deja_kwh?: number;
    meteo: { exterieur_c: number; source: string };
    courbe: Point[];
    appareils: { nom: string; watts: number; kwh_2h: number; reportable: boolean }[];
    presents: string[];
    modele?: { source: string; rmse: number | null; points: number; a?: number; b?: number };
  };
  habitudes: { semaine: { confiance: number; message: string }; weekend: { confiance: number; message: string } };
  contraintes: { type: string }[];
  autonomie?: string;
  apprentissage?: boolean;
  diagnostic?: { equipement_id?: string; message: string }[];
  preferences?: { occupant_id: string; poids: { confort: number; energie: number }; comparaisons: number }[];
  identification?: Record<string, { a?: number; b?: number; source?: string }>;
};
type Vue = "accueil" | "assistant" | "jumeau" | "futurs" | "decisions" | "memoire" | "reglages" | "sante";
type Bulle = { role: "moi" | "nura"; texte: string };
type Futur = { kwh: number; marge_kwh: number; respecte_budget: boolean; inconfort_ch: number | null; exterieur_c: number; mqtt: boolean };

const NIVEAUX = [
  ["manuel", "Manuel", "Vous commandez. NURA n'envoie rien, sauf la garde."],
  ["conseiller", "Conseiller", "NURA compare et recommande. Elle n'exécute pas."],
  ["copilote", "Copilote", "NURA exécute les plans à faible risque et demande confirmation pour le reste."],
  ["autonome", "Autonomie avancée", "NURA exécute dans les limites. Un risque de budget ou un plan irréalisable reste en attente."],
] as const;

async function envoyer(chemin: string, methode: string, corps?: unknown) {
  const reponse = await fetch(`${API}${chemin}`, {
    method: methode,
    headers: corps ? { "Content-Type": "application/json" } : undefined,
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const data = await reponse.json().catch(() => ({}));
  if (!reponse.ok) throw new Error(typeof data.detail === "string" ? data.detail : "La requête a échoué.");
  return data;
}

function heure(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso.slice(11, 16) : date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function lireMesures(plan: Plan | undefined): Mesures | null {
  if (!plan?.trace?.mesures?.startsWith("{")) return null;
  try { return JSON.parse(plan.trace.mesures) as Mesures; }
  catch { return null; }
}

function temperature(equipements: Equipement[], zone: string) {
  const clim = equipements.find((e) => e.zone_id === zone && e.etat.temperature != null);
  return clim ? Number(clim.etat.temperature) : null;
}

function watts(equipements: Equipement[], zone: string) {
  return equipements.filter((e) => e.zone_id === zone).reduce((somme, e) => somme + Number(e.etat.power_w || 0), 0);
}

function ecouter(quand: (texte: string) => void) {
  const Fenetre = window as Window & { SpeechRecognition?: new () => Reco; webkitSpeechRecognition?: new () => Reco };
  const Ctor = Fenetre.SpeechRecognition || Fenetre.webkitSpeechRecognition;
  if (!Ctor) return false;
  const reco = new Ctor();
  reco.lang = "fr-FR";
  reco.onresult = (event) => quand(event.results[0][0].transcript);
  reco.start();
  return true;
}

type Reco = { lang: string; start: () => void; onresult: (event: { results: { 0: { 0: { transcript: string } } } }) => void };

export default function App() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [vue, setVue] = useState<Vue>("accueil");
  const [espace, setEspace] = useState<"resident" | "ingenieur">("resident");
  const [texte, setTexte] = useState("");
  const [bulles, setBulles] = useState<Bulle[]>([]);
  const [erreur, setErreur] = useState("");
  const [offline, setOffline] = useState(false);
  const [piece, setPiece] = useState("salon");
  const [couche, setCouche] = useState("thermique");
  const [consigne, setConsigne] = useState(21);
  const [lave, setLave] = useState(false);
  const [delta, setDelta] = useState(0);
  const [futur, setFutur] = useState<Futur | null>(null);
  const [voix, setVoix] = useState("");

  useEffect(() => {
    let socket: WebSocket | null = null;
    let arret = false;
    const charger = async () => {
      try {
        const photo = await envoyer("/api/etat", "GET");
        if (!arret) { setEtat(photo); setOffline(false); }
      } catch { if (!arret) setOffline(true); }
    };
    charger();
    const intervalle = window.setInterval(charger, 4000);
    const brancher = () => {
      socket = new WebSocket("ws://127.0.0.1:8000/ws");
      socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.etat) { setEtat(message.etat); setOffline(false); }
      };
      socket.onclose = () => { if (!arret) window.setTimeout(brancher, 1500); };
    };
    brancher();
    return () => { arret = true; window.clearInterval(intervalle); socket?.close(); };
  }, []);

  const agir = async (chemin: string, methode: string, corps?: unknown) => {
    setErreur("");
    try { return await envoyer(chemin, methode, corps); }
    catch (exc) {
      setErreur(exc instanceof Error ? exc.message : "Erreur");
      return null;
    }
  };

  const planAttente = etat?.plans.find((plan) => plan.statut === "arbitrage" || plan.statut === "propose" || plan.statut === "en_cours");
  const detail = lireMesures(planAttente);
  const presents = etat?.occupants.filter((o) => o.present) ?? [];
  const energie = etat?.prevision.deja_kwh ?? etat?.maison.deja_kwh ?? 0;
  const budget = etat?.maison.budget_kwh ?? etat?.prevision.budget_kwh ?? 0;
  const ratio = budget > 0 ? Math.min(100, (energie / budget) * 100) : 0;

  const pieces = useMemo(() => etat?.zones ?? [], [etat]);

  const parler = async (event?: FormEvent) => {
    event?.preventDefault();
    const phrase = texte.trim();
    if (!phrase) return;
    setTexte("");
    setBulles((liste) => [...liste, { role: "moi", texte: phrase }]);
    const reponse = await agir("/api/assistant", "POST", { texte: phrase });
    if (reponse?.texte) {
      setBulles((liste) => [...liste, { role: "nura", texte: reponse.texte }]);
      if (voix && "speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance(reponse.texte));
    }
  };

  const essayer = async () => {
    const reponse = await agir("/api/futurs", "POST", { zone_id: piece, consigne, lave, delta_exterieur: delta });
    if (reponse) setFutur(reponse as Futur);
  };

  const nav = espace === "resident"
    ? [["accueil", "Accueil", Home], ["assistant", "Assistant", MessageCircle], ["futurs", "Futurs", FlaskConical], ["memoire", "Habitudes", Brain], ["reglages", "Réglages", Settings]] as const
    : [["sante", "Santé", Activity], ["decisions", "Décisions", Brain], ["jumeau", "Jumeau", Home], ["reglages", "Réglages", Settings]] as const;

  return (
    <div className="appli">
      <header className="barre">
        <div>
          <p className="marque">NURA</p>
          <p className="muted">Ne contrôlez plus votre maison. Collaborez avec elle.</p>
        </div>
        <div className="statut">
          <span className="local">{offline ? "Hors ligne" : "Local"} · {etat ? heure(etat.clock.iso) : "…"}</span>
          <button type="button" className="second" onClick={() => {
            const suivant = espace === "resident" ? "ingenieur" : "resident";
            setEspace(suivant);
            setVue(suivant === "ingenieur" ? "sante" : "accueil");
          }}>
            {espace === "resident" ? "Espace ingénieur" : "Espace résident"}
          </button>
        </div>
      </header>
      {offline && <p className="annonce alerte">Le copilote ne répond pas. Les commandes sont suspendues jusqu'au retour du service local.</p>}
      {erreur && <p className="annonce alerte">{erreur}</p>}
      {!etat && !offline && <p className="muted">Connexion à la maison…</p>}
      {etat && etat.contraintes.length > 0 && <p className="annonce alerte">Garde active. Cette protection ne dépend pas du niveau d'autonomie.</p>}

      {etat && vue === "accueil" && espace === "resident" && (
        <section>
          <div className="hero">
            <p className="muted">Votre maison, maintenant</p>
            <h1>{etat.contraintes.length ? "Une protection est active." : planAttente?.statut === "propose" || planAttente?.statut === "arbitrage" ? "Une décision vous attend." : planAttente?.statut === "en_cours" ? "NURA exécute un plan." : "Tout est sous contrôle."}</h1>
            <p>NURA optimise votre confort et votre énergie. Mode {etat.autonomie || "copilote"}.</p>
          </div>
          <div className="grille">
            <article className="carte"><span>Énergie déjà comptée</span><strong>{energie.toFixed(1)} kWh</strong><span>Budget {budget} kWh</span><div className="jauge"><i style={{ width: `${ratio}%` }} /></div></article>
            <article className="carte"><span>Occupants</span><strong>{presents.length} / {etat.occupants.length}</strong><span>{presents.map((o) => o.nom).join(", ") || "Personne de certain"}</span></article>
            <article className="carte"><span>Sécurité</span><strong>{etat.contraintes.length ? "Alerte" : "Normale"}</strong><span>{etat.diagnostic?.length ? `${etat.diagnostic.length} anomalie(s)` : "Pas d'anomalie signalée"}</span></article>
          </div>
          <p className="muted">Jumeau numérique · en direct · prévision du jour {etat.prevision.energie_jour_kwh} kWh {etat.prevision.depasse ? "· dépasse le budget" : ""}</p>
          <div className="plan">
            {pieces.map((zone) => {
              const temp = temperature(etat.equipements, zone.id);
              const gens = etat.occupants.filter((o) => o.zone_id === zone.id);
              return (
                <button key={zone.id} type="button" className={`piece piece-${zone.id} ${piece === zone.id ? "choisie" : ""}`} onClick={() => { setPiece(zone.id); setVue("jumeau"); }}>
                  <span>{zone.nom}</span>
                  <b>{temp == null ? "—" : `${temp.toFixed(1)}°`}</b>
                  <span>{gens.map((o) => o.nom[0]).join(" ") || "vide"}</span>
                </button>
              );
            })}
          </div>
          {planAttente && (
            <article className="annonce">
              <em>NURA {planAttente.statut === "en_cours" ? "agit" : "anticipe"}</em>
              <p>{planAttente.trace?.raison || "Décision sans explication calculée."}</p>
              {detail?.incompatible && <p>Plan irréalisable dans les contraintes. Aucune commande n'est partie.</p>}
              {detail?.incertitude?.probabilite_budget != null && <p>Risque de dépasser le budget : {Math.round(detail.incertitude.probabilite_budget * 100)} %, calculé par le tirage.</p>}
              <button type="button" className="action" onClick={() => setVue("decisions")}>Voir la décision</button>
            </article>
          )}
          <form className="saisie" onSubmit={(event) => { event.preventDefault(); setVue("assistant"); parler(event); }}>
            <input aria-label="Intention" placeholder="Que souhaitez-vous pour votre maison ?" value={texte} onChange={(e) => setTexte(e.target.value)} />
            <button type="submit" className="action">Envoyer</button>
          </form>
        </section>
      )}

      {etat && vue === "assistant" && (
        <section>
          <h1>Assistant</h1>
          <p className="muted">Une question explique, « et si » simule sans MQTT, une intention suit le niveau d'autonomie.</p>
          <p className="muted">{voix || "Voix du navigateur, optionnelle. Le micro n'est pas requis."}</p>
          {bulles.map((bulle, index) => <article key={index} className={`bulle ${bulle.role === "moi" ? "moi" : ""}`}><p>{bulle.texte}</p></article>)}
          {!bulles.length && <p className="muted">Aucun échange dans cette session.</p>}
          <form className="saisie" onSubmit={parler}>
            <input aria-label="Message" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Je rentre à 18 h. Prépare le salon et respecte mon budget." />
            <button type="button" className="second" aria-label="Parler" onClick={() => { const ok = ecouter(setTexte); if (!ok) setVoix("Ce navigateur n'expose pas la reconnaissance vocale."); }}>
              <Mic size={16} />
            </button>
            <button type="submit" className="action">Envoyer</button>
          </form>
        </section>
      )}

      {etat && vue === "jumeau" && (
        <section>
          <h1>Jumeau</h1>
          <div className="couches">
            {["thermique", "energie", "occupation", "securite", "iot"].map((nom) => (
              <button key={nom} type="button" className={couche === nom ? "action" : "second"} onClick={() => setCouche(nom)}>{nom}</button>
            ))}
          </div>
          <div className="plan">
            {pieces.map((zone) => {
              const temp = temperature(etat.equipements, zone.id);
              const puissance = watts(etat.equipements, zone.id);
              const gens = etat.occupants.filter((o) => o.zone_id === zone.id);
              const alerte = etat.equipements.some((e) => e.zone_id === zone.id && ((e.etat.leak || 0) >= 1 || (e.etat.smoke || 0) >= 1));
              const muets = etat.equipements.filter((e) => e.zone_id === zone.id && !e.joignable).length;
              const valeur = couche === "energie" ? `${Math.round(puissance)} W` : couche === "occupation" ? (gens.map((o) => o.nom).join(", ") || "vide") : couche === "securite" ? (alerte ? "alerte" : "calme") : couche === "iot" ? `${muets} muet(s)` : (temp == null ? "pas de sonde" : `${temp.toFixed(1)} °C`);
              return (
                <button key={zone.id} type="button" className={`piece piece-${zone.id} ${piece === zone.id ? "choisie" : ""}`} onClick={() => setPiece(zone.id)}>
                  <span>{zone.nom}</span><b>{valeur}</b>
                </button>
              );
            })}
          </div>
          <article className="carte">
            <h2>{etat.zones.find((z) => z.id === piece)?.nom}</h2>
            <ul className="liste">
              {etat.equipements.filter((e) => e.zone_id === piece).map((e) => (
                <li key={e.id}><strong>{e.nom}</strong> · {e.joignable ? "joint" : "muet"} · {e.essential ? "essentiel" : e.deferrable ? "reportable" : "ordinaire"} · {JSON.stringify(e.etat)}</li>
              ))}
            </ul>
            {etat.prevision.modele && <p className="muted">Courbe issue du modèle {etat.prevision.modele.source}. Ce n'est pas une mesure physique si la source indique un jeu simulé.</p>}
            <div style={{ height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={etat.prevision.courbe || []}>
                  <CartesianGrid stroke="#2a3338" />
                  <XAxis dataKey="minute" tick={{ fontSize: 11, fill: "#93a199" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#93a199" }} />
                  <Tooltip />
                  <Line dataKey="temperature" name="°C" stroke="#3dbea1" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </article>
        </section>
      )}

      {etat && vue === "futurs" && (
        <section>
          <h1>Futurs</h1>
          <p className="muted">Mode expérimental. Cette page appelle le simulateur et n'envoie aucune commande MQTT.</p>
          <div className="puces">
            {etat.zones.map((zone) => <button key={zone.id} type="button" className={piece === zone.id ? "action" : "second"} onClick={() => setPiece(zone.id)}>{zone.nom}</button>)}
          </div>
          <div className="puces">
            {[19, 20, 21, 22, 23].map((valeur) => <button key={valeur} type="button" className={consigne === valeur ? "action" : "second"} onClick={() => setConsigne(valeur)}>{valeur} °C</button>)}
          </div>
          <label><input type="checkbox" checked={lave} onChange={(e) => setLave(e.target.checked)} /> Inclure un cycle du lave-vaisselle déjà allumé</label>
          <label>Météo {delta > 0 ? `+${delta}` : delta} °C
            <input type="range" min={-4} max={4} step={1} value={delta} onChange={(e) => setDelta(Number(e.target.value))} />
          </label>
          <button type="button" className="action" onClick={essayer}>Calculer ce futur</button>
          {futur && (
            <article className="annonce">
              <p>Consommation estimée {futur.kwh} kWh · marge {futur.marge_kwh} kWh · extérieur {futur.exterieur_c} °C</p>
              <p>{futur.respecte_budget ? "Ce scénario reste dans le budget restant." : "Ce scénario dépasse le budget restant."}</p>
              <p className="muted">Inconfort {futur.inconfort_ch ?? "—"} °C·h. MQTT : {futur.mqtt ? "oui" : "aucune commande"}.</p>
            </article>
          )}
        </section>
      )}

      {etat && vue === "decisions" && (
        <section>
          <h1>Décisions</h1>
          <p className="muted">Les raisons, intervalles et compromis viennent du moteur. Aucun pourcentage n'est inventé ici.</p>
          {etat.plans.slice(0, 8).map((plan) => {
            const mesures = lireMesures(plan);
            return (
              <article key={plan.id} className="carte">
                <span>{heure(plan.cree_le)} · {plan.statut} · {plan.source}</span>
                <p>{plan.trace?.raison || "Pas de trace."}</p>
                {mesures?.incompatible && <p>Irréalisable. Violation budgétaire {mesures.violation_budget_kwh ?? "—"} kWh.</p>}
                {mesures?.incertitude_kwh && <p>Intervalle {mesures.incertitude_kwh[0]} – {mesures.incertitude_kwh[1]} kWh{mesures.incertitude?.probabilite_budget != null ? ` · P(budget) ${Math.round(mesures.incertitude.probabilite_budget * 100)} %` : ""}.</p>}
                {mesures?.contrefactuel && <p>{mesures.contrefactuel}</p>}
                <ul className="liste">{plan.actions.map((action, index) => <li key={index}>{action.equipement_nom || action.equipement_id} · {action.capacite} → {action.valeur}</li>)}</ul>
                {mesures?.pareto && mesures.pareto.length > 1 && (
                  <div style={{ height: 160 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart>
                        <CartesianGrid stroke="#2a3338" />
                        <XAxis dataKey="kwh" name="kWh" tick={{ fontSize: 11, fill: "#93a199" }} />
                        <YAxis dataKey="ecart" name="écart" tick={{ fontSize: 11, fill: "#93a199" }} />
                        <Tooltip />
                        <Scatter data={mesures.pareto} fill="#3dbea1" />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <div className="puces">
                  {plan.statut === "propose" && <button type="button" className="action" onClick={() => agir(`/api/plans/${plan.id}/appliquer`, "POST")}>Accepter</button>}
                  {plan.statut === "arbitrage" && etat.occupants.filter((o) => o.present).map((o) => (
                    <button key={o.id} type="button" className="second" onClick={() => agir(`/api/plans/${plan.id}/arbitrage`, "POST", { choix: o.id })}>{o.nom} · {o.temperature_preferee} °C</button>
                  ))}
                  {plan.statut === "arbitrage" && <button type="button" className="second" onClick={() => agir(`/api/plans/${plan.id}/arbitrage`, "POST", { choix: "compromis" })}>Compromis</button>}
                  {(plan.statut === "propose" || plan.statut === "en_cours" || plan.statut === "arbitrage") && (
                    <button type="button" className="second" onClick={() => agir(`/api/plans/${plan.id}/annuler`, "POST")}>Refuser</button>
                  )}
                </div>
              </article>
            );
          })}
          {!etat.plans.length && <p className="muted">Aucune décision enregistrée.</p>}
        </section>
      )}

      {etat && vue === "memoire" && (
        <section>
          <h1>Mémoire</h1>
          <p className="muted">La température affichée est celle que vous déclarez. Un refus de plan ne la modifie pas.</p>
          {etat.occupants.map((occupant) => (
            <article key={occupant.id} className="carte">
              <strong>{occupant.nom}</strong>
              <p>{occupant.present ? occupant.zone_id : "absent"} · probabilité {Math.round((occupant.probabilite || 0) * 100)} %</p>
              <label>Préférence thermique {occupant.temperature_preferee} °C
                <input type="range" min={17} max={24} step={0.5} value={occupant.temperature_preferee} aria-label={`Préférence de ${occupant.nom}`}
                  onChange={(e) => agir(`/api/occupants/${occupant.id}/preference`, "PUT", { temperature: Number(e.target.value) })} />
              </label>
            </article>
          ))}
          <article className="carte">
            <h2>Habitudes proposées</h2>
            <p>{etat.habitudes?.semaine?.message || "Semaine : pas assez d'observations."}</p>
            <p>{etat.habitudes?.weekend?.message || "Week-end : pas assez d'observations."}</p>
            {etat.routines.filter((routine) => routine.statut !== "rejetee").map((routine) => (
              <div key={routine.id}>
                <p>{routine.libelle} · {String(routine.heure).padStart(2, "0")}:{String(routine.minute).padStart(2, "0")} · {routine.statut} · {Math.round(routine.confiance * 100)} %</p>
                {routine.statut === "proposee" && (
                  <div className="puces">
                    <button type="button" className="action" onClick={() => agir(`/api/routines/${routine.id}`, "POST", { statut: "confirmee" })}>Confirmer</button>
                    <button type="button" className="second" onClick={() => agir(`/api/routines/${routine.id}`, "POST", { statut: "rejetee" })}>Rejeter</button>
                  </div>
                )}
              </div>
            ))}
          </article>
          <article className="carte">
            <h2>Poids appris</h2>
            {(etat.preferences || []).map((profil) => (
              <p key={profil.occupant_id}>{profil.occupant_id} · confort {profil.poids.confort} · énergie {profil.poids.energie} · {profil.comparaisons} comparaisons</p>
            ))}
            {!etat.preferences?.length && <p className="muted">Aucune comparaison enregistrée. Ces poids sont en mémoire et repartent au redémarrage.</p>}
            <button type="button" className="second" onClick={() => agir("/api/apprentissage", "POST", { actif: !(etat.apprentissage ?? true) })}>
              {etat.apprentissage === false ? "Réactiver l'apprentissage" : "Désactiver l'apprentissage"}
            </button>
          </article>
        </section>
      )}

      {etat && vue === "reglages" && (
        <section>
          <h1>Réglages</h1>
          <div className="puces">
            {NIVEAUX.map(([id, nom]) => (
              <button key={id} type="button" className={(etat.autonomie || "copilote") === id ? "action" : "second"} onClick={() => agir("/api/autonomie", "POST", { niveau: id })}>{nom}</button>
            ))}
          </div>
          <p>{NIVEAUX.find(([id]) => id === (etat.autonomie || "copilote"))?.[2]}</p>
          <p className="muted">Heures calmes {etat.maison.heures_calmes}. La garde reste active dans tous les modes.</p>
          {(["poids_confort", "poids_energie", "poids_calme"] as const).map((cle) => (
            <label key={cle}>{cle.replace("poids_", "")} {Number(etat.maison[cle] ?? 0).toFixed(2)}
              <input type="range" min={0.12} max={0.7} step={0.01} value={etat.maison[cle] ?? 0} aria-label={cle}
                onChange={(e) => agir("/api/contraintes", "PUT", { [cle]: Number(e.target.value) })} />
            </label>
          ))}
          <button type="button" className="second" onClick={() => {
            const suivant = document.documentElement.dataset.theme === "clair" ? "" : "clair";
            document.documentElement.dataset.theme = suivant;
          }}>Thème clair / sombre</button>
          <div className="puces">
            <button type="button" className="second" onClick={() => setVue("decisions")}>Centre de décision</button>
            <button type="button" className="second" onClick={() => setVue("jumeau")}>Jumeau</button>
            <button type="button" className="second" onClick={() => { setEspace("ingenieur"); setVue("sante"); }}>Supervision</button>
          </div>
        </section>
      )}

      {etat && vue === "sante" && (
        <section>
          <h1>Santé du système</h1>
          <p className="muted">Latence MQTT : non mesurée. Les coefficients thermiques ci-dessous sont identifiés, pas une vérité physique.</p>
          <article className="carte">
            <p>Modèle {etat.prevision.modele?.source || "absent"} · RMSE {etat.prevision.modele?.rmse ?? "—"} °C · {etat.prevision.modele?.points ?? 0} pas.</p>
            {Object.entries(etat.identification || {}).map(([zone, coef]) => (
              <p key={zone}>{zone} · a {coef.a ?? "—"} · b {coef.b ?? "—"} · {coef.source || "rls"}</p>
            ))}
            {!Object.keys(etat.identification || {}).length && <p>RLS pas encore mis à jour par une télémesure.</p>}
          </article>
          <article className="carte">
            <h2>Équipements</h2>
            <ul className="liste">
              {etat.equipements.map((e) => (
                <li key={e.id}>{e.nom} · {e.joignable ? "joint" : "muet"} · {e.origine || "simulé ou catalogue"} · zone {e.zone_id}</li>
              ))}
            </ul>
          </article>
          <article className="carte">
            <h2>Anomalies</h2>
            {(etat.diagnostic || []).map((item, index) => <p key={index}>{item.message}</p>)}
            {!etat.diagnostic?.length && <p className="muted">Aucune anomalie en mémoire.</p>}
            {planAttente && lireMesures(planAttente)?.temps_ms != null && (
              <p>Dernier solveur {lireMesures(planAttente)?.methode} · {lireMesures(planAttente)?.temps_ms} ms · {lireMesures(planAttente)?.kwh_24h} kWh · écart {lireMesures(planAttente)?.ecart_c} °C.</p>
            )}
          </article>
          <article className="carte">
            <h2>Banc</h2>
            <p className="muted">Ce banc reste dans l'espace technique.</p>
            {etat.occupants.map((occupant) => (
              <label key={occupant.id}>{occupant.nom}
                <select value={occupant.zone_id ?? ""} onChange={(e) => agir(`/api/occupants/${occupant.id}/presence`, "POST", { zone_id: e.target.value || null })}>
                  <option value="">Absent</option>
                  {etat.zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.nom}</option>)}
                </select>
              </label>
            ))}
            <div className="puces">
              <button type="button" className="second" onClick={() => agir("/api/horloge", "POST", { mode: "acceleree", iso: "2026-11-24T07:39:00" })}>Horloge 7 h 39</button>
              <button type="button" className="second" onClick={() => agir("/api/lab/annoncer", "POST")}>Annoncer l'ESP32</button>
              <button type="button" className="second" onClick={() => agir("/api/lab/inject", "POST", { equipement_id: "cuisine-fuite", etat: { leak: 1 } })}>Fuite</button>
              <button type="button" className="second" onClick={() => agir("/api/lab/inject", "POST", { equipement_id: "cuisine-fuite", etat: { leak: 0 } })}>Écarter</button>
            </div>
          </article>
        </section>
      )}

      <nav className="nav">
        {nav.map(([id, nom, Icone]) => (
          <button key={id} type="button" className={vue === id ? "actif" : ""} onClick={() => { setErreur(""); setVue(id); }}>
            <Icone size={18} />
            {nom}
          </button>
        ))}
      </nav>
    </div>
  );
}
