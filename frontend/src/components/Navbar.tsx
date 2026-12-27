"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { forecastPlanningApi } from "@/lib/services/forecastPlanningApi";
import { roleLabel } from "@/lib/formatters";
import type { Role } from "@/types/api";
import { IconBell, IconLeaf, IconMenu, IconX } from "./ui/Icons";

interface NavLinkItem {
  href: string;
  label: string;
  roles: Role[];
}

const LINKS: NavLinkItem[] = [
  {
    href: "/",
    label: "Tableau de bord",
    roles: ["AGRICULTEUR", "AGRONOME", "DATA_SCIENTIST", "ADMIN"],
  },
  {
    href: "/harvests",
    label: "Récoltes (P1)",
    roles: ["AGRICULTEUR", "AGRONOME", "DATA_SCIENTIST", "ADMIN"],
  },
  {
    href: "/data",
    label: "Données & ML",
    roles: ["DATA_SCIENTIST", "ADMIN"],
  },
  {
    href: "/forecasts",
    label: "Prévisions (P2)",
    roles: ["AGRICULTEUR", "AGRONOME", "DATA_SCIENTIST", "ADMIN"],
  },
  {
    href: "/planning",
    label: "Planification (P3)",
    roles: ["AGRICULTEUR", "AGRONOME", "ADMIN"],
  },
  {
    href: "/notifications",
    label: "Alertes",
    roles: ["AGRICULTEUR", "AGRONOME", "DATA_SCIENTIST", "ADMIN"],
  },
  {
    href: "/admin",
    label: "Admin",
    roles: ["ADMIN"],
  },
];

export function Navbar() {
  const { user, token, logout } = useAuth();
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!token) {
      setUnreadCount(0);
      return;
    }
    let active = true;
    const refreshUnread = () => {
      forecastPlanningApi
        .listNotifications(token)
        .then((items) => {
          if (active) setUnreadCount(items.filter((n) => !n.isRead).length);
        })
        .catch(() => {
          // Silently ignore if forecast-planning-service is temporarily unreachable
        });
    };
    refreshUnread();
    const id = setInterval(refreshUnread, 30000);
    window.addEventListener("olivesmart:notifications-updated", refreshUnread);
    return () => {
      active = false;
      clearInterval(id);
      window.removeEventListener("olivesmart:notifications-updated", refreshUnread);
    };
  }, [token, pathname]);

  if (!user || pathname === "/login") return null;

  const visibleLinks = LINKS.filter((l) => l.roles.includes(user.role));

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shadow-sm">
              <IconLeaf className="w-4 h-4" />
            </span>
            <div className="leading-tight">
              <span className="font-semibold text-slate-900 text-sm block">OliveSmart</span>
              <span className="text-[10px] text-slate-500 font-medium tracking-wider uppercase block">
                OLV-5
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Navigation principale">
            {visibleLinks.map((l) => {
              const active = pathname === l.href;
              const isAlerts = l.href === "/notifications";
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent"
                  }`}
                >
                  {isAlerts && <IconBell className="w-3.5 h-3.5" />}
                  <span>{l.label}</span>
                  {isAlerts && unreadCount > 0 && (
                    <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden sm:flex items-center gap-3 shrink-0">
          <div className="text-right leading-tight">
            <p className="text-xs font-semibold text-slate-800">{user.username}</p>
            <p className="text-[11px] text-slate-500">{roleLabel(user.role)}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200 hover:border-red-200 px-3 py-1.5 rounded-md transition-colors"
          >
            Déconnexion
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="lg:hidden p-2 rounded-md text-slate-600 hover:bg-slate-100"
          aria-label="Menu"
        >
          {mobileOpen ? <IconX className="w-5 h-5" /> : <IconMenu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {visibleLinks.map((l) => {
            const active = pathname === l.href;
            const isAlerts = l.href === "/notifications";
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium ${
                  active
                    ? "bg-emerald-50 text-emerald-800"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span>{l.label}</span>
                {isAlerts && unreadCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-semibold">
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
          <div className="pt-3 mt-2 border-t border-slate-100 flex items-center justify-between px-3">
            <div className="text-xs">
              <span className="font-semibold text-slate-800">{user.username}</span>{" "}
              <span className="text-slate-500">({roleLabel(user.role)})</span>
            </div>
            <button
              type="button"
              onClick={logout}
              className="text-xs font-medium text-red-700 hover:underline"
            >
              Déconnexion
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
