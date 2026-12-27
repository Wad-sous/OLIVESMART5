"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { farmHarvestApi } from "@/lib/services/farmHarvestApi";
import { forecastPlanningApi } from "@/lib/services/forecastPlanningApi";
import { buildParcelNameMap, formatInteger, formatNumber } from "@/lib/formatters";
import type { ForecastItem, ParcelItem, PlanBundle } from "@/types/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { IconCalendar, IconScale, IconUsers } from "@/components/ui/Icons";

function PlanningContent() {
  const { token, user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialYearParam = Number(searchParams.get("year"));
  const initialForecastId = searchParams.get("forecastId") || "";

  const [campaignYear, setCampaignYear] = useState(
    Number.isFinite(initialYearParam) && initialYearParam > 1990 ? initialYearParam : 2021
  );
  const [parcels, setParcels] = useState<ParcelItem[]>([]);
  const [forecasts, setForecasts] = useState<ForecastItem[]>([]);
  const [selectedForecastId, setSelectedForecastId] = useState(initialForecastId);
  const [plans, setPlans] = useState<PlanBundle[]>([]);
  const [fetching, setFetching] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!token) return;
    setFetching(true);
    setError(null);
    try {
      const [ps, fs, pls] = await Promise.all([
        farmHarvestApi.listParcels(token),
        forecastPlanningApi.listForecasts(token),
        forecastPlanningApi.listPlans(campaignYear, token),
      ]);
      setParcels(ps);
      const completed = fs.filter((f) => f.status === "TERMINE");
      setForecasts(completed);
      setPlans(pls);
      if (completed.length > 0) {
        const exists = completed.some((f) => f.id === selectedForecastId);
        if (!exists) setSelectedForecastId(completed[0].id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur de chargement.");
    } finally {
      setFetching(false);
    }
  }, [token, campaignYear, selectedForecastId]);

  useEffect(() => {
    if (!loading && !token) router.push("/login");
    if (token) loadData();
  }, [loading, token, router, loadData]);

  const getParcelName = useMemo(() => buildParcelNameMap(parcels), [parcels]);

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const fc = forecasts.find((f) => f.id === selectedForecastId);
    if (!fc) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await forecastPlanningApi.generatePlan(
        {
          parcelId: fc.parcelId,
          campaignYear: fc.campaignYear,
          forecastId: fc.id,
        },
        token
      );
      setCampaignYear(fc.campaignYear);
      setNotice(
        `3 scénarios générés pour ${getParcelName(fc.parcelId)} (campagne ${fc.campaignYear}).`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de la génération du plan.");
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

  const canGenerate = ["AGRONOME", "ADMIN"].includes(user.role);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Planification de campagne (P3)"
        description="Comparaison des scénarios Prudent, Médian et Optimiste à partir des prévisions terminées."
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="plan-year" className="text-xs font-medium text-slate-600">
              Campagne :
            </label>
            <input
              id="plan-year"
              type="number"
              value={campaignYear}
              onChange={(e) => setCampaignYear(Number(e.target.value))}
              className="border border-slate-300 rounded-md px-2.5 py-1.5 text-sm w-24 bg-white"
            />
          </div>
        }
      />

      {error && <Alert variant="error">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      {canGenerate && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Générer les 3 scénarios logistiques</CardTitle>
              <CardDescription>
                Sélectionnez une prévision au statut Terminé pour calculer les besoins en main-d&apos;œuvre
                et durée de récolte.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={generate} className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[260px]">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Prévision terminée
                </label>
                <select
                  value={selectedForecastId}
                  onChange={(e) => setSelectedForecastId(e.target.value)}
                  className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm bg-white"
                >
                  {forecasts.length === 0 && (
                    <option value="">Aucune prévision terminée</option>
                  )}
                  {forecasts.map((f) => (
                    <option key={f.id} value={f.id}>
                      {getParcelName(f.parcelId)} — {f.campaignYear} (
                      {formatNumber(f.predictedYieldKgHa, 1)} kg/ha)
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" loading={busy} disabled={!selectedForecastId}>
                Générer les scénarios
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {fetching ? (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-6">
          <Spinner /> Chargement des plans...
        </div>
      ) : plans.length === 0 ? (
        <Card>
          <EmptyState
            title={`Aucun plan pour la campagne ${campaignYear}`}
            description="Sélectionnez une prévision terminée ci-dessus pour générer les scénarios prudent, médian et optimiste."
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {plans.map((b) => (
            <Card key={b.plan.id}>
              <CardHeader>
                <div>
                  <CardTitle>
                    {getParcelName(b.plan.parcelId)} — Campagne {b.plan.campaignYear}
                  </CardTitle>
                  <CardDescription>
                    Surface retenue : {formatNumber(b.plan.areaHa, 2)} ha
                  </CardDescription>
                </div>
                <Badge variant="neutral">{b.scenarios.length} scénarios</Badge>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {b.scenarios.map((s) => {
                    const isMedian = s.scenarioType === "MEDIAN";
                    return (
                      <div
                        key={s.id}
                        className={`p-4 rounded-lg border space-y-3 ${
                          isMedian
                            ? "border-emerald-400 bg-emerald-50/30 shadow-sm"
                            : "border-slate-200 bg-slate-50/60"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {s.scenarioType}
                          </span>
                          {isMedian && <Badge variant="success">Référence</Badge>}
                        </div>

                        <div>
                          <p className="text-xs text-slate-500">Rendement estimé</p>
                          <p className="text-xl font-semibold text-slate-900 tabular-nums">
                            {formatNumber(s.yieldKgHa, 1)}{" "}
                            <span className="text-xs font-normal text-slate-500">kg/ha</span>
                          </p>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-slate-200/70 text-xs text-slate-700">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-slate-600">
                              <IconScale className="w-3.5 h-3.5" /> Volume estimé
                            </span>
                            <strong className="tabular-nums">
                              {formatNumber(s.estimatedKg, 0)} kg (
                              {formatNumber(s.estimatedKg / 1000, 2)} t)
                            </strong>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-slate-600">
                              <IconUsers className="w-3.5 h-3.5" /> Ouvriers requis
                            </span>
                            <strong className="tabular-nums">
                              {formatInteger(s.estimatedWorkers)}
                            </strong>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-slate-600">
                              <IconCalendar className="w-3.5 h-3.5" /> Durée estimée
                            </span>
                            <strong className="tabular-nums">
                              {formatInteger(s.estimatedDays)} jour(s)
                            </strong>
                          </div>
                        </div>

                        {s.logisticsNotes && (
                          <p className="text-xs text-slate-500 pt-2 border-t border-slate-200/70 leading-relaxed">
                            {s.logisticsNotes}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PlanningPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 text-sm text-slate-500 py-8">
          <Spinner /> Chargement de la planification...
        </div>
      }
    >
      <PlanningContent />
    </Suspense>
  );
}
