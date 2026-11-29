import { Activity, Bell, Droplet, Droplets, Flame, Lightbulb, Lock, Plug, Power, Thermometer, Refrigerator } from "lucide-react";
import type { LucideProps } from "lucide-react";
import type { Equipement } from "../types";

export function EquipementIcone({ equipement, ...props }: { equipement: Equipement } & LucideProps) {
  const noms = new Set(equipement.capacites.map((c) => c.nom));
  if (noms.has("setpoint")) return <Thermometer {...props} />;
  if (noms.has("lock")) return <Lock {...props} />;
  if (noms.has("smoke")) return <Flame {...props} />;
  if (noms.has("leak")) return <Droplets {...props} />;
  if (noms.has("water_valve")) return <Droplet {...props} />;
  if (noms.has("alert")) return <Bell {...props} />;
  if (noms.has("presence")) return <Activity {...props} />;
  if (noms.has("brightness")) return <Lightbulb {...props} />;
  if (equipement.essential && noms.has("power")) return <Refrigerator {...props} />;
  if (equipement.deferrable) return <Plug {...props} />;
  return <Power {...props} />;
}
