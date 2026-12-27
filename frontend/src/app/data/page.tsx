"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { farmHarvestApi } from "@/lib/services/farmHarvestApi";
import { dataFeatureApi } from "@/lib/services/dataFeatureApi";
import { mlWorkerApi } from "@/lib/services/mlWorkerApi";
import {
  formatDateTime,
  formatNumber,
  NATIONAL_DISCLAIMER,
  statusBadgeVariant,
  statusLabel,
} from "@/lib/formatters";
import type { DataIngestionJob, MlHealth, MlMetrics, ParcelItem } from "@/types/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { IconRefresh } from "@/components/ui/Icons";

export default function DataMlPage() {
  const { token, user, loading } = useAuth();
  const router = useRouter();

  const [parcels, setParcels] = useState<ParcelItem[]>([]);
  const [jobs, setJobs] = useState<DataIngestionJob[]>([]);
  const [health, setHealth] = useState<MlHealth | null>(null);
  const [metrics, setMetrics] = useState<MlMetrics | null>(null);

  // CSV upload optionnel
  const [csvFile, setCsvFile] = useState<File | null>(null);

  // NASA POWER
  const [parcelId, setParcelId] = useState("");
  const [startDate, setStartDate] = useState("2020-11-01");
  const [endDate, setEndDate] = useState("2021-10-31");

  // FAOSTAT
  const [countryCode, setCountryCode] = useState("143");
  const [faoStartYear, setFaoStartYear] = useState(1995);
  const [faoEndYear, setFaoEndYear] = useState(1997);

  const [busy, setBusy] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!token) return;
    try {
      const [ps, js] = await Promise.all([
        farmHarvestApi.listParcels(token),
        dataFeatureApi.listJobs(token),
      ]);
      setParcels(ps);
      setJobs([...js].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)));
      if (!parcelId && ps.length > 0) setParcelId(ps[0].id);
    } catch {
      // ignore initial partial errors
    }

    mlWorkerApi
      .getHealth()
      .then(setHealth)
      .catch(() => setHealth(null));

    mlWorkerApi
      .getMetrics(token)
      .then(setMetrics)
      .catch(() => setMetrics(null));
  }, [token, parcelId]);

  useEffect(() => {
    if (!loading && !token) router.push("/login");
    if (token) loadAll();
  }, [loading, token, router, loadAll]);

  const handleImportCsv = async () => {
    if (!token) return;
    setBusy("csv");
    setError(null);
    setStatusMsg(null);
    try {
      const res = await dataFeatureApi.importCsv(token, csvFile);
      setStatusMsg(
        `Import CSV terminé (${res.sourceFile}) : ${res.validCampaignsCount} campagnes valides, ${res.trainingRowsStored} lignes stockées. ${res.note}`
      );
      setCsvFile(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de l'import CSV.");
    } finally {
      setBusy(null);
    }
  };

  const handleSyncNasa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !parcelId) return;
    setBusy("nasa");
    setError(null);
    setStatusMsg(null);
    try {
      const res = await dataFeatureApi.syncNasaPower(
        { parcelId, startDate, endDate },
        token
      );
      setStatusMsg(
        `Synchronisation NASA POWER (${statusLabel(res.status)}) : ${res.recordsCount} observation(s) insérée(s).`
      );
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiError ? `${err.code} : ${err.message}` : "Erreur NASA POWER."
      );
    } finally {
      setBusy(null);
    }
  };

  const handleSyncFaostat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusy("fao");
    setError(null);
    setStatusMsg(null);
    try {
      const res = await dataFeatureApi.syncFaostat(
        { countryCode: countryCode.trim(), startYear: faoStartYear, endYear: faoEndYear },
        token
      );
      setStatusMsg(
        `Synchronisation FAOSTAT (${statusLabel(res.status)}) : ${res.recordsCount} ligne(s).`
      );
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiError ? `${err.code} : ${err.message}` : "Erreur FAOSTAT."
      );
    } finally {
      setBusy(null);
    }
  };

  const handleTrainModel = async () => {
    if (!token) return;
    setBusy("train");
    setError(null);
    setStatusMsg(null);
    try {
      const m = await mlWorkerApi.trainModel(token);
      setMetrics(m);
      setStatusMsg(
        `Entraînement terminé (${m.modelVersion}). Couverture réelle 90 % : ${(
          m.actualCoverage90 * 100
        ).toFixed(1)} %.`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de l'entraînement ML.");
    } finally {
      setBusy(null);
    }
  };

  if (loading || !user) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500 py-8">
        <Spinner /> Chargement...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Données & Entraînement ML"
        description="Pipeline guidé en 3 étapes : import CSV, synchronisation des sources externes et entraînement XGBoost."
        actions={
          <>
            {health ? (
              <Badge variant={health.modelLoaded ? "success" : "warning"}>
                ML Worker : {health.modelLoaded ? "Modèle prêt" : "Non entraîné"}
              </Badge>
            ) : (
              <Badge variant="danger">ML Worker hors ligne</Badge>
            )}
            <Button variant="outline" size="sm" onClick={loadAll}>
              <IconRefresh className="w-3.5 h-3.5" />
              Actualiser
            </Button>
          </>
        }
      />

      {error && <Alert variant="error">{error}</Alert>}
      {statusMsg && <Alert variant="success">{statusMsg}</Alert>}

      {/* 3 étapes du pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Étape 1 : CSV */}
        <Card className="flex flex-col">
          <CardHeader>
            <div>
              <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide">
                Étape 1
              </span>
              <CardTitle>Import CSV dataset_10pays</CardTitle>
              <CardDescription>
                Utilise le fichier serveur par défaut ou un fichier local (.csv).
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <p className="text-xs text-slate-600">
                Applique le réalignement Maroc (recolte == annee_fao, non confirmé par FAOSTAT
                QCL). Le CSV brut n&apos;est jamais modifié.
              </p>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-md file:border file:border-slate-300 file:text-xs file:font-medium file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100"
              />
            </div>
            <Button
              onClick={handleImportCsv}
              loading={busy === "csv"}
              disabled={busy !== null}
              className="w-full"
            >
              {csvFile ? `Importer ${csvFile.name}` : "Importer CSV serveur"}
            </Button>
          </CardContent>
        </Card>

        {/* Étape 2 : FAOSTAT */}
        <Card className="flex flex-col">
          <CardHeader>
            <div>
              <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide">
                Étape 2a
              </span>
              <CardTitle>Synchronisation FAOSTAT QCL</CardTitle>
              <CardDescription>Rendements nationaux de référence.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between">
            <form onSubmit={handleSyncFaostat} className="space-y-3 h-full flex flex-col justify-between">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Code pays
                  </label>
                  <input
                    type="text"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    required
                    className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Début
                  </label>
                  <input
                    type="number"
                    value={faoStartYear}
                    onChange={(e) => setFaoStartYear(Number(e.target.value))}
                    required
                    className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Fin
                  </label>
                  <input
                    type="number"
                    value={faoEndYear}
                    onChange={(e) => setFaoEndYear(Number(e.target.value))}
                    required
                    className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                  />
                </div>
              </div>
              <Button
                type="submit"
                variant="outline"
                loading={busy === "fao"}
                disabled={busy !== null}
                className="w-full"
              >
                Synchroniser FAOSTAT
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Étape 3 : Entraînement ML */}
        <Card className="flex flex-col">
          <CardHeader>
            <div>
              <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide">
                Étape 3
              </span>
              <CardTitle>Entraînement XGBoost</CardTitle>
              <CardDescription>
                Split temporel strict (train / calibration / test par année).
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between space-y-4">
            <p className="text-xs text-slate-600">
              Récupère le dataset via <code>data-feature-service</code>, calibre l&apos;intervalle
              conforme à 90 % et compare à la baseline <code>y1</code>.
            </p>
            <Button
              onClick={handleTrainModel}
              loading={busy === "train"}
              disabled={busy !== null}
              className="w-full"
            >
              Lancer l&apos;entraînement
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Étape 2b : NASA POWER */}
      <Card>
        <CardHeader>
          <div>
            <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide">
              Étape 2b
            </span>
            <CardTitle>Synchronisation climatique NASA POWER</CardTitle>
            <CardDescription>
              Récupère les observations météo mensuelles autour du centroïde d&apos;une parcelle.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSyncNasa}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Début</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Fin</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm"
                required
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              loading={busy === "nasa"}
              disabled={busy !== null || !parcelId}
              className="w-full"
            >
              Synchroniser NASA POWER
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Métriques du modèle actif */}
      {metrics && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Modèle actif : {metrics.modelVersion}</CardTitle>
              <CardDescription>
                {metrics.samplesCount} campagnes — Split : {metrics.splitSizes.train} train /{" "}
                {metrics.splitSizes.calibration} calibration / {metrics.splitSizes.test} test
              </CardDescription>
            </div>
            <Badge variant="warning">{NATIONAL_DISCLAIMER}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">MAE (XGBoost vs y1)</p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                  {formatNumber(metrics.mae, 1)}
                </p>
                <p className="text-xs text-slate-500">Baseline y1 : {formatNumber(metrics.baselineY1Mae, 1)}</p>
              </div>
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">RMSE (XGBoost vs y1)</p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                  {formatNumber(metrics.rmse, 1)}
                </p>
                <p className="text-xs text-slate-500">
                  Baseline y1 : {formatNumber(metrics.baselineY1Rmse, 1)}
                </p>
              </div>
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Couverture réelle 90 %</p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                  {formatNumber(metrics.actualCoverage90 * 100, 1)} %
                </p>
                <p className="text-xs text-slate-500">
                  Quantile q90 : ±{formatNumber(metrics.conformalQ90, 0)} kg/ha
                </p>
              </div>
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">R² (test)</p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                  {metrics.r2 !== null ? formatNumber(metrics.r2, 3) : "—"}
                </p>
                <p className="text-xs text-slate-500">Années test : {metrics.splitYears.test}</p>
              </div>
            </div>

            {metrics.limitations && metrics.limitations.length > 0 && (
              <Alert variant="warning" title="Limites méthodologiques connues">
                <ul className="list-disc pl-4 space-y-0.5 text-xs">
                  {metrics.limitations.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {/* Historique des jobs d'ingestion */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Historique des jobs d&apos;ingestion ({jobs.length})</CardTitle>
            <CardDescription>Journal des imports CSV et synchronisations externes.</CardDescription>
          </div>
        </CardHeader>
        {jobs.length === 0 ? (
          <EmptyState
            title="Aucun job enregistré"
            description="Lancez un import CSV ou une synchronisation externe pour voir l'historique."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                  <th className="px-4 py-3 font-medium text-right">Lignes</th>
                  <th className="px-4 py-3 font-medium">Démarré le</th>
                  <th className="px-4 py-3 font-medium">Terminé le</th>
                  <th className="px-4 py-3 font-medium">Détail / Erreur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((j) => (
                  <tr key={j.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">{j.sourceType}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(j.status)}>{statusLabel(j.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{j.recordsCount}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTime(j.startedAt)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTime(j.finishedAt)}
                    </td>
                    <td className="px-4 py-3 text-xs text-red-700 max-w-xs truncate">
                      {j.errorMessage || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
