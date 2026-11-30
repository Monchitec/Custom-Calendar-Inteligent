"use client";

import { RefreshCw, WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="bg-background text-foreground flex min-h-[70vh] items-center justify-center p-6">
      <div className="border-border bg-card w-full max-w-sm rounded-3xl border p-6 text-center shadow-sm">
        <div className="bg-primary-soft text-primary mx-auto flex h-14 w-14 items-center justify-center rounded-2xl">
          <WifiOff className="h-7 w-7" />
        </div>
        <h1 className="text-foreground mt-4 text-xl font-extrabold tracking-tight">
          Sin conexión a internet
        </h1>
        <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
          No pudimos conectar con Calendayo. Revisa tu conexión Wi‑Fi o datos
          móviles e inténtalo de nuevo.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="bg-primary hover:bg-primary-hover text-primary-foreground mt-5 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold transition-colors"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Reintentar</span>
        </button>
      </div>
    </div>
  );
}
