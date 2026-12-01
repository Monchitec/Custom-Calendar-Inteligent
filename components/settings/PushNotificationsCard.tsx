"use client";

import { useEffect, useState } from "react";
import { BellRing, Send, Smartphone } from "lucide-react";
import { Button } from "@/components/shared/ui/Button";
import { Switch } from "@/components/shared/ui/Switch";
import { cn } from "@/lib/cn";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationsCard({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const [supported, setSupported] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [deviceCount, setDeviceCount] = useState<number | null>(null);
  const [isIOSNotStandalone, setIsIOSNotStandalone] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        if (!cancelled) {
          setSupported(false);
          setLoading(false);
        }
        return;
      }

      const ios =
        /iPad|iPhone|iPod/.test(window.navigator.userAgent) &&
        !(window as Window & { MSStream?: unknown }).MSStream;
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean })
          .standalone === true;

      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        const res = await fetch("/api/notifications/push/subscribe");
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          count?: number;
        };

        if (!cancelled) {
          setSupported(true);
          setIsIOSNotStandalone(ios && !standalone);
          setSubscribed(Boolean(sub));
          if (data.ok && typeof data.count === "number") {
            setDeviceCount(data.count);
          }
        }
      } catch {
        if (!cancelled) {
          setSupported(true);
          setIsIOSNotStandalone(ios && !standalone);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTogglePush = async (nextEnabled: boolean) => {
    setBusy(true);
    setFeedback(null);

    try {
      const reg = await navigator.serviceWorker.ready;

      if (!nextEnabled) {
        const currentSub = await reg.pushManager.getSubscription();
        if (currentSub) {
          await fetch("/api/notifications/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: currentSub.endpoint }),
          });
          await currentSub.unsubscribe();
        }
        setSubscribed(false);
        setDeviceCount((prev) => (prev && prev > 0 ? prev - 1 : 0));
        setFeedback({
          ok: true,
          message: "Notificaciones Push desactivadas en este dispositivo.",
        });
        return;
      }

      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
      if (!publicKey) {
        setFeedback({
          ok: false,
          message: "Falta configurar la clave pública VAPID.",
        });
        return;
      }

      if (window.Notification.permission === "default") {
        const perm = await window.Notification.requestPermission();
        if (perm !== "granted") {
          setFeedback({
            ok: false,
            message: "Debes permitir notificaciones en tu navegador.",
          });
          return;
        }
      } else if (window.Notification.permission === "denied") {
        setFeedback({
          ok: false,
          message:
            "El permiso está bloqueado en el navegador. Habilítalo en la configuración del sitio.",
        });
        return;
      }

      const existingSub = await reg.pushManager.getSubscription();
      const sub =
        existingSub ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));

      const res = await fetch("/api/notifications/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setFeedback({
          ok: false,
          message: data.error || "No se pudo guardar la suscripción Push.",
        });
        return;
      }

      setSubscribed(true);
      const countRes = await fetch("/api/notifications/push/subscribe");
      const countData = (await countRes.json().catch(() => ({}))) as {
        ok?: boolean;
        count?: number;
      };
      if (countData.ok && typeof countData.count === "number") {
        setDeviceCount(countData.count);
      }

      setFeedback({
        ok: true,
        message: "Este dispositivo ya está listo para recibir avisos Push.",
      });
    } catch {
      setFeedback({
        ok: false,
        message: "No se pudieron activar las notificaciones Push.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSendTestPush = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/notifications/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Calendayo",
          body: "¡Prueba exitosa! Así llegarán tus recordatorios con la app cerrada.",
          url: "/",
          tag: `calendayo-test-${Date.now()}`,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        sent?: number;
        failed?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback({
          ok: false,
          message: data.error || "No se pudo enviar la notificación Push.",
        });
      } else {
        const failedPart =
          data.failed && data.failed > 0
            ? ` (${data.failed} fallaron; desactiva y vuelve a activar en ese dispositivo)`
            : "";
        setFeedback({
          ok: true,
          message: `Notificación enviada a ${data.sent ?? 1} dispositivo(s)${failedPart}.`,
        });
      }
    } catch {
      setFeedback({
        ok: false,
        message: "Error de conexión al enviar la prueba Push.",
      });
    } finally {
      setTesting(false);
    }
  };

  const content = (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {!embedded && (
            <span className="bg-primary-soft text-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
              <BellRing className="h-5 w-5" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h2
              className={cn(
                "text-foreground",
                embedded ? "text-sm font-bold" : "text-base font-extrabold",
              )}
            >
              Notificaciones Push en segundo plano
            </h2>
            <p
              className={cn(
                "text-muted-foreground text-xs",
                embedded && "mt-1",
              )}
            >
              Recibe avisos en tu celular o PC aunque tengas Calendayo cerrado.
            </p>
            {deviceCount !== null && deviceCount > 0 && (
              <p className="text-primary mt-1.5 text-xs font-semibold">
                {deviceCount === 1
                  ? "1 dispositivo conectado"
                  : `${deviceCount} dispositivos conectados`}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {subscribed && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={testing || busy}
              onClick={() => void handleSendTestPush()}
              className="h-8 px-2.5 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{testing ? "Enviando..." : "Probar Push"}</span>
            </Button>
          )}
          <Switch
            checked={subscribed}
            disabled={loading || busy || !supported || isIOSNotStandalone}
            onChange={(checked) => void handleTogglePush(checked)}
            ariaLabel="Activar o desactivar notificaciones Push"
          />
        </div>
      </div>

      {!loading && !supported && (
        <p className="text-muted-foreground mt-3 text-xs">
          Tu navegador actual no soporta Web Push Notifications.
        </p>
      )}

      {isIOSNotStandalone && (
        <div className="border-border bg-surface/60 mt-3 flex items-start gap-2 rounded-2xl border p-3">
          <Smartphone className="text-primary mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-muted-foreground text-xs leading-relaxed">
            En iPhone o iPad, primero instala Calendayo desde{" "}
            <strong className="text-foreground">
              Compartir → Añadir a pantalla de inicio
            </strong>{" "}
            y abre la app instalada para activar las notificaciones Push.
          </p>
        </div>
      )}

      {feedback && (
        <p
          className={cn(
            "mt-2.5 text-xs font-semibold",
            feedback.ok ? "text-success" : "text-danger",
          )}
        >
          {feedback.message}
        </p>
      )}
    </>
  );

  if (embedded) {
    return <div>{content}</div>;
  }

  return (
    <section className="border-border bg-card rounded-3xl border p-5 shadow-xs">
      {content}
    </section>
  );
}
