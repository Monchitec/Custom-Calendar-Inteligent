"use client";

import { useEffect, useState } from "react";
import { Download, Share, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallAppCard() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;

    const ios =
      /iPad|iPhone|iPod/.test(window.navigator.userAgent) &&
      !(window as Window & { MSStream?: unknown }).MSStream;

    const frame = window.requestAnimationFrame(() => {
      setIsStandalone(standalone);
      setIsIOS(ios);
    });

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isStandalone) return null;
  if (!deferredPrompt && !isIOS) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsStandalone(true);
      }
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <section
      aria-label="Instalar aplicación"
      className="border-border bg-card rounded-3xl border p-4 shadow-2xs"
    >
      <div className="flex items-start gap-3">
        <div className="bg-primary-soft text-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
          <Smartphone className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-foreground text-sm font-extrabold">
            Instalar Calendayo en tu dispositivo
          </h2>
          {deferredPrompt ? (
            <>
              <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed">
                Ábrela en pantalla completa desde tu inicio, como una app
                nativa.
              </p>
              <button
                type="button"
                disabled={installing}
                onClick={handleInstall}
                className="bg-primary hover:bg-primary-hover text-primary-foreground mt-3 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-2xl px-4 text-xs font-bold transition-colors disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>{installing ? "Instalando..." : "Instalar app"}</span>
              </button>
            </>
          ) : (
            <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
              En Safari, toca{" "}
              <span className="text-foreground inline-flex items-center gap-0.5 font-bold">
                Compartir <Share className="inline h-3.5 w-3.5" />
              </span>{" "}
              y selecciona{" "}
              <span className="text-foreground font-bold">
                «Añadir a pantalla de inicio»
              </span>
              .
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
