import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "OliveSmart [OLV-5] — Prévision du rendement des oliveraies",
  description:
    "Plateforme de gestion parcellaire, récoltes P1, prévisions nationales XGBoost P2 et planification P3.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased flex flex-col">
        <AuthProvider>
          <Navbar />
          <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
            {children}
          </main>
          <footer className="border-t border-slate-200 bg-white py-4 mt-8">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>OliveSmart [OLV-5] — Gestion oléicole P1 · P2 · P3</span>
              <span>Estimations ML à l&apos;échelle nationale (XGBoost + Conformal 90 % + SHAP)</span>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
