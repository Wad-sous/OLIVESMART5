import React from "react";

interface BaseProps {
  className?: string;
  children: React.ReactNode;
}

export function Card({ className = "", children }: BaseProps) {
  return (
    <div className={`bg-white rounded-lg border border-slate-200 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({ className = "", children }: BaseProps) {
  return (
    <div className={`px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 ${className}`}>
      {children}
    </div>
  );
}

export function CardTitle({ className = "", children }: BaseProps) {
  return <h2 className={`text-sm font-semibold text-slate-900 ${className}`}>{children}</h2>;
}

export function CardDescription({ className = "", children }: BaseProps) {
  return <p className={`text-xs text-slate-500 mt-0.5 ${className}`}>{children}</p>;
}

export function CardContent({ className = "", children }: BaseProps) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}
