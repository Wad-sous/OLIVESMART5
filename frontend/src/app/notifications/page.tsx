"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { farmHarvestApi } from "@/lib/services/farmHarvestApi";
import { forecastPlanningApi } from "@/lib/services/forecastPlanningApi";
import { buildParcelNameMap, formatDateTime } from "@/lib/formatters";
import type { NotificationItem, ParcelItem } from "@/types/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { IconCheck, IconRefresh } from "@/components/ui/Icons";

export default function NotificationsPage() {
  const { token, user, loading } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [parcels, setParcels] = useState<ParcelItem[]>([]);
  const [filterUnread, setFilterUnread] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [busyAll, setBusyAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setFetching(true);
    setError(null);
    try {
      const [ns, ps] = await Promise.all([
        forecastPlanningApi.listNotifications(token),
        farmHarvestApi.listParcels(token).catch(() => [] as ParcelItem[]),
      ]);
      setItems([...ns].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
      setParcels(ps);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur de chargement des alertes.");
    } finally {
      setFetching(false);
    }
  }, [token]);

  useEffect(() => {
    if (!loading && !token) router.push("/login");
    if (token) load();
  }, [loading, token, router, load]);

  const getParcelName = useMemo(() => buildParcelNameMap(parcels), [parcels]);

  const unreadItems = useMemo(() => items.filter((n) => !n.isRead), [items]);
  const visibleItems = filterUnread ? unreadItems : items;

  const notifyNavbar = () => {
    window.dispatchEvent(new Event("olivesmart:notifications-updated"));
  };

  const markRead = async (id: string) => {
    if (!token) return;
    try {
      await forecastPlanningApi.markNotificationRead(id, token);
      await load();
      notifyNavbar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de la mise à jour.");
    }
  };

  const markAllRead = async () => {
    if (!token || unreadItems.length === 0) return;
    setBusyAll(true);
    setError(null);
    try {
      await Promise.all(
        unreadItems.map((n) => forecastPlanningApi.markNotificationRead(n.id, token))
      );
      await load();
      notifyNavbar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors du marquage global.");
    } finally {
      setBusyAll(false);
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
        title="Centre d'alertes"
        description="Notifications de fin de prévision et alertes d'écart prévu / réel supérieur à 15 %."
        actions={
          <>
            <Button
              variant={filterUnread ? "primary" : "outline"}
              size="sm"
              onClick={() => setFilterUnread((v) => !v)}
            >
              Non lues ({unreadItems.length})
            </Button>
            {unreadItems.length > 0 && (
              <Button variant="secondary" size="sm" loading={busyAll} onClick={markAllRead}>
                <IconCheck className="w-3.5 h-3.5" />
                Tout marquer lu
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={load}>
              <IconRefresh className="w-3.5 h-3.5" />
              Actualiser
            </Button>
          </>
        }
      />

      {error && <Alert variant="error">{error}</Alert>}

      {fetching ? (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-6">
          <Spinner /> Chargement des alertes...
        </div>
      ) : visibleItems.length === 0 ? (
        <Card>
          <EmptyState
            title={filterUnread ? "Aucune alerte non lue" : "Aucune alerte enregistrée"}
            description="Les notifications apparaissent automatiquement après une prévision ou un écart détecté lors d'une récolte validée."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((n) => {
            const isGap = n.eventType.toUpperCase().includes("GAP") || n.eventType.toUpperCase().includes("ECART");
            return (
              <Card
                key={n.id}
                className={`p-4 flex flex-wrap sm:flex-nowrap items-start justify-between gap-4 transition-colors ${
                  n.isRead ? "bg-slate-50/70" : "bg-white border-emerald-300"
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={isGap ? "warning" : "neutral"}>{n.eventType}</Badge>
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-emerald-600" aria-label="Non lue" />
                    )}
                    <strong className="text-sm text-slate-900">{n.title}</strong>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{n.message}</p>
                  <p className="text-xs text-slate-500">
                    Parcelle : <strong>{getParcelName(n.parcelId)}</strong> ·{" "}
                    {formatDateTime(n.createdAt)}
                  </p>
                </div>

                {!n.isRead && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => markRead(n.id)}
                    className="shrink-0"
                  >
                    Marquer lu
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
