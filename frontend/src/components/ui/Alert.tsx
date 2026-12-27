import React from "react";
import { IconAlertTriangle, IconCheck, IconInfo } from "./Icons";

type AlertVariant = "info" | "success" | "warning" | "error";

const STYLES: Record<AlertVariant, string> = {
  info: "bg-slate-50 border-slate-200 text-slate-700",
  success: "bg-emerald-50 border-emerald-200 text-emerald-900",
  warning: "bg-amber-50 border-amber-200 text-amber-900",
  error: "bg-red-50 border-red-200 text-red-800",
};

function AlertIcon({ variant }: { variant: AlertVariant }) {
  if (variant === "success") return <IconCheck className="w-4 h-4 text-emerald-700 mt-0.5" />;
  if (variant === "warning") return <IconAlertTriangle className="w-4 h-4 text-amber-700 mt-0.5" />;
  if (variant === "error") return <IconAlertTriangle className="w-4 h-4 text-red-700 mt-0.5" />;
  return <IconInfo className="w-4 h-4 text-slate-500 mt-0.5" />;
}

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  className?: string;
  children: React.ReactNode;
}

export function Alert({ variant = "info", title, className = "", children }: AlertProps) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-md border text-sm ${STYLES[variant]} ${className}`}
    >
      <AlertIcon variant={variant} />
      <div className="flex-1 min-w-0">
        {title && <p className="font-semibold text-xs uppercase tracking-wide mb-0.5">{title}</p>}
        <div className="leading-snug">{children}</div>
      </div>
    </div>
  );
}
