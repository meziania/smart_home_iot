"""L'assistant classe la phrase. Il ne commande jamais un appareil lui-même."""

from __future__ import annotations

import unicodedata


def plier(texte: str) -> str:
    normalise = unicodedata.normalize("NFD", texte.strip().lower())
    return "".join(c for c in normalise if unicodedata.category(c) != "Mn")


def classe(texte: str) -> str:
    t = plier(texte)
    if any(mot in t for mot in ("pourquoi", "explique", "pour quelle raison")):
        return "explication"
    if any(mot in t for mot in ("combien", "consom", "kwh", "prevision", "prévision")):
        return "prevision"
    if any(mot in t for mot in ("et si", "simule", "sans envoyer", "que se passerait")):
        return "simulation"
    if any(mot in t for mot in ("je prefere economiser", "priorite a l energie", "priorite energie")):
        return "priorite"
    return "intention"
