import type { IrrigationMode, ParcelItem, PlausibilityStatus, Role } from "@/types/api";

export type BadgeVariant = "neutral" | "success" | "warning" | "danger";

export const NATIONAL_DISCLAIMER =
  "Estimation à l'échelle nationale, pas une mesure propre à la parcelle.";

export const DATASET_COUNTRIES = [
  "Morocco",
  "Spain",
  "Italy",
  "Tunisia",
  "Greece",
  "Turkey",
  "Portugal",
  "Algeria",
  "Egypt",
  "Syria",
] as const;

export function formatNumber(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatInteger(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(value);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("fr-FR", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(d);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("fr-FR", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function buildParcelNameMap(parcels: ParcelItem[]): (id: string) => string {
  const map = new Map(parcels.map((p) => [p.id, p.name]));
  return (id: string) => map.get(id) ?? `Parcelle ${id.slice(0, 8)}`;
}

export function computePlausibility(yieldKgHa: number): PlausibilityStatus {
  if (yieldKgHa < 200 || yieldKgHa > 15000) return "ANOMALIE";
  if (yieldKgHa < 500 || yieldKgHa > 10000) return "AVERTISSEMENT";
  return "OK";
}

export function statusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case "OK":
    case "VALIDEE":
    case "TERMINE":
      return "success";
    case "EN_ATTENTE":
    case "EN_COURS":
    case "AVERTISSEMENT":
      return "warning";
    case "ANOMALIE":
    case "REJETEE":
    case "ECHEC":
      return "danger";
    default:
      return "neutral";
  }
}

export function statusLabel(status: string): string {
  switch (status) {
    case "EN_ATTENTE":
      return "En attente";
    case "EN_COURS":
      return "En cours";
    case "VALIDEE":
      return "Validée";
    case "REJETEE":
      return "Rejetée";
    case "TERMINE":
      return "Terminé";
    case "ECHEC":
      return "Échec";
    case "AVERTISSEMENT":
      return "Avertissement";
    case "ANOMALIE":
      return "Anomalie";
    case "OK":
      return "Conforme";
    default:
      return status;
  }
}

export function irrigationLabel(mode: IrrigationMode | string): string {
  switch (mode) {
    case "GOUTTE_A_GOUTTE":
      return "Goutte-à-goutte";
    case "GRAVITAIRE":
      return "Gravitaire";
    case "PLUVIAL":
      return "Pluvial";
    default:
      return mode;
  }
}

export function roleLabel(role: Role | string): string {
  switch (role) {
    case "AGRICULTEUR":
      return "Agriculteur";
    case "AGRONOME":
      return "Agronome";
    case "DATA_SCIENTIST":
      return "Data Scientist";
    case "ADMIN":
      return "Administrateur";
    default:
      return role;
  }
}

export function horizonLabel(months: number): string {
  switch (months) {
    case 6:
      return "6 mois (1er mai)";
    case 3:
      return "3 mois (1er août)";
    case 1:
      return "1 mois (1er octobre)";
    default:
      return `${months} mois`;
  }
}
