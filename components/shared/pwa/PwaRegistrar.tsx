"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";

const CHECK_THROTTLE_MS = 60_000;

async function fetchDeployVersion(): Promise<string | null> {
  try {
    const res = await fetch("/api/version", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { version?: string };
    return typeof data.version === "string" ? data.version : null;
  } catch {
    return null;
  }
}

export function PwaRegistrar() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const initialVersionRef = useRef<string | null>(null);
  const lastCheckAtRef = useRef<number>(0);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let cancelled = false;
    const hadControllerAtMount = Boolean(
      "serviceWorker" in navigator && navigator.serviceWorker.controller,
    );

    const init = async () => {
      const version = await fetchDeployVersion();
      if (!cancelled) {
        initialVersionRef.current = version;
        lastCheckAtRef.current = Date.now();
      }

      if ("serviceWorker" in navigator) {
        try {
          const reg = await navigator.serviceWorker.register("/sw.js", {
            scope: "/",
            updateViaCache: "none",
          });
          if (!cancelled) {
            registrationRef.current = reg;
          }
        } catch {
          // Silencioso en entornos sin HTTPS o desarrollo sin soporte SW
        }
      }
    };

    const checkForUpdate = async () => {
      const now = Date.now();
      if (now - lastCheckAtRef.current < CHECK_THROTTLE_MS) return;
      lastCheckAtRef.current = now;

      if (registrationRef.current) {
        void registrationRef.current.update().catch(() => {});
      }

      const currentVersion = await fetchDeployVersion();
      if (cancelled || !currentVersion) return;

      const initial = initialVersionRef.current;
      if (!initial) {
        initialVersionRef.current = currentVersion;
        return;
      }

      if (initial !== "dev" && currentVersion !== initial) {
        setUpdateAvailable(true);
        setDismissed(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkForUpdate();
      }
    };

    const handleOnline = () => {
      void checkForUpdate();
    };

    const handleControllerChange = () => {
      if (hadControllerAtMount && !cancelled) {
        setUpdateAvailable(true);
        setDismissed(false);
      }
    };

    if (document.readyState === "complete") {
      void init();
    } else {
      window.addEventListener("load", init, { once: true });
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("online", handleOnline);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        handleControllerChange,
      );
    }

    return () => {
      cancelled = true;
      window.removeEventListener("load", init);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", handleOnline);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener(
          "controllerchange",
          handleControllerChange,
        );
      }
    };
  }, []);

  if (!updateAvailable || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 md:bottom-6"
    >
      <div className="border-border bg-card text-foreground flex items-center gap-2.5 rounded-full border py-2 pr-2 pl-3.5 shadow-2xl">
        <RefreshCw className="text-primary h-4 w-4 shrink-0" />
        <span className="text-xs font-bold whitespace-nowrap">
          Nueva versión disponible
        </span>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="bg-primary text-primary-foreground cursor-pointer rounded-full px-3 py-1 text-xs font-bold shadow-2xs transition-all hover:brightness-105 active:scale-95"
        >
          Actualizar
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Cerrar aviso de actualización"
          className="text-muted-foreground hover:bg-muted hover:text-foreground flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
