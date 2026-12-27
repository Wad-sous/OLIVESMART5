"use client";

import Link from "next/link";
import type { Role } from "@/types/api";
import { IconArrowRight } from "./ui/Icons";

interface Step {
  num: string;
  title: string;
  description: string;
  href: string;
  roles: Role[];
}

const STEPS: Step[] = [
  {
    num: "01",
    title: "Parcelles & Exploitations",
    description: "Cartographier les parcelles PostGIS (P1).",
    href: "/",
    roles: ["AGRICULTEUR", "AGRONOME", "DATA_SCIENTIST", "ADMIN"],
  },
  {
    num: "02",
    title: "Récoltes & Validation",
    description: "Déclarer et valider les rendements (P1).",
    href: "/harvests",
    roles: ["AGRICULTEUR", "AGRONOME", "DATA_SCIENTIST", "ADMIN"],
  },
  {
    num: "03",
    title: "Données & Modèle ML",
    description: "Importer le CSV et entraîner XGBoost.",
    href: "/data",
    roles: ["DATA_SCIENTIST", "ADMIN"],
  },
  {
    num: "04",
    title: "Prévisions & Scénarios",
    description: "Intervalle 90 %, SHAP (P2) & plans (P3).",
    href: "/forecasts",
    roles: ["AGRICULTEUR", "AGRONOME", "DATA_SCIENTIST", "ADMIN"],
  },
];

export function WorkflowStepper({ role }: { role: Role }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {STEPS.map((step) => {
        const allowed = step.roles.includes(role);
        const content = (
          <div
            className={`h-full p-4 rounded-lg border transition-colors ${
              allowed
                ? "bg-white border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/30"
                : "bg-slate-50 border-slate-200/70 opacity-60"
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                Étape {step.num}
              </span>
              {allowed && <IconArrowRight className="w-3.5 h-3.5 text-slate-400" />}
            </div>
            <p className="text-sm font-semibold text-slate-900">{step.title}</p>
            <p className="text-xs text-slate-500 mt-0.5">{step.description}</p>
          </div>
        );

        return allowed ? (
          <Link key={step.num} href={step.href} className="block">
            {content}
          </Link>
        ) : (
          <div key={step.num} title="Accès réservé à un autre rôle">
            {content}
          </div>
        );
      })}
    </div>
  );
}
