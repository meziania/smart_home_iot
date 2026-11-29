"""Mémoire locale : événements, routines, plans et traces."""

from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text, create_engine, select
from sqlalchemy.orm import declarative_base, sessionmaker

from catalog import DEVICES, MAISON, OBSERVATION_ACTIONS, OBSERVATION_JOURS, OCCUPANTS, ZONES

Base = declarative_base()


class MaisonRow(Base):
    __tablename__ = "maison"
    id = Column(Integer, primary_key=True)
    nom = Column(String, nullable=False)
    budget_kwh = Column(Float, nullable=False)
    deja_kwh = Column(Float, nullable=False)
    regle_arbitrage = Column(String, nullable=False)
    heures_calmes = Column(String, nullable=False)
    poids_confort = Column(Float, nullable=False, default=0.45)
    poids_energie = Column(Float, nullable=False, default=0.35)
    poids_calme = Column(Float, nullable=False, default=0.2)
    seuil_confiance = Column(Float, nullable=False, default=0.52)


class ZoneRow(Base):
    __tablename__ = "zones"
    id = Column(String, primary_key=True)
    nom = Column(String, nullable=False)
    etage = Column(String, nullable=False)


class OccupantRow(Base):
    __tablename__ = "occupants"
    id = Column(String, primary_key=True)
    nom = Column(String, nullable=False)
    temperature_preferee = Column(Float, nullable=False)
    zone_id = Column(String, ForeignKey("zones.id"), nullable=True)
    probabilite = Column(Float, nullable=False, default=0.5)


class EquipementRow(Base):
    __tablename__ = "equipements"
    id = Column(String, primary_key=True)
    nom = Column(String, nullable=False)
    zone_id = Column(String, ForeignKey("zones.id"), nullable=False)
    protocole = Column(String, nullable=False, default="mqtt")
    essential = Column(Integer, nullable=False, default=0)
    deferrable = Column(Integer, nullable=False, default=0)
    nominal_w = Column(Float, nullable=False, default=0)
    miroir_presence = Column(Integer, nullable=False, default=0)
    fin_avant_heure = Column(Integer, nullable=True)
    duree_cycle_min = Column(Integer, nullable=True)


class CapaciteRow(Base):
    __tablename__ = "capacites"
    id = Column(Integer, primary_key=True, autoincrement=True)
    equipement_id = Column(String, ForeignKey("equipements.id"), nullable=False)
    nom = Column(String, nullable=False)
    unite = Column(String, nullable=False, default="")
    vmin = Column(Float, nullable=False)
    vmax = Column(Float, nullable=False)
    commandable = Column(Integer, nullable=False, default=1)


class ReleveRow(Base):
    __tablename__ = "releves"
    id = Column(Integer, primary_key=True, autoincrement=True)
    equipement_id = Column(String, nullable=False)
    instant = Column(String, nullable=False)
    grandeur = Column(String, nullable=False)
    valeur = Column(Float, nullable=False)


class IntentionRow(Base):
    __tablename__ = "intentions"
    id = Column(String, primary_key=True)
    type = Column(String, nullable=False)
    debut = Column(String, nullable=False)
    duree_minutes = Column(Integer, nullable=True)
    jusqua_heure = Column(Integer, nullable=True)
    texte_source = Column(String, nullable=False, default="")


class PlanRow(Base):
    __tablename__ = "plans"
    id = Column(String, primary_key=True)
    intention_id = Column(String, nullable=True)
    routine_id = Column(String, nullable=True)
    cree_le = Column(String, nullable=False)
    statut = Column(String, nullable=False)
    source = Column(String, nullable=False)


class ActionRow(Base):
    __tablename__ = "actions"
    id = Column(Integer, primary_key=True, autoincrement=True)
    plan_id = Column(String, ForeignKey("plans.id"), nullable=False)
    equipement_id = Column(String, nullable=False)
    capacite = Column(String, nullable=False)
    valeur = Column(Float, nullable=False)
    valeur_precedente = Column(Float, nullable=True)
    ordre = Column(Integer, nullable=False)


class TraceRow(Base):
    __tablename__ = "traces"
    id = Column(Integer, primary_key=True, autoincrement=True)
    plan_id = Column(String, ForeignKey("plans.id"), nullable=False, unique=True)
    raison = Column(Text, nullable=False)
    source = Column(String, nullable=False)
    mesures = Column(Text, nullable=False, default="")


class RoutineRow(Base):
    __tablename__ = "routines"
    id = Column(String, primary_key=True)
    libelle = Column(String, nullable=False)
    recurrence = Column(String, nullable=False)
    confiance = Column(Float, nullable=False)
    statut = Column(String, nullable=False)
    heure = Column(Integer, nullable=False)
    minute = Column(Integer, nullable=False)
    signature = Column(String, nullable=False, unique=True)
    actions_json = Column(Text, nullable=False)


class ObservationRow(Base):
    __tablename__ = "observations"
    id = Column(Integer, primary_key=True, autoincrement=True)
    jour = Column(String, nullable=False)
    heure = Column(Integer, nullable=False)
    minute = Column(Integer, nullable=False)
    equipement_id = Column(String, nullable=False)
    capacite = Column(String, nullable=False)
    valeur = Column(Float, nullable=False)


class Memoire:
    def __init__(self, path: Path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine, expire_on_commit=False)
        self._migrer()
        self.seed_if_empty()

    def _migrer(self) -> None:
        ajouts = {
            "maison": {
                "poids_confort": "FLOAT DEFAULT 0.45",
                "poids_energie": "FLOAT DEFAULT 0.35",
                "poids_calme": "FLOAT DEFAULT 0.2",
                "seuil_confiance": "FLOAT DEFAULT 0.52",
            },
            "occupants": {"probabilite": "FLOAT DEFAULT 0.5"},
            "equipements": {
                "fin_avant_heure": "INTEGER",
                "duree_cycle_min": "INTEGER",
            },
        }
        with self.engine.begin() as conn:
            for table, cols in ajouts.items():
                presentes = {row[1] for row in conn.exec_driver_sql(f"PRAGMA table_info({table})")}
                for nom, typ in cols.items():
                    if nom not in presentes:
                        conn.exec_driver_sql(f"ALTER TABLE {table} ADD COLUMN {nom} {typ}")
            conn.exec_driver_sql(
                "UPDATE equipements SET fin_avant_heure = 19, duree_cycle_min = 90 "
                "WHERE id = 'cuisine-lave-vaisselle' AND fin_avant_heure IS NULL"
            )
            conn.exec_driver_sql("UPDATE occupants SET probabilite = 0.9 WHERE id = 'aya' AND (probabilite IS NULL OR probabilite = 0.5)")
            conn.exec_driver_sql("UPDATE occupants SET probabilite = 0.08 WHERE id = 'yanis' AND zone_id IS NULL AND probabilite = 0.5")
            weekend = conn.exec_driver_sql(
                "SELECT COUNT(*) FROM observations WHERE jour IN ('2026-11-21', '2026-11-28')"
            ).scalar()
            if not weekend:
                for jour, minute in (("2026-11-21", 20), ("2026-11-28", 5)):
                    conn.exec_driver_sql(
                        "INSERT INTO observations (jour, heure, minute, equipement_id, capacite, valeur) "
                        "VALUES (:jour, 10, :minute, 'cuisine-lumiere', 'power', 1)",
                        {"jour": jour, "minute": minute},
                    )

    def seed_if_empty(self) -> None:
        with self.Session() as db:
            if db.scalar(select(MaisonRow.id)):
                return
            db.add(MaisonRow(id=1, **MAISON))
            for zone in ZONES:
                db.add(ZoneRow(**zone))
            for occupant in OCCUPANTS:
                db.add(OccupantRow(**occupant))
            for device in DEVICES:
                db.add(
                    EquipementRow(
                        id=device["id"],
                        nom=device["nom"],
                        zone_id=device["zone_id"],
                        protocole="mqtt",
                        essential=int(device["essential"]),
                        deferrable=int(device["deferrable"]),
                        nominal_w=device["nominal_w"],
                        miroir_presence=int(device.get("miroir_presence", False)),
                        fin_avant_heure=device.get("fin_avant_heure"),
                        duree_cycle_min=device.get("duree_cycle_min"),
                    )
                )
                for cap in device["capacites"]:
                    db.add(
                        CapaciteRow(
                            equipement_id=device["id"],
                            nom=cap["nom"],
                            unite=cap["unite"],
                            vmin=cap["min"],
                            vmax=cap["max"],
                            commandable=int(cap["commandable"]),
                        )
                    )
            for jour in OBSERVATION_JOURS:
                for (heure, minute), actions in OBSERVATION_ACTIONS.items():
                    for equipement_id, capacite, valeur in actions:
                        db.add(
                            ObservationRow(
                                jour=jour,
                                heure=heure,
                                minute=minute,
                                equipement_id=equipement_id,
                                capacite=capacite,
                                valeur=valeur,
                            )
                        )
            db.commit()

    def maison(self) -> dict:
        with self.Session() as db:
            row = db.get(MaisonRow, 1)
            return {
                "nom": row.nom,
                "budget_kwh": row.budget_kwh,
                "deja_kwh": row.deja_kwh,
                "regle_arbitrage": row.regle_arbitrage,
                "heures_calmes": row.heures_calmes,
                "poids_confort": row.poids_confort if row.poids_confort is not None else 0.45,
                "poids_energie": row.poids_energie if row.poids_energie is not None else 0.35,
                "poids_calme": row.poids_calme if row.poids_calme is not None else 0.2,
                "seuil_confiance": row.seuil_confiance if row.seuil_confiance is not None else 0.52,
            }

    def maj_maison(self, **champs) -> dict:
        with self.Session() as db:
            row = db.get(MaisonRow, 1)
            for cle, valeur in champs.items():
                if valeur is not None and hasattr(row, cle):
                    setattr(row, cle, valeur)
            db.commit()
        return self.maison()

    def zones(self) -> list[dict]:
        with self.Session() as db:
            rows = db.scalars(select(ZoneRow)).all()
            return [{"id": r.id, "nom": r.nom, "etage": r.etage} for r in rows]

    def occupants(self) -> list[dict]:
        with self.Session() as db:
            rows = db.scalars(select(OccupantRow)).all()
            return [
                {
                    "id": r.id,
                    "nom": r.nom,
                    "temperature_preferee": r.temperature_preferee,
                    "zone_id": r.zone_id,
                    "probabilite": 0.5 if r.probabilite is None else r.probabilite,
                    "present": r.zone_id is not None and (r.probabilite or 0) >= 0.45,
                }
                for r in rows
            ]

    def maj_occupant(self, occupant_id: str, zone_id: str | None, probabilite: float | None = None) -> None:
        with self.Session() as db:
            row = db.get(OccupantRow, occupant_id)
            if row is None:
                raise KeyError(occupant_id)
            row.zone_id = zone_id
            if probabilite is None:
                row.probabilite = 0.93 if zone_id else 0.05
            else:
                row.probabilite = probabilite
            db.commit()

    def maj_preference(self, occupant_id: str, temperature: float) -> float:
        with self.Session() as db:
            row = db.get(OccupantRow, occupant_id)
            if row is None:
                raise KeyError(occupant_id)
            row.temperature_preferee = max(17.0, min(24.0, round(float(temperature), 1)))
            db.commit()
            return row.temperature_preferee

    def decroitre_presences(self, facteur: float) -> None:
        with self.Session() as db:
            rows = db.scalars(select(OccupantRow)).all()
            for row in rows:
                if not row.zone_id:
                    continue
                row.probabilite = max(0.02, (row.probabilite or 0.5) * facteur)
                if row.probabilite < 0.2:
                    row.zone_id = None
                    row.probabilite = 0.05
            db.commit()

    def equipements(self) -> list[dict]:
        with self.Session() as db:
            rows = db.scalars(select(EquipementRow)).all()
            resultat = []
            for row in rows:
                caps = db.scalars(select(CapaciteRow).where(CapaciteRow.equipement_id == row.id)).all()
                resultat.append(self._equipement_dict(row, caps))
            return resultat

    def _equipement_dict(self, row: EquipementRow, caps: list[CapaciteRow]) -> dict:
        return {
            "id": row.id,
            "nom": row.nom,
            "zone_id": row.zone_id,
            "protocole": row.protocole,
            "essential": bool(row.essential),
            "deferrable": bool(row.deferrable),
            "nominal_w": row.nominal_w,
            "fin_avant_heure": row.fin_avant_heure,
            "duree_cycle_min": row.duree_cycle_min,
            "miroir_presence": bool(row.miroir_presence),
            "joignable": False,
            "capacites": [
                {
                    "nom": c.nom,
                    "unite": c.unite,
                    "min": c.vmin,
                    "max": c.vmax,
                    "commandable": bool(c.commandable),
                }
                for c in caps
            ],
        }

    def ajouter_equipement(self, data: dict) -> dict:
        with self.Session() as db:
            if db.get(EquipementRow, data["id"]):
                raise ValueError("Un équipement porte déjà cet identifiant.")
            row = EquipementRow(
                id=data["id"],
                nom=data["nom"],
                zone_id=data["zone_id"],
                protocole="mqtt",
                essential=int(data["essential"]),
                deferrable=int(data["deferrable"]),
                nominal_w=data.get("nominal_w", 10),
                miroir_presence=0,
            )
            db.add(row)
            cap_rows = []
            for cap in data["capacites"]:
                cap_row = CapaciteRow(
                    equipement_id=data["id"],
                    nom=cap["nom"],
                    unite=cap["unite"],
                    vmin=cap["min"],
                    vmax=cap["max"],
                    commandable=int(cap["commandable"]),
                )
                db.add(cap_row)
                cap_rows.append(cap_row)
            db.commit()
            for cap_row in cap_rows:
                db.refresh(cap_row)
            db.refresh(row)
            return self._equipement_dict(row, cap_rows)

    def ajouter_releve(self, equipement_id: str, grandeur: str, valeur: float, instant: str) -> None:
        with self.Session() as db:
            db.add(ReleveRow(equipement_id=equipement_id, grandeur=grandeur, valeur=valeur, instant=instant))
            db.commit()
            ids = db.scalars(
                select(ReleveRow.id)
                .where(ReleveRow.equipement_id == equipement_id, ReleveRow.grandeur == grandeur)
                .order_by(ReleveRow.id.desc())
                .offset(40)
            ).all()
            if ids:
                db.query(ReleveRow).filter(ReleveRow.id.in_(ids)).delete(synchronize_session=False)
                db.commit()

    def temperatures(self, equipement_id: str, limite: int = 8) -> list[dict]:
        with self.Session() as db:
            rows = db.scalars(
                select(ReleveRow)
                .where(ReleveRow.equipement_id == equipement_id, ReleveRow.grandeur == "temperature")
                .order_by(ReleveRow.id.desc())
                .limit(limite)
            ).all()
            return [{"instant": r.instant, "valeur": r.valeur} for r in reversed(rows)]

    def sauver_intention(self, data: dict) -> None:
        with self.Session() as db:
            db.add(IntentionRow(**data))
            db.commit()

    def sauver_plan(self, plan: dict, actions: list[dict], trace: dict) -> None:
        with self.Session() as db:
            db.add(PlanRow(
                id=plan["id"],
                intention_id=plan.get("intention_id"),
                routine_id=plan.get("routine_id"),
                cree_le=plan["cree_le"],
                statut=plan["statut"],
                source=plan["source"],
            ))
            for action in actions:
                db.add(ActionRow(plan_id=plan["id"], **action))
            db.add(TraceRow(plan_id=plan["id"], **trace))
            db.commit()

    def maj_plan(self, plan_id: str, **champs) -> None:
        with self.Session() as db:
            row = db.get(PlanRow, plan_id)
            if row is None:
                raise KeyError(plan_id)
            for cle, valeur in champs.items():
                setattr(row, cle, valeur)
            db.commit()

    def ajouter_actions(self, plan_id: str, actions: list[dict]) -> None:
        with self.Session() as db:
            for action in actions:
                db.add(ActionRow(plan_id=plan_id, **action))
            db.commit()

    def maj_trace(self, plan_id: str, raison: str) -> None:
        with self.Session() as db:
            row = db.scalar(select(TraceRow).where(TraceRow.plan_id == plan_id))
            if row:
                row.raison = raison
                db.commit()

    def plans(self, limite: int = 30) -> list[dict]:
        with self.Session() as db:
            rows = db.scalars(select(PlanRow).order_by(PlanRow.cree_le.desc()).limit(limite)).all()
            resultat = []
            for row in rows:
                actions = db.scalars(select(ActionRow).where(ActionRow.plan_id == row.id).order_by(ActionRow.ordre)).all()
                trace = db.scalar(select(TraceRow).where(TraceRow.plan_id == row.id))
                intention = db.get(IntentionRow, row.intention_id) if row.intention_id else None
                routine = db.get(RoutineRow, row.routine_id) if row.routine_id else None
                resultat.append({
                    "id": row.id,
                    "cree_le": row.cree_le,
                    "statut": row.statut,
                    "source": row.source,
                    "intention": None if intention is None else {
                        "type": intention.type,
                        "texte_source": intention.texte_source,
                        "duree_minutes": intention.duree_minutes,
                        "jusqua_heure": intention.jusqua_heure,
                    },
                    "routine": None if routine is None else {"id": routine.id, "libelle": routine.libelle},
                    "actions": [
                        {
                            "equipement_id": a.equipement_id,
                            "capacite": a.capacite,
                            "valeur": a.valeur,
                            "valeur_precedente": a.valeur_precedente,
                            "ordre": a.ordre,
                        }
                        for a in actions
                    ],
                    "trace": None if trace is None else {
                        "raison": trace.raison,
                        "source": trace.source,
                        "mesures": trace.mesures,
                    },
                })
            return resultat

    def plan(self, plan_id: str) -> dict:
        for plan in self.plans(80):
            if plan["id"] == plan_id:
                return plan
        raise KeyError(plan_id)

    def observations(self) -> list[dict]:
        with self.Session() as db:
            rows = db.scalars(select(ObservationRow)).all()
            return [
                {
                    "jour": r.jour,
                    "heure": r.heure,
                    "minute": r.minute,
                    "equipement_id": r.equipement_id,
                    "capacite": r.capacite,
                    "valeur": r.valeur,
                }
                for r in rows
            ]

    def routines(self) -> list[dict]:
        with self.Session() as db:
            rows = db.scalars(select(RoutineRow).order_by(RoutineRow.heure, RoutineRow.minute)).all()
            return [self._routine_dict(r) for r in rows]

    def _routine_dict(self, row: RoutineRow) -> dict:
        return {
            "id": row.id,
            "libelle": row.libelle,
            "recurrence": row.recurrence,
            "confiance": row.confiance,
            "statut": row.statut,
            "heure": row.heure,
            "minute": row.minute,
            "signature": row.signature,
            "actions": json.loads(row.actions_json),
        }

    def routine_par_signature(self, signature: str) -> dict | None:
        with self.Session() as db:
            row = db.scalar(select(RoutineRow).where(RoutineRow.signature == signature))
            return None if row is None else self._routine_dict(row)

    def oublier_proposees(self) -> None:
        with self.Session() as db:
            db.query(RoutineRow).filter(RoutineRow.statut == "proposee").delete(synchronize_session=False)
            db.commit()

    def sauver_routine(self, data: dict) -> dict:
        with self.Session() as db:
            row = RoutineRow(
                id=data["id"],
                libelle=data["libelle"],
                recurrence=data["recurrence"],
                confiance=data["confiance"],
                statut=data["statut"],
                heure=data["heure"],
                minute=data["minute"],
                signature=data["signature"],
                actions_json=json.dumps(data["actions"]),
            )
            db.add(row)
            db.commit()
            db.refresh(row)
            return self._routine_dict(row)

    def maj_routine(self, routine_id: str, **champs) -> dict:
        with self.Session() as db:
            row = db.get(RoutineRow, routine_id)
            if row is None:
                raise KeyError(routine_id)
            if "actions" in champs:
                row.actions_json = json.dumps(champs.pop("actions"))
            for cle, valeur in champs.items():
                setattr(row, cle, valeur)
            db.commit()
            db.refresh(row)
            return self._routine_dict(row)


def maintenant() -> str:
    return datetime.now().isoformat(timespec="seconds")
