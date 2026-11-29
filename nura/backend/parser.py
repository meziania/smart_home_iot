"""Parseur d'intention. Il renvoie un objectif structuré, jamais une commande."""

from __future__ import annotations

import re
import unicodedata


def _plier(texte: str) -> str:
    normalise = unicodedata.normalize("NFD", texte.strip().lower())
    sans = "".join(c for c in normalise if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", sans)


CHIFFRES = {"une": 1, "un": 1, "deux": 2, "trois": 3, "quatre": 4, "cinq": 5, "six": 6, "sept": 7, "huit": 8}


def _heures(texte: str) -> int | None:
    match = re.search(r"(\d+)\s*heure", texte)
    if match:
        return int(match.group(1))
    for mot, valeur in CHIFFRES.items():
        if re.search(rf"\b{mot}\b", texte) and "heure" in texte:
            return valeur
    if "trois" in texte:
        return 3
    return None


def _heure_horloge(texte: str) -> int | None:
    match = re.search(r"(\d{1,2})\s*h", texte)
    if match:
        return int(match.group(1))
    return None


class ParseurIntention:
    def comprendre(self, texte: str) -> dict:
        source = texte.strip()
        t = _plier(source)
        if not t:
            raise ValueError("Écrivez une intention.")

        if any(mot in t for mot in ("je rentre", "je reviens", "j arrive", "de retour")):
            return self._but("retour", source, 0.84, maison_vide=False, verrouiller=False)

        if any(mot in t for mot in ("sommeil", "dormir", "bonne nuit", "je dors")):
            return self._but("sommeil", source, 0.9, maison_vide=False, verrouiller=True, zone="chambre")

        if any(mot in t for mot in ("soiree", "reception", "invites", "on recoit", "amis")):
            return self._but("soiree", source, 0.88, maison_vide=False, verrouiller=False, zone="salon", luminosite=80)

        if "economis" in t or "budget" in t or "consommation" in t:
            return self._but(
                "economiser", source, 0.86, maison_vide=False, verrouiller=False,
                jusqua=_heure_horloge(t), report=True,
            )

        if any(mot in t for mot in ("confort", "trop chaud", "trop froid", "il fait froid", "il fait chaud")):
            return self._but("confort", source, 0.8, maison_vide=False, verrouiller=False)

        if any(mot in t for mot in ("pars", "part", "absence", "je sors", "je quitte", "je m absente")):
            heures = _heures(t) or 1
            return self._but(
                "absence", source, 0.9, maison_vide=True, verrouiller=True,
                duree=heures * 60, report=True,
            )

        return self._but("libre", source, 0.34, maison_vide=False, verrouiller=False)

    def _but(
        self,
        genre: str,
        source: str,
        confiance: float,
        maison_vide: bool,
        verrouiller: bool,
        duree: int | None = None,
        jusqua: int | None = None,
        zone: str | None = None,
        luminosite: int | None = None,
        report: bool = False,
    ) -> dict:
        return {
            "type": genre,
            "duree_minutes": duree,
            "jusqua_heure": jusqua,
            "texte_source": source,
            "confiance": confiance,
            "objectif": {
                "maison_vide": maison_vide,
                "verrouiller": verrouiller,
                "zone": zone,
                "luminosite_max": luminosite,
                "report_charges": report,
                "jusqua_heure": jusqua,
            },
        }
