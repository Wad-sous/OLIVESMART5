"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { farmHarvestApi } from "@/lib/services/farmHarvestApi";
import { roleLabel } from "@/lib/formatters";
import type { ParcelItem, Role } from "@/types/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";

const ROLES: Role[] = ["AGRICULTEUR", "AGRONOME", "DATA_SCIENTIST", "ADMIN"];

export default function AdminPage() {
  const { token, user, loading } = useAuth();
  const router = useRouter();

  const [parcels, setParcels] = useState<ParcelItem[]>([]);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("AGRICULTEUR");
  const [selectedParcelIds, setSelectedParcelIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !token) router.push("/login");
    if (!token) return;
    farmHarvestApi
      .listParcels(token)
      .then(setParcels)
      .catch(() => {});
  }, [loading, token, router]);

  const toggleParcel = (id: string) => {
    setSelectedParcelIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const created = await farmHarvestApi.registerUser(
        {
          username: username.trim(),
          email: email.trim(),
          password,
          role,
          parcelIds: role === "AGRICULTEUR" ? selectedParcelIds : undefined,
        },
        token
      );
      setNotice(
        `Utilisateur « ${created.username} » (${roleLabel(created.role)}) créé avec succès.`
      );
      setUsername("");
      setEmail("");
      setPassword("");
      setSelectedParcelIds([]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de la création.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500 py-8">
        <Spinner /> Chargement...
      </div>
    );
  }

  if (user.role !== "ADMIN") {
    return (
      <div className="space-y-4">
        <PageHeader title="Administration" />
        <Alert variant="error" title="Accès refusé">
          Cette section est réservée au rôle <strong>Administrateur</strong>.
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administration des utilisateurs"
        description="Créez des comptes OliveSmart et assignez les parcelles autorisées aux agriculteurs."
      />

      {error && <Alert variant="error">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      <Card className="max-w-2xl">
        <CardHeader>
          <div>
            <CardTitle>Créer un utilisateur</CardTitle>
            <CardDescription>
              Appel direct vers <code>POST /api/auth/register</code> (protégé ADMIN).
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nom d&apos;utilisateur
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  placeholder="ex. farmer2"
                  className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Adresse e-mail
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="farmer2@olivesmart.ma"
                  className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mot de passe
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Minimum 6 caractères"
                  className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Rôle</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                  className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm bg-white"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {roleLabel(r)} ({r})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {role === "AGRICULTEUR" && (
              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-medium text-slate-700 mb-2">
                  Parcelles assignées ({selectedParcelIds.length} sélectionnée
                  {selectedParcelIds.length > 1 ? "s" : ""})
                </p>
                {parcels.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Aucune parcelle disponible. Créez-en depuis le Tableau de bord.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 rounded-md border border-slate-200 bg-slate-50">
                    {parcels.map((p) => (
                      <label
                        key={p.id}
                        className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer bg-white px-2.5 py-2 rounded border border-slate-200 hover:border-emerald-300"
                      >
                        <input
                          type="checkbox"
                          checked={selectedParcelIds.includes(p.id)}
                          onChange={() => toggleParcel(p.id)}
                          className="accent-emerald-700"
                        />
                        <span className="font-medium truncate">{p.name}</span>
                        <span className="text-slate-400 ml-auto shrink-0">{p.areaHa} ha</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button type="submit" loading={submitting}>
                Créer le compte
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
