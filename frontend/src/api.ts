import type { Etat, Futur, ReponseAssistant } from "./types";

const API = "http://127.0.0.1:8000";

export async function envoyer<T = unknown>(chemin: string, methode: string, corps?: unknown): Promise<T> {
  const reponse = await fetch(`${API}${chemin}`, {
    method: methode,
    headers: corps ? { "Content-Type": "application/json" } : undefined,
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const data = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    const detail = (data as { detail?: unknown }).detail;
    throw new Error(typeof detail === "string" ? detail : "La requête a échoué.");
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

export const SOCKET = "ws://127.0.0.1:8000/ws";
