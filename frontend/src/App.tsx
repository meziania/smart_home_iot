import { useEffect, useRef, useState, type FormEvent } from "react";
import "./App.css";
import { SOCKET, chargerEtat, demanderAssistant, envoyer } from "./api";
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
import type { Bulle, Espace, Etat, Humeur, Vue } from "./types";
import { heure } from "./format";

type Reco = {
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: { 0: { 0: { transcript: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

export default function App() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [vue, setVue] = useState<Vue>("accueil");
  const [espace, setEspace] = useState<Espace>("resident");
  const [texte, setTexte] = useState("");
  const [bulles, setBulles] = useState<Bulle[]>([]);
  const [erreur, setErreur] = useState("");
  const [offline, setOffline] = useState(false);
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

  useEffect(() => {
    let socket: WebSocket | null = null;
    let arret = false;
    const charger = async () => {
      try {
        const photo = await chargerEtat();
        if (!arret) { setEtat(photo); setOffline(false); }
      } catch { if (!arret) setOffline(true); }
    };
    charger();
    const intervalle = window.setInterval(charger, 4000);
    const brancher = () => {
      socket = new WebSocket(SOCKET);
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
    if (occupe) return null;
    setOccupe(true);
    setErreur("");
    try { return await envoyer(chemin, methode, corps); }
    catch (exc) {
      setErreur(exc instanceof Error ? exc.message : "Erreur");
      return null;
    } finally { setOccupe(false); }
  };

  const parler = async (event?: FormEvent) => {
    event?.preventDefault();
    const phrase = texte.trim();
    if (!phrase || occupe) return;
    setTexte("");
    setBulles((liste) => [...liste, { role: "moi", texte: phrase }]);
    setOccupe(true);
    setErreur("");
    try {
      const reponse = await demanderAssistant(phrase);
      setBulles((liste) => [...liste, { role: "nura", texte: reponse.texte, genre: reponse.genre, plan: reponse.plan, prevision: reponse.prevision }]);
      if (lire && "speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance(reponse.texte));
    } catch (exc) {
      setErreur(exc instanceof Error ? exc.message : "L'assistant n'a pas répondu.");
    } finally { setOccupe(false); }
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

  const attente = etat?.plans.filter((plan) => plan.statut === "propose" || plan.statut === "arbitrage").length ?? 0;
  const humeur: Humeur = etat?.contraintes.length ? "alerte" : attente ? "arbitrage" : occupe ? "attente" : "calme";
  const sourceMaison = etat?.equipements.some((item) => item.origine === "esp32") ? "Banc · annonce ESP32" : "Banc simulé";

  return (
    <AppShell
      espace={espace}
      vue={vue}
      humeur={humeur}
      onVue={(suivante) => { setErreur(""); setVue(suivante); if (espace === "resident" && suivante === "sante") setEspace("ingenieur"); }}
      onEspace={() => {
        const suivant = espace === "resident" ? "ingenieur" : "resident";
        setEspace(suivant);
        setVue(suivant === "ingenieur" ? "sante" : "accueil");
      }}
      offline={offline}
      autonomie={etat?.autonomie || "copilote"}
      attente={attente}
      sourceMaison={sourceMaison}
      horloge={etat ? heure(etat.clock.iso) : "…"}
      plus={plus}
      onPlus={() => setPlus((valeur) => !valeur)}
    >
      {offline && <StatusBanner ton="danger" titre="Hors ligne" texte="Le copilote ne répond pas. Les commandes sont suspendues." />}
      {erreur && <StatusBanner ton="danger" texte={erreur} />}
      {!etat && !offline && <p className="page muted">Connexion à la maison…</p>}
      {etat && etat.contraintes.length > 0 && <StatusBanner ton="danger" titre="Garde active" texte="Cette protection ne dépend pas du niveau d'autonomie." />}
      {etat && vue === "accueil" && (
        <Overview etat={etat} piece={piece} texte={texte} occupe={occupe} onPiece={setPiece} onTexte={setTexte} onMaison={() => setVue("jumeau")} onDecision={() => setVue("decisions")} onEnvoyer={(event) => { setVue("assistant"); parler(event); }} />
      )}
      {etat && vue === "assistant" && (
        <Assistant bulles={bulles} texte={texte} occupe={occupe} humeur={humeur} voix={voix} lire={lire} etat={etat} onTexte={setTexte} onParler={parler} onEcouter={ecouter} onLire={() => setLire((valeur) => !valeur)} onDecision={agir} />
      )}
      {etat && vue === "jumeau" && <DigitalTwin etat={etat} piece={piece} onPiece={setPiece} />}
      {etat && vue === "futurs" && <FutureLab etat={etat} piece={piece} onPiece={setPiece} />}
      {etat && vue === "decisions" && <Decisions etat={etat} occupe={occupe} onAgir={agir} />}
      {etat && vue === "memoire" && <Memory etat={etat} occupe={occupe} onAgir={agir} />}
      {etat && vue === "reglages" && <Settings etat={etat} occupe={occupe} theme={theme} onTheme={basculerTheme} onAgir={agir} />}
      {etat && vue === "sante" && <SystemHealth etat={etat} occupe={occupe} onAgir={agir} />}
    </AppShell>
  );
}
