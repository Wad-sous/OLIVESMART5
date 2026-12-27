"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { farmHarvestApi } from "@/lib/services/farmHarvestApi";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { IconLeaf } from "@/components/ui/Icons";

const DEMO_ACCOUNTS = [
  {
    username: "farmer1",
    password: "farmer123",
    role: "AGRICULTEUR",
    desc: "Ses parcelles, déclarations P1, prévisions P2",
  },
  {
    username: "agronomist1",
    password: "agro123",
    role: "AGRONOME",
    desc: "Exploitations, parcelles, validation P1, plans P3",
  },
  {
    username: "ds1",
    password: "ds123",
    role: "DATA_SCIENTIST",
    desc: "CSV, NASA/FAOSTAT, entraînement XGBoost",
  },
  {
    username: "admin1",
    password: "admin123",
    role: "ADMIN",
    desc: "Accès complet + gestion des utilisateurs",
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const data = await farmHarvestApi.login(username.trim(), password);
      login(data.token);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Identifiants invalides ou service indisponible.");
    } finally {
      setSubmitting(false);
    }
  };

  const applyDemo = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setError(null);
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center py-6">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Panneau gauche : présentation */}
        <div className="bg-slate-900 text-slate-100 p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-8">
              <span className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                <IconLeaf className="w-5 h-5" />
              </span>
              <div>
                <p className="font-semibold text-base leading-tight">OliveSmart</p>
                <p className="text-[11px] text-slate-400 tracking-wider uppercase">OLV-5</p>
              </div>
            </div>

            <h1 className="text-2xl font-semibold leading-snug text-white">
              Pilotage parcellaire &amp; prévision du rendement oléicole
            </h1>
            <p className="text-sm text-slate-300 mt-3 leading-relaxed">
              Une interface claire pour suivre le cycle complet de vos oliveraies, de la
              déclaration terrain jusqu&apos;à la planification de campagne.
            </p>

            <ul className="mt-8 space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-semibold text-xs mt-0.5">P1</span>
                <span>Exploitations, parcelles PostGIS et validation agronomique des récoltes.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-semibold text-xs mt-0.5">P2</span>
                <span>Données climatiques, modèle XGBoost, intervalle conforme 90 % et SHAP.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-semibold text-xs mt-0.5">P3</span>
                <span>Scénarios prudent, médian, optimiste et alertes d&apos;écart (&gt; 15 %).</span>
              </li>
            </ul>
          </div>

          <p className="text-xs text-slate-400 mt-8 pt-4 border-t border-slate-800">
            Authentification sécurisée JWT RS256 · Estimations ML à l&apos;échelle nationale.
          </p>
        </div>

        {/* Panneau droit : formulaire */}
        <div className="p-8 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-900">Connexion</h2>
            <p className="text-sm text-slate-500 mt-1">
              Saisissez vos identifiants ou choisissez un compte de démonstration.
            </p>
          </div>

          {error && (
            <Alert variant="error" className="mb-4">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Nom d&apos;utilisateur
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                placeholder="ex. agronomist1"
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Mot de passe
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>

            <Button type="submit" loading={submitting} className="w-full py-2.5">
              {submitting ? "Connexion en cours..." : "Se connecter"}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-xs font-medium text-slate-600 mb-2.5">
              Comptes de démonstration (remplissage en 1 clic)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => applyDemo(acc.username, acc.password)}
                  className="text-left p-2.5 rounded-md border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-slate-900 font-mono">
                      {acc.username}
                    </span>
                    <span className="text-[10px] font-medium text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded">
                      {acc.role}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-tight">{acc.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
