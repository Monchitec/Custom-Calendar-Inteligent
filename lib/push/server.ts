import {
  sendNotification,
  setVapidDetails,
  type PushSubscription as WebPushSub,
} from "web-push";

export interface PushMessagePayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface StoredPushSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

let vapidConfigured = false;

/** Verifica si las claves VAPID están configuradas en el servidor. */
export function isWebPushConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim(),
  );
}

function ensureVapidConfigured(): void {
  if (vapidConfigured) return;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const rawSubject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:noreply@calendayo.app";
  const subject =
    rawSubject.startsWith("mailto:") ||
    rawSubject.startsWith("https://") ||
    rawSubject.startsWith("http://")
      ? rawSubject
      : `mailto:${rawSubject}`;

  if (!publicKey || !privateKey) {
    throw new Error("Faltan las claves VAPID en el servidor.");
  }

  setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
}

/** Envía una notificación Web Push a una suscripción almacenada. */
export async function sendPushToSubscription(
  sub: StoredPushSubscription,
  payload: PushMessagePayload,
): Promise<{ ok: boolean; expired?: boolean; error?: string }> {
  ensureVapidConfigured();

  const target: WebPushSub = {
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.p256dh,
      auth: sub.auth,
    },
  };

  try {
    await sendNotification(
      target,
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url || "/",
        tag: payload.tag || "calendayo-reminder",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
      }),
      {
        urgency: "high",
        TTL: 3600,
      },
    );
    return { ok: true };
  } catch (err) {
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? Number((err as { statusCode?: number }).statusCode)
        : undefined;

    if (statusCode === 404 || statusCode === 410) {
      return { ok: false, expired: true, error: "Suscripción expirada." };
    }

    const message =
      err instanceof Error ? err.message : "Error enviando notificación push.";
    return { ok: false, error: message };
  }
}
