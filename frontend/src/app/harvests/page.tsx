"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { farmHarvestApi } from "@/lib/services/farmHarvestApi";
import {
  buildParcelNameMap,
  computePlausibility,
  formatDate,
  formatNumber,
  statusBadgeVariant,
  statusLabel,
} from "@/lib/formatters";
import type { HarvestItem, ParcelItem } from "@/types/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { IconRefresh } from "@/components/ui/Icons";

export default function HarvestsPage() {
  const { token, user, loading } = useAuth();
  const router = useRouter();

  const [parcels, setParcels] = useState<ParcelItem[]>([]);
  const [harvests, setHarvests] = useState<HarvestItem[]>([]);
  const [fetching, setFetching] = useState(true);

  // Formulaire de déclaration
  const [parcelId, setParcelId] = useState("");
  const [campaignYear, setCampaignYear] = useState(2026);
  const [harvestDate, setHarvestDate] = useState("2026-11-15");
  const [quantityKg, setQuantityKg] = useState(10000);
  const [busy, setBusy] = useState(false);

  // Filtres
  const [filterParcel, setFilterParcel] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // Modale validation agronomique
  const [validating, setValidating] = useState<HarvestItem | null>(null);
  const [validationApproved, setValidationApproved] = useState(true);
  const [validationComment, setValidationComment] = useState("");
  const [submittingValidation, setSubmittingValidation] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setFetching(true);
    setError(null);
    try {
      const [ps, hs] = await Promise.all([
        farmHarvestApi.listParcels(token),
        farmHarvestApi.listHarvests(token),
      ]);
      setParcels(ps);
      setHarvests(hs);
      if (!parcelId && ps.length > 0) setParcelId(ps[0].id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur de chargement des récoltes.");
    } finally {
      setFetching(false);
    }
  }, [token, parcelId]);

  useEffect(() => {
    if (!loading && !token) router.push("/login");
    if (token) loadAll();
  }, [loading, token, router, loadAll]);

  const getParcelName = useMemo(() => buildParcelNameMap(parcels), [parcels]);

  const selectedParcel = useMemo(
    () => parcels.find((p) => p.id === parcelId) ?? null,
    [parcels, parcelId]
  );

  const liveYield =
    selectedParcel && selectedParcel.areaHa > 0 ? quantityKg / selectedParcel.areaHa : null;
  const livePlausibility = liveYield !== null ? computePlausibility(liveYield) : null;

  const filteredHarvests = useMemo(() => {
    return harvests.filter((h) => {
      if (filterParcel && h.parcelId !== filterParcel) return false;
      if (filterStatus && h.validationStatus !== filterStatus) return false;
      return true;
    });
  }, [harvests, filterParcel, filterStatus]);

  const declareHarvest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !parcelId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await farmHarvestApi.declareHarvest(
        { parcelId, campaignYear, harvestDate, quantityKg },
        token
      );
      setNotice(
        `Récolte déclarée (${formatNumber(created.yieldKgHa)} kg/ha — ${statusLabel(
          created.plausibilityStatus
        )}). En attente de validation agronomique.`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de la déclaration.");
    } finally {
      setBusy(false);
    }
  };

  const openValidationModal = (h: HarvestItem, approved: boolean) => {
    setValidating(h);
    setValidationApproved(approved);
    setValidationComment(
      approved ? "Rendement conforme aux observations terrain." : "Quantité incohérente à vérifier."
    );
    setError(null);
  };

  const submitValidation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !validating) return;
    setSubmittingValidation(true);
    setError(null);
    setNotice(null);
    try {
      await farmHarvestApi.validateHarvest(
        validating.id,
        {
          approved: validationApproved,
          comment: validationComment.trim() || undefined,
        },
        token
      );
      setNotice(
        validationApproved
          ? `Récolte validée pour ${getParcelName(validating.parcelId)} (événement harvest.validated publié).`
          : `Récolte rejetée pour ${getParcelName(validating.parcelId)}.`
      );
      setValidating(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de la validation.");
    } finally {
      setSubmittingValidation(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500 py-8">
        <Spinner /> Chargement...
      </div>
    );
  }

  const canDeclare = ["AGRICULTEUR", "AGRONOME", "ADMIN"].includes(user.role);
  const canValidate = ["AGRONOME", "ADMIN"].includes(user.role);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Récoltes & Validation (P1)"
        description="Déclaration des quantités récoltées, contrôle automatique de plausibilité et validation agronomique."
        actions={
          <Button variant="outline" size="sm" onClick={loadAll}>
            <IconRefresh className="w-3.5 h-3.5" />
            Actualiser
          </Button>
        }
      />

      {error && <Alert variant="error">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      {canDeclare && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Déclarer une récolte</CardTitle>
              <CardDescription>
                Contrôle automatique : 500–10 000 kg/ha (Conforme) · 200–500 ou 10 000–15 000
                (Avertissement) · hors bornes (Anomalie).
              </CardDescription>
            </div>
            {liveYield !== null && livePlausibility && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">Estimation :</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatNumber(liveYield, 0)} kg/ha
                </span>
                <Badge variant={statusBadgeVariant(livePlausibility)}>
                  {statusLabel(livePlausibility)}
                </Badge>
              </div>
            )}
          </CardHeader>
          <CardContent>
            <form
              onSubmit={declareHarvest}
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
                      {p.name} ({p.areaHa} ha)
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
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date de récolte
                </label>
                <input
                  type="date"
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                  className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Quantité (kg)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={quantityKg}
                  onChange={(e) => setQuantityKg(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm"
                  required
                />
              </div>
              <Button type="submit" loading={busy} disabled={!parcelId} className="w-full">
                Déclarer
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Historique des récoltes ({filteredHarvests.length})</CardTitle>
            <CardDescription>
              Une récolte validée déclenche la synchronisation P2 et la détection d&apos;écart P3
              (&gt; 15 %).
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterParcel}
              onChange={(e) => setFilterParcel(e.target.value)}
              className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white"
              aria-label="Filtrer par parcelle"
            >
              <option value="">Toutes les parcelles</option>
              {parcels.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white"
              aria-label="Filtrer par statut"
            >
              <option value="">Tous les statuts</option>
              <option value="EN_ATTENTE">En attente</option>
              <option value="VALIDEE">Validée</option>
              <option value="REJETEE">Rejetée</option>
            </select>
          </div>
        </CardHeader>

        {fetching ? (
          <div className="flex items-center gap-2 text-sm text-slate-500 p-6">
            <Spinner /> Chargement des récoltes...
          </div>
        ) : filteredHarvests.length === 0 ? (
          <EmptyState
            title="Aucune récolte trouvée"
            description="Modifiez vos filtres ou déclarez une nouvelle récolte ci-dessus."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-medium">Parcelle</th>
                  <th className="px-4 py-3 font-medium">Campagne</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium text-right">Quantité (kg)</th>
                  <th className="px-4 py-3 font-medium text-right">Rendement (kg/ha)</th>
                  <th className="px-4 py-3 font-medium">Plausibilité</th>
                  <th className="px-4 py-3 font-medium">Validation</th>
                  <th className="px-4 py-3 font-medium">Commentaire</th>
                  {canValidate && <th className="px-4 py-3 font-medium text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHarvests.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {getParcelName(h.parcelId)}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{h.campaignYear}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(h.harvestDate)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatNumber(h.quantityKg, 0)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">
                      {formatNumber(h.yieldKgHa, 1)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(h.plausibilityStatus)}>
                        {statusLabel(h.plausibilityStatus)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(h.validationStatus)}>
                        {statusLabel(h.validationStatus)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 max-w-[200px] truncate">
                      {h.comment || "—"}
                    </td>
                    {canValidate && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {h.validationStatus === "EN_ATTENTE" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              onClick={() => openValidationModal(h, true)}
                            >
                              Valider
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => openValidationModal(h, false)}
                            >
                              Rejeter
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Traitée</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modale de validation agronomique */}
      <Modal
        open={validating !== null}
        onClose={() => setValidating(null)}
        title={validationApproved ? "Valider la récolte" : "Rejeter la récolte"}
        description={
          validating
            ? `${getParcelName(validating.parcelId)} — Campagne ${validating.campaignYear} (${formatNumber(
                validating.yieldKgHa
              )} kg/ha)`
            : undefined
        }
      >
        {validating && (
          <form onSubmit={submitValidation} className="space-y-4">
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <div className="flex justify-between">
                <span>Quantité déclarée</span>
                <strong className="tabular-nums">{formatNumber(validating.quantityKg, 0)} kg</strong>
              </div>
              <div className="flex justify-between">
                <span>Plausibilité automatique</span>
                <Badge variant={statusBadgeVariant(validating.plausibilityStatus)}>
                  {statusLabel(validating.plausibilityStatus)}
                </Badge>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Commentaire agronomique
              </label>
              <textarea
                rows={3}
                value={validationComment}
                onChange={(e) => setValidationComment(e.target.value)}
                placeholder="Saisissez un motif ou une observation terrain..."
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setValidating(null)}>
                Annuler
              </Button>
              <Button
                type="submit"
                variant={validationApproved ? "primary" : "danger"}
                loading={submittingValidation}
              >
                {validationApproved ? "Confirmer la validation" : "Confirmer le rejet"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
