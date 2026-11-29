import type { Etat, Futur, ReponseAssistant } from "./types";

function adresseApi() {
  const fixee = import.meta.env.VITE_NURA_API as string | undefined;
  if (fixee) return fixee.replace(/\/$/, "");
  const { protocol, hostname } = window.location;
  const locale = hostname === "" || hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
  const hote = locale ? "127.0.0.1" : hostname;
  return `${protocol === "https:" ? "https:" : "http:"}//${hote}:${import.meta.env.VITE_NURA_PORT || "8000"}`;
}

export const API = adresseApi();
export const SOCKET = `${API.replace(/^http/, "ws")}/ws`;

export class RejetServeur extends Error {
  readonly statut: number;

  constructor(message: string, statut: number) {
    super(message);
    this.statut = statut;
  }
}

export class ReseauIndisponible extends Error {}

export async function envoyer<T = unknown>(chemin: string, methode: string, corps?: unknown): Promise<T> {
  let reponse: Response;
  try {
    reponse = await fetch(`${API}${chemin}`, {
      method: methode,
      headers: corps ? { "Content-Type": "application/json" } : undefined,
      body: corps ? JSON.stringify(corps) : undefined,
    });
  } catch {
    throw new ReseauIndisponible(`Le service ${API} ne répond pas.`);
  }
  const data = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    const detail = (data as { detail?: unknown }).detail;
    throw new RejetServeur(typeof detail === "string" ? detail : `Requête refusée (HTTP ${reponse.status}).`, reponse.status);
  }
  return data as T;
}

export function chargerEtat() {
  return envoyer<Etat>("/api/etat", "GET");
}

export function demanderAssistant(texte: string) {
  return envoyer<ReponseAssistant>("/api/assistant", "POST", { texte });
}

export function calculerFutur(corps: { zone_id: string; consigne: number; lave: boolean; delta_exterieur: number }) {
  return envoyer<Futur>("/api/futurs", "POST", corps);
}
