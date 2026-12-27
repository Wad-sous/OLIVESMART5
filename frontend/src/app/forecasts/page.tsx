"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { farmHarvestApi } from "@/lib/services/farmHarvestApi";
import { forecastPlanningApi } from "@/lib/services/forecastPlanningApi";
import {
  buildParcelNameMap,
  DATASET_COUNTRIES,
  formatDate,
  formatNumber,
  horizonLabel,
  NATIONAL_DISCLAIMER,
  statusBadgeVariant,
  statusLabel,
} from "@/lib/formatters";
import type { ForecastItem, ParcelItem } from "@/types/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { ConformalRangeBar } from "@/components/charts/ConformalRangeBar";
import { ShapImpactChart } from "@/components/charts/ShapImpactChart";
import { IconArrowRight, IconRefresh } from "@/components/ui/Icons";

export default function ForecastsPage() {
  const { token, user, loading } = useAuth();
  const router = useRouter();

  const [parcels, setParcels] = useState<ParcelItem[]>([]);
  const [forecasts, setForecasts] = useState<ForecastItem[]>([]);
  const [parcelId, setParcelId] = useState("");
  const [campaignYear, setCampaignYear] = useState(2021);
  const [horizonMonths, setHorizonMonths] = useState(6);
  const [country, setCountry] = useState("Morocco");
  const [fetching, setFetching] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!token) return;
    try {
      const [ps, fs] = await Promise.all([
        farmHarvestApi.listParcels(token),
        forecastPlanningApi.listForecasts(token),
      ]);
      setParcels(ps);
      setForecasts(fs);
      if (!parcelId && ps.length > 0) setParcelId(ps[0].id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur de chargement des prévisions.");
    } finally {
      setFetching(false);
    }
  }, [token, parcelId]);

  useEffect(() => {
    if (!loading && !token) router.push("/login");
    if (token) loadAll();
  }, [loading, token, router, loadAll]);

  const hasPending = forecasts.some((f) => f.status === "EN_ATTENTE");

  useEffect(() => {
    if (!token || !hasPending) return;
    const id = setInterval(loadAll, 2000);
    return () => clearInterval(id);
  }, [hasPending, token, loadAll]);

  const getParcelName = useMemo(() => buildParcelNameMap(parcels), [parcels]);

  const requestForecast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !parcelId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await forecastPlanningApi.requestForecast(
        { parcelId, campaignYear, horizonMonths, country: country.trim() },
        token
      );
      setNotice(
        `Demande acceptée (HTTP 202 — ${getParcelName(created.parcelId)}). Calcul ML asynchrone en cours...`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de la demande de prévision.");
    } finally {
      setBusy(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500 py-8">
        <Spinner /> Chargement...
      </div>
    );
  }

  const canPlan = ["AGRONOME", "ADMIN"].includes(user.role);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prévisions de rendement (P2)"
        description="Estimation asynchrone XGBoost avec intervalle conforme à 90 % et explication SHAP."
        actions={
          <Button variant="outline" size="sm" onClick={loadAll}>
            <IconRefresh className="w-3.5 h-3.5" />
            Actualiser
          </Button>
        }
      />

      <Alert variant="warning" title="Portée de la prévision">
        {NATIONAL_DISCLAIMER}
      </Alert>

      {error && <Alert variant="error">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Lancer une prévision (202 Accepted)</CardTitle>
            <CardDescription>
              Les dates de prévision sont figées par horizon afin d&apos;éviter toute fuite
              temporelle (novembre N-1 → strictement avant la date cible).
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={requestForecast}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Parcelle</label>
              <select
                value={parcelId}
                onChange={(e) => setParcelId(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm bg-white"
                required
              >
                {parcels.length === 0 && <option value="">Aucune parcelle</option>}
                {parcels.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Campagne</label>
              <input
                type="number"
                value={campaignYear}
                onChange={(e) => setCampaignYear(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Horizon</label>
              <select
                value={horizonMonths}
                onChange={(e) => setHorizonMonths(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm bg-white"
              >
                <option value={6}>6 mois (1er mai)</option>
                <option value={3}>3 mois (1er août)</option>
                <option value={1}>1 mois (1er octobre)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pays (modèle national)
              </label>
              <input
                type="text"
                list="dataset-countries"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm"
                required
              />
              <datalist id="dataset-countries">
                {DATASET_COUNTRIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <Button type="submit" loading={busy} disabled={!parcelId} className="w-full">
              Lancer la prévision
            </Button>
          </form>
        </CardContent>
      </Card>

      {fetching ? (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-6">
          <Spinner /> Chargement des prévisions...
        </div>
      ) : forecasts.length === 0 ? (
        <Card>
          <EmptyState
            title="Aucune prévision disponible"
            description="Lancez votre première prévision ci-dessus (assurez-vous que le modèle XGBoost a été entraîné dans Données & ML)."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {forecasts.map((f) => (
            <Card key={f.id}>
              <CardHeader>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>
                      {getParcelName(f.parcelId)} — Campagne {f.campaignYear}
                    </CardTitle>
                    <Badge variant={statusBadgeVariant(f.status)}>
                      {statusLabel(f.status)}
                    </Badge>
                  </div>
                  <CardDescription>
                    Horizon {horizonLabel(f.horizonMonths)} · Pays : {f.country} · Date cible :{" "}
                    {formatDate(f.forecastDate)}
                    {f.modelVersion ? ` · Modèle ${f.modelVersion}` : ""}
                  </CardDescription>
                </div>

                {f.status === "TERMINE" && canPlan && (
                  <Link
                    href={`/planning?forecastId=${encodeURIComponent(f.id)}&year=${f.campaignYear}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-md transition-colors"
                  >
                    Planifier la campagne (P3)
                    <IconArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </CardHeader>

              <CardContent className="space-y-4">
                {f.status === "EN_ATTENTE" && (
                  <div className="flex items-center gap-2 text-sm text-slate-600 py-2">
                    <Spinner className="w-4 h-4 text-emerald-700" />
                    Calcul ML asynchrone en cours via RabbitMQ... (rafraîchissement automatique)
                  </div>
                )}

                {f.status === "ECHEC" && (
                  <Alert variant="error">
                    Échec du calcul : {f.errorMessage || "Erreur inconnue."}
                  </Alert>
                )}

                {f.status === "TERMINE" &&
                  f.predictedYieldKgHa !== null &&
                  f.lowerBound90 !== null &&
                  f.upperBound90 !== null && (
                    <div className="space-y-5">
                      <ConformalRangeBar
                        lower={f.lowerBound90}
                        predicted={f.predictedYieldKgHa}
                        upper={f.upperBound90}
                        baselineY1={f.baselineY1KgHa}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                        <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                          <p className="text-xs text-slate-500">Prévision XGBoost</p>
                          <p className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                            {formatNumber(f.predictedYieldKgHa, 1)}{" "}
                            <span className="text-xs font-normal text-slate-500">kg/ha</span>
                          </p>
                        </div>
                        <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                          <p className="text-xs text-slate-500">Baseline y1 (campagne N-1)</p>
                          <p className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                            {f.baselineY1KgHa !== null
                              ? `${formatNumber(f.baselineY1KgHa, 1)} kg/ha`
                              : "N/A"}
                          </p>
                        </div>
                        <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                          <p className="text-xs text-slate-500">Intervalle conforme 90 %</p>
                          <p className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                            [{formatNumber(f.lowerBound90, 0)} ; {formatNumber(f.upperBound90, 0)}]
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                {f.warnings && f.warnings.length > 0 && (
                  <Alert variant="warning" title="Avertissements du modèle actif">
                    <ul className="list-disc pl-4 space-y-0.5 text-xs">
                      {f.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </Alert>
                )}

                {f.shapValues && Object.keys(f.shapValues).length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <ShapImpactChart values={f.shapValues} />
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
