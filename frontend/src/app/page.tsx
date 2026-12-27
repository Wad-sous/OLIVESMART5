"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { farmHarvestApi } from "@/lib/services/farmHarvestApi";
import { forecastPlanningApi } from "@/lib/services/forecastPlanningApi";
import {
  formatInteger,
  formatNumber,
  irrigationLabel,
  roleLabel,
} from "@/lib/formatters";
import type { Farm, GeoJsonPolygon, IrrigationMode, ParcelItem } from "@/types/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { WorkflowStepper } from "@/components/WorkflowStepper";
import { IconPlus } from "@/components/ui/Icons";

const ParcelMap = dynamic(
  () => import("@/components/map/ParcelMap").then((m) => m.ParcelMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-96 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center text-sm text-slate-500">
        Chargement de la carte...
      </div>
    ),
  }
);

const PolygonPickerMap = dynamic(
  () => import("@/components/map/PolygonPickerMap").then((m) => m.PolygonPickerMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-56 rounded-md border border-slate-200 bg-slate-100 flex items-center justify-center text-xs text-slate-500">
        Chargement de la carte...
      </div>
    ),
  }
);

const DEFAULT_POLYGON: GeoJsonPolygon = {
  type: "Polygon",
  coordinates: [
    [
      [-7.98, 31.62],
      [-7.97, 31.62],
      [-7.97, 31.63],
      [-7.98, 31.63],
      [-7.98, 31.62],
    ],
  ],
};

export default function DashboardPage() {
  const { token, user, loading } = useAuth();
  const router = useRouter();

  const [farms, setFarms] = useState<Farm[]>([]);
  const [parcels, setParcels] = useState<ParcelItem[]>([]);
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const [selectedParcelId, setSelectedParcelId] = useState<string | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Modale Exploitation
  const [farmModalOpen, setFarmModalOpen] = useState(false);
  const [farmName, setFarmName] = useState("");
  const [farmRegion, setFarmRegion] = useState("Marrakech-Safi");
  const [savingFarm, setSavingFarm] = useState(false);

  // Modale Parcelle (création / édition)
  const [parcelModalOpen, setParcelModalOpen] = useState(false);
  const [editingParcel, setEditingParcel] = useState<ParcelItem | null>(null);
  const [pFarmId, setPFarmId] = useState("");
  const [pName, setPName] = useState("");
  const [pVariety, setPVariety] = useState("Picholine Marocaine");
  const [pIrrigation, setPIrrigation] = useState<IrrigationMode>("GOUTTE_A_GOUTTE");
  const [pTreeCount, setPTreeCount] = useState(400);
  const [pAreaHa, setPAreaHa] = useState(3.5);
  const [pPolygon, setPPolygon] = useState<GeoJsonPolygon>(DEFAULT_POLYGON);
  const [savingParcel, setSavingParcel] = useState(false);

  useEffect(() => {
    if (!loading && !token) {
      router.push("/login");
    }
  }, [loading, token, router]);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setFetching(true);
    setError(null);
    try {
      const [fs, ps] = await Promise.all([
        farmHarvestApi.listFarms(token),
        farmHarvestApi.listParcels(token),
      ]);
      setFarms(fs);
      setParcels(ps);
      if (fs.length > 0 && !pFarmId) setPFarmId(fs[0].id);
      forecastPlanningApi
        .listNotifications(token)
        .then((ns) => setUnreadAlerts(ns.filter((n) => !n.isRead).length))
        .catch(() => {});
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur de chargement des données.");
    } finally {
      setFetching(false);
    }
  }, [token, pFarmId]);

  useEffect(() => {
    if (token) loadAll();
  }, [token, loadAll]);

  const totalArea = useMemo(
    () => parcels.reduce((sum, p) => sum + (p.areaHa || 0), 0),
    [parcels]
  );
  const totalTrees = useMemo(
    () => parcels.reduce((sum, p) => sum + (p.treeCount || 0), 0),
    [parcels]
  );
  const farmNameById = useMemo(
    () => new Map(farms.map((f) => [f.id, f.name])),
    [farms]
  );

  const canManage = user ? ["AGRONOME", "ADMIN"].includes(user.role) : false;

  const openCreateFarm = () => {
    setFarmName("");
    setFarmRegion("Marrakech-Safi");
    setError(null);
    setFarmModalOpen(true);
  };

  const handleCreateFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingFarm(true);
    setError(null);
    setNotice(null);
    try {
      const created = await farmHarvestApi.createFarm(
        { name: farmName.trim(), region: farmRegion.trim() },
        token
      );
      setFarmModalOpen(false);
      setPFarmId(created.id);
      setNotice(`Exploitation « ${created.name} » créée.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de la création.");
    } finally {
      setSavingFarm(false);
    }
  };

  const openCreateParcel = () => {
    setEditingParcel(null);
    setPFarmId(farms[0]?.id ?? "");
    setPName("");
    setPVariety("Picholine Marocaine");
    setPIrrigation("GOUTTE_A_GOUTTE");
    setPTreeCount(400);
    setPAreaHa(3.5);
    setPPolygon(DEFAULT_POLYGON);
    setError(null);
    setParcelModalOpen(true);
  };

  const openEditParcel = (p: ParcelItem) => {
    setEditingParcel(p);
    setPFarmId(p.farmId);
    setPName(p.name);
    setPVariety(p.variety);
    setPIrrigation(p.irrigationMode);
    setPTreeCount(p.treeCount);
    setPAreaHa(p.areaHa);
    setPPolygon(p.geoJsonPolygon);
    setError(null);
    setParcelModalOpen(true);
  };

  const handleSaveParcel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingParcel(true);
    setError(null);
    setNotice(null);
    try {
      if (editingParcel) {
        await farmHarvestApi.updateParcel(
          editingParcel.id,
          {
            name: pName.trim(),
            variety: pVariety.trim(),
            irrigationMode: pIrrigation,
            treeCount: pTreeCount,
            areaHa: pAreaHa,
            geoJsonPolygon: pPolygon,
          },
          token
        );
        setNotice(`Parcelle « ${pName.trim()} » mise à jour.`);
      } else {
        await farmHarvestApi.createParcel(
          {
            farmId: pFarmId,
            name: pName.trim(),
            variety: pVariety.trim(),
            irrigationMode: pIrrigation,
            treeCount: pTreeCount,
            areaHa: pAreaHa,
            geoJsonPolygon: pPolygon,
          },
          token
        );
        setNotice(`Parcelle « ${pName.trim()} » créée.`);
      }
      setParcelModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de l'enregistrement.");
    } finally {
      setSavingParcel(false);
    }
  };

  const handlePolygonChange = useCallback((poly: GeoJsonPolygon) => {
    setPPolygon(poly);
  }, []);

  if (loading || !user) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500 py-8">
        <Spinner /> Chargement du tableau de bord...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tableau de bord & Parcelles"
        description={`Rôle actif : ${roleLabel(user.role)} — Périmètre : ${
          user.parcel_ids.includes("*")
            ? "Toutes les parcelles"
            : `${user.parcel_ids.length} parcelle(s) assignée(s)`
        }`}
        actions={
          canManage && (
            <>
              <Button variant="outline" size="sm" onClick={openCreateFarm}>
                <IconPlus className="w-3.5 h-3.5" />
                Nouvelle exploitation
              </Button>
              <Button
                size="sm"
                onClick={openCreateParcel}
                disabled={farms.length === 0}
                title={farms.length === 0 ? "Créez d'abord une exploitation" : undefined}
              >
                <IconPlus className="w-3.5 h-3.5" />
                Nouvelle parcelle
              </Button>
            </>
          )
        }
      />

      {error && <Alert variant="error">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Parcelles accessibles</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
              {parcels.length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{farms.length} exploitation(s)</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Surface totale</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
              {formatNumber(totalArea, 1)} <span className="text-sm font-normal text-slate-500">ha</span>
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Géométries PostGIS</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Nombre d&apos;arbres</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
              {formatInteger(totalTrees)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {totalArea > 0 ? `${formatInteger(totalTrees / totalArea)} arbres/ha` : "—"}
            </p>
          </CardContent>
        </Card>
        <Link href="/notifications" className="block">
          <Card className="h-full hover:border-emerald-300 transition-colors">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500">Alertes non lues</p>
              <p
                className={`text-2xl font-semibold mt-1 tabular-nums ${
                  unreadAlerts > 0 ? "text-red-700" : "text-slate-900"
                }`}
              >
                {unreadAlerts}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Voir le centre d&apos;alertes →</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Guide du parcours métier */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Parcours recommandé (P1 → P2 → P3)
        </p>
        <WorkflowStepper role={user.role} />
      </div>

      {fetching ? (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-6">
          <Spinner /> Chargement des parcelles et de la carte...
        </div>
      ) : (
        <>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Carte des parcelles (PostGIS)</CardTitle>
                <CardDescription>
                  Cliquez sur une parcelle sur la carte ou dans le tableau pour la mettre en évidence.
                </CardDescription>
              </div>
              {selectedParcelId && (
                <Button variant="ghost" size="sm" onClick={() => setSelectedParcelId(null)}>
                  Tout afficher
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-3">
              <ParcelMap
                parcels={parcels}
                selectedParcelId={selectedParcelId}
                onSelectParcel={(p) => setSelectedParcelId(p.id)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Parcelles ({parcels.length})</CardTitle>
                <CardDescription>Liste des parcelles autorisées pour votre compte.</CardDescription>
              </div>
            </CardHeader>
            {parcels.length === 0 ? (
              <EmptyState
                title="Aucune parcelle enregistrée"
                description={
                  canManage
                    ? "Créez une exploitation puis ajoutez votre première parcelle oléicole."
                    : "Aucune parcelle ne vous est encore assignée. Contactez un administrateur."
                }
                action={
                  canManage ? (
                    <Button size="sm" onClick={farms.length === 0 ? openCreateFarm : openCreateParcel}>
                      {farms.length === 0 ? "Créer une exploitation" : "Créer une parcelle"}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-medium">Parcelle</th>
                      <th className="px-4 py-3 font-medium">Exploitation</th>
                      <th className="px-4 py-3 font-medium">Variété</th>
                      <th className="px-4 py-3 font-medium">Irrigation</th>
                      <th className="px-4 py-3 font-medium text-right">Surface (ha)</th>
                      <th className="px-4 py-3 font-medium text-right">Arbres</th>
                      <th className="px-4 py-3 font-medium">Centroïde</th>
                      {canManage && <th className="px-4 py-3 font-medium text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parcels.map((p) => {
                      const active = p.id === selectedParcelId;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedParcelId(p.id)}
                          className={`cursor-pointer transition-colors ${
                            active ? "bg-emerald-50/70" : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-4 py-3 font-medium text-slate-900">{p.name}</td>
                          <td className="px-4 py-3 text-slate-600">
                            {farmNameById.get(p.farmId) ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-slate-700">{p.variety}</td>
                          <td className="px-4 py-3">
                            <Badge variant="neutral">{irrigationLabel(p.irrigationMode)}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatNumber(p.areaHa, 2)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatInteger(p.treeCount)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">
                            {p.centroidLat.toFixed(4)}, {p.centroidLon.toFixed(4)}
                          </td>
                          {canManage && (
                            <td
                              className="px-4 py-3 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEditParcel(p)}
                              >
                                Modifier
                              </Button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Liste des exploitations */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Exploitations ({farms.length})</CardTitle>
                <CardDescription>Domaines oléicoles rattachés à votre périmètre.</CardDescription>
              </div>
            </CardHeader>
            {farms.length === 0 ? (
              <EmptyState
                title="Aucune exploitation"
                description="Les parcelles doivent appartenir à une exploitation."
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
                {farms.map((f) => {
                  const count = parcels.filter((p) => p.farmId === f.id).length;
                  return (
                    <div
                      key={f.id}
                      className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-sm text-slate-900">{f.name}</p>
                        <Badge variant="neutral">{count} parc.</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">Région : {f.region}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}

      {/* Modale création exploitation */}
      <Modal
        open={farmModalOpen}
        onClose={() => setFarmModalOpen(false)}
        title="Nouvelle exploitation"
        description="Enregistrez un domaine oléicole avant d'y rattacher des parcelles."
      >
        <form onSubmit={handleCreateFarm} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nom de l&apos;exploitation
            </label>
            <input
              type="text"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              required
              placeholder="ex. Domaine Al Haouz"
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Région</label>
            <input
              type="text"
              value={farmRegion}
              onChange={(e) => setFarmRegion(e.target.value)}
              required
              placeholder="ex. Marrakech-Safi"
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFarmModalOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" loading={savingFarm}>
              Créer l&apos;exploitation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modale création / édition parcelle */}
      <Modal
        open={parcelModalOpen}
        onClose={() => setParcelModalOpen(false)}
        title={editingParcel ? `Modifier « ${editingParcel.name} »` : "Nouvelle parcelle"}
        description="Renseignez les caractéristiques agronomiques et le polygone GeoJSON."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveParcel} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!editingParcel && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Exploitation
                </label>
                <select
                  value={pFarmId}
                  onChange={(e) => setPFarmId(e.target.value)}
                  required
                  className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm bg-white"
                >
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.region})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nom de la parcelle
              </label>
              <input
                type="text"
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                required
                placeholder="ex. Parcelle Nord"
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Variété</label>
              <input
                type="text"
                value={pVariety}
                onChange={(e) => setPVariety(e.target.value)}
                required
                placeholder="ex. Picholine Marocaine"
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mode d&apos;irrigation
              </label>
              <select
                value={pIrrigation}
                onChange={(e) => setPIrrigation(e.target.value as IrrigationMode)}
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm bg-white"
              >
                <option value="GOUTTE_A_GOUTTE">Goutte-à-goutte</option>
                <option value="GRAVITAIRE">Gravitaire</option>
                <option value="PLUVIAL">Pluvial</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Surface (ha)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={pAreaHa}
                onChange={(e) => setPAreaHa(Number(e.target.value))}
                required
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nombre d&apos;arbres
              </label>
              <input
                type="number"
                min="1"
                value={pTreeCount}
                onChange={(e) => setPTreeCount(Number(e.target.value))}
                required
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Polygone géographique (GeoJSON EPSG:4326)
            </label>
            <PolygonPickerMap value={pPolygon} onChange={handlePolygonChange} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setParcelModalOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" loading={savingParcel}>
              {editingParcel ? "Enregistrer" : "Créer la parcelle"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
