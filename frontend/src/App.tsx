import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import "./App.css";
import { API, RejetServeur, SOCKET, chargerEtat, demanderAssistant, envoyer } from "./api";
import { AppShell } from "./components/AppShell";
import { StatusBanner } from "./components/StatusBanner";
import { Assistant } from "./pages/Assistant";
import { Decisions } from "./pages/Decisions";
import { DigitalTwin } from "./pages/DigitalTwin";
import { FutureLab } from "./pages/FutureLab";
import { Memory } from "./pages/Memory";
import { Overview } from "./pages/Overview";
import { Settings } from "./pages/Settings";
import { SystemHealth } from "./pages/SystemHealth";
import type { Bulle, Espace, Etat, Humeur, Lien, Vue } from "./types";
import { demandeHumaine, heure } from "./format";

type Reco = {
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: { 0: { 0: { transcript: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

type Retour = { ton: "ok" | "warn" | "danger"; texte: string } | null;

const HORS_LIGNE = "Le copilote est injoignable. Rien n'a été envoyé.";
const NON_CONFIRME = "Résultat non confirmé : la connexion a été perdue après l'envoi. La demande a pu être appliquée ou non. L'état sera actualisé dès le retour de la connexion.";
const RECONFIRME = "Connexion rétablie et état actualisé. Le résultat de votre dernière action n'avait pas été confirmé : vérifiez l'état affiché avant de la relancer.";

function refus(exc: RejetServeur) {
  return exc.statut >= 500
    ? `Erreur interne du service (HTTP ${exc.statut}) : ${exc.message} Le résultat n'est pas confirmé.`
    : `Demande refusée par le service : ${exc.message}`;
}

export default function App() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [vue, setVue] = useState<Vue>("accueil");
  const [espace, setEspace] = useState<Espace>("resident");
  const [texte, setTexte] = useState("");
  const [bulles, setBulles] = useState<Bulle[]>([]);
  const [retour, setRetour] = useState<Retour>(null);
  const [lien, setLien] = useState<Lien>("connexion");
  const [majLe, setMajLe] = useState<Date | null>(null);
  const [piece, setPiece] = useState("salon");
  const [occupe, setOccupe] = useState(false);
  const [plus, setPlus] = useState(false);
  const [voix, setVoix] = useState("repos");
  const [lire, setLire] = useState(false);
  const [theme, setTheme] = useState(() => {
    const stocke = localStorage.getItem("nura-theme") === "clair" ? "clair" : "";
    document.documentElement.dataset.theme = stocke;
    return stocke;
  });
  const reco = useRef<Reco | null>(null);
  const enVol = useRef(false);
  const minuteur = useRef<number | undefined>(undefined);
  const aConfirmer = useRef(false);

  const recevoir = useCallback((photo: Etat) => {
    setEtat(photo);
    setLien("connecte");
    setMajLe(new Date());
    if (aConfirmer.current) {
      aConfirmer.current = false;
      window.clearTimeout(minuteur.current);
      setRetour({ ton: "warn", texte: RECONFIRME });
    }
  }, []);

  const perdu = () => {
    aConfirmer.current = true;
    setLien("hors_ligne");
  };

  const rafraichir = useCallback(async () => {
    try { recevoir(await chargerEtat()); }
    catch { setLien("hors_ligne"); }
  }, [recevoir]);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let arret = false;
    const charger = async () => {
      try {
        const photo = await chargerEtat();
        if (!arret) recevoir(photo);
      } catch { if (!arret) setLien("hors_ligne"); }
    };
    charger();
    const intervalle = window.setInterval(charger, 4000);
    const brancher = () => {
      socket = new WebSocket(SOCKET);
      socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.etat && !arret) recevoir(message.etat);
      };
      socket.onclose = () => { if (!arret) window.setTimeout(brancher, 1500); };
    };
    brancher();
    return () => { arret = true; window.clearInterval(intervalle); socket?.close(); };
  }, [recevoir]);

  const annoncer = (valeur: Retour) => {
    window.clearTimeout(minuteur.current);
    setRetour(valeur);
    if (valeur?.ton === "ok") minuteur.current = window.setTimeout(() => setRetour(null), 5000);
  };

  const agir = async (chemin: string, methode: string, corps?: unknown, succes?: string) => {
    if (enVol.current) return null;
    if (lien !== "connecte") { annoncer({ ton: "danger", texte: HORS_LIGNE }); return null; }
    enVol.current = true;
    setOccupe(true);
    annoncer(null);
    try {
      const data = await envoyer(chemin, methode, corps);
      if (succes) annoncer({ ton: "ok", texte: succes });
      await rafraichir();
      return data;
    } catch (exc) {
      if (exc instanceof RejetServeur) {
        annoncer({ ton: "danger", texte: refus(exc) });
        await rafraichir();
      } else {
        perdu();
        annoncer({ ton: "warn", texte: NON_CONFIRME });
      }
      return null;
    } finally {
      enVol.current = false;
      setOccupe(false);
    }
  };

  const parler = async (event?: FormEvent) => {
    event?.preventDefault();
    const phrase = texte.trim();
    if (!phrase || enVol.current) return;
    if (lien !== "connecte") { annoncer({ ton: "danger", texte: HORS_LIGNE }); return; }
    enVol.current = true;
    setTexte("");
    setBulles((liste) => [...liste, { role: "moi", texte: phrase }]);
    setOccupe(true);
    annoncer(null);
    try {
      const reponse = await demanderAssistant(phrase);
      setBulles((liste) => [...liste, { role: "nura", texte: reponse.texte, genre: reponse.genre, plan: reponse.plan, prevision: reponse.prevision }]);
      if (lire && "speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance(reponse.texte));
      await rafraichir();
    } catch (exc) {
      if (exc instanceof RejetServeur) {
        setBulles((liste) => [...liste, { role: "nura", texte: refus(exc), genre: "erreur" }]);
      } else {
        perdu();
        setBulles((liste) => [...liste, { role: "nura", texte: "Réponse non reçue : la connexion a été perdue après l'envoi. Un plan a pu être créé ou non. L'état sera actualisé dès le retour de la connexion.", genre: "erreur" }]);
      }
    } finally {
      enVol.current = false;
      setOccupe(false);
    }
  };

  const ecouter = () => {
    const Fenetre = window as Window & { SpeechRecognition?: new () => Reco; webkitSpeechRecognition?: new () => Reco };
    const Ctor = Fenetre.SpeechRecognition || Fenetre.webkitSpeechRecognition;
    if (!Ctor) { setVoix("absent"); return; }
    if (reco.current && voix === "écoute") { reco.current.stop(); setVoix("repos"); return; }
    const session = new Ctor();
    session.lang = "fr-FR";
    session.onresult = (event) => setTexte(event.results[0][0].transcript);
    session.onerror = () => setVoix("repos");
    session.onend = () => setVoix((valeur) => valeur === "écoute" ? "repos" : valeur);
    reco.current = session;
    setVoix("écoute");
    session.start();
  };

  const basculerTheme = () => {
    const suivant = theme === "clair" ? "" : "clair";
    document.documentElement.dataset.theme = suivant;
    localStorage.setItem("nura-theme", suivant || "sombre");
    setTheme(suivant);
  };

  const changerEspace = () => {
    const suivant = espace === "resident" ? "ingenieur" : "resident";
    setEspace(suivant);
    setPlus(false);
    setVue(suivant === "ingenieur" ? "sante" : "accueil");
  };

  const enLigne = lien === "connecte";
  const bloque = occupe || !enLigne;
  const attente = etat?.plans.filter(demandeHumaine).length ?? 0;
  const humeur: Humeur = etat?.contraintes.length ? "alerte" : attente ? "arbitrage" : occupe ? "attente" : "calme";
  const sourceMaison = etat?.equipements.some((item) => item.origine === "esp32") ? "Banc · annonce ESP32" : "Banc simulé";
  const majTexte = majLe ? majLe.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : null;

  return (
    <AppShell
      espace={espace}
      vue={vue}
      humeur={humeur}
      onVue={(suivante) => { annoncer(null); setVue(suivante); }}
      onEspace={changerEspace}
      lien={lien}
      majLe={majTexte}
      autonomie={etat?.autonomie || "copilote"}
      attente={attente}
      sourceMaison={sourceMaison}
      horloge={etat ? heure(etat.clock.iso) : "…"}
      plus={plus}
      onPlus={() => setPlus((valeur) => !valeur)}
    >
      {lien === "hors_ligne" && (
        <StatusBanner
          ton="danger"
          titre="Hors ligne"
          texte={etat ? `Les données affichées datent de ${majTexte}. Elles ne sont plus mises à jour et les commandes sont suspendues.` : `Le copilote ne répond pas sur ${API}. Lancez le service puis attendez la reconnexion.`}
        />
      )}
      {retour && <StatusBanner ton={retour.ton} texte={retour.texte} />}
      {!etat && lien === "connexion" && <p className="page muted" role="status">Connexion à la maison…</p>}
      {etat && etat.contraintes.length > 0 && <StatusBanner ton="danger" titre="Garde active" texte="Cette protection ne dépend pas du niveau d'autonomie." />}
      {etat && vue === "accueil" && (
        <Overview etat={etat} piece={piece} texte={texte} occupe={bloque} onPiece={setPiece} onTexte={setTexte} onMaison={() => setVue("jumeau")} onDecision={() => setVue("decisions")} onEnvoyer={(event) => { setVue("assistant"); parler(event); }} />
      )}
      {etat && vue === "assistant" && (
        <Assistant bulles={bulles} texte={texte} occupe={occupe} bloque={bloque} humeur={humeur} voix={voix} lire={lire} etat={etat} onTexte={setTexte} onParler={parler} onEcouter={ecouter} onLire={() => setLire((valeur) => !valeur)} onAgir={agir} />
      )}
      {etat && vue === "jumeau" && <DigitalTwin etat={etat} piece={piece} espace={espace} onPiece={setPiece} />}
      {etat && vue === "futurs" && <FutureLab etat={etat} piece={piece} horsLigne={!enLigne} onPiece={setPiece} />}
      {etat && vue === "decisions" && <Decisions etat={etat} occupe={bloque} onAgir={agir} onReglages={() => setVue("reglages")} />}
      {etat && vue === "memoire" && <Memory etat={etat} occupe={bloque} onAgir={agir} />}
      {etat && vue === "reglages" && <Settings etat={etat} occupe={bloque} theme={theme} onTheme={basculerTheme} onAgir={agir} />}
      {etat && vue === "sante" && <SystemHealth etat={etat} occupe={bloque} onAgir={agir} />}
    </AppShell>
  );
}
