---
name: pwa-nextjs-supabase
description: Plantilla completa y reutilizable para convertir una aplicación Next.js (App Router) con Supabase en una PWA instalable (Nivel 1) con Web Push Notifications en segundo plano (Nivel 2). Incluye íconos, manifest.ts, Service Worker, página offline, exclusiones de proxy/middleware, headers de seguridad, safe-areas, migración SQL con RLS y endpoints de suscripción/envío Push.
---

# PWA en Next.js (App Router) + Supabase — Plantilla Completa

Esta guía documenta paso a paso cómo convertir cualquier aplicación Next.js (App Router) con Supabase en una **Progressive Web App (PWA)** lista para escritorio, Android e iOS, dividida en dos fases:

- **Nivel 1 (PWA Instalable):** íconos, `manifest.ts`, Service Worker con fallback offline, exclusiones en `proxy.ts`, headers de seguridad en `next.config.ts`, metadatos `viewport` / `appleWebApp`, `safe-area-inset` y banner de instalación.
- **Nivel 2 (Web Push en segundo plano):** `web-push` v4, claves VAPID, tabla `push_subscriptions` en Supabase con RLS + `GRANT`, endpoints `/api/notifications/push/*`, eventos `push` / `notificationclick` en `sw.js` y tarjeta de activación/prueba en Ajustes.

---

## Nivel 1: PWA Instalable

### 1. Generar íconos PWA (`public/icons/` y `app/apple-icon.png`)
Requisitos obligatorios:
- `public/icons/icon-192.png` (`192×192`, `purpose: "any"`, **puede tener fondo transparente**).
- `public/icons/icon-512.png` (`512×512`, `purpose: "any"`, **puede tener fondo transparente**).
- `public/icons/icon-maskable-512.png` (`512×512`, `purpose: "maskable"`, **fondo sólido obligatorio** y margen interno ~72% para que Android no recorte el logo).
- `app/apple-icon.png` (`180×180`, **fondo sólido obligatorio**, ya que iOS rellena la transparencia de negro).

> **Tip:** Si el logo original es JPG con fondo blanco, usa flood-fill desde los bordes para hacer transparente el fondo exterior en `icon-192.png` e `icon-512.png` sin tocar el interior del ícono.

### 2. Crear `app/manifest.ts`
```ts
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "NombreApp",
    short_name: "NombreApp",
    description: "Descripción breve de tu aplicación.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    lang: "es",
    background_color: "#ffffff",
    theme_color: "#f4f8fc",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      // Accesos rápidos opcionales al mantener presionado el ícono
    ],
  };
}
```

### 3. Crear `public/sw.js` (Service Worker)
- Estrategia **network-first** para navegación (`request.mode === "navigate"`), devolviendo `/offline` si no hay conexión.
- **Nunca interceptar** `/api/`, `/auth/` ni `/sw.js` para no romper Supabase Auth ni peticiones dinámicas.
- Usar `self.skipWaiting()` en `install` y `self.clients.claim()` en `activate` para actualizaciones inmediatas.

### 4. Crear pantalla offline `app/offline/page.tsx`
Página `"use client"` sencilla con botón **Reintentar** (`window.location.reload()`).

### 5. Excluir rutas PWA en `proxy.ts` (o `middleware.ts`)
Asegúrate de que el matcher y `isPublicRoute` **no redirijan a `/login`**:
- En `isPublicRoute`: incluir `pathname === "/offline"`.
- En `config.matcher`: excluir `sw\\.js`, `manifest\\.webmanifest`, `apple-icon\\.png` y extensiones `.ico`, `.webmanifest`, `.png`, `.svg`, `.jpg`, `.webp`.

### 6. Headers de seguridad en `next.config.ts`
Agregar bloque específico para `/sw.js` en `headers()`:
```ts
{
  source: "/sw.js",
  headers: [
    { key: "Content-Type", value: "application/javascript; charset=utf-8" },
    { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
    { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
  ],
}
```

### 7. Metadatos, Viewport y Registro en `app/layout.tsx`
- Exportar `metadata` con `applicationName` y `appleWebApp: { capable: true, statusBarStyle: "default", title: "NombreApp" }`.
- Exportar `viewport: Viewport = { themeColor: "#f4f8fc", viewportFit: "cover" }`.
- Montar `<PwaRegistrar />` en `<body>`, que registra `/sw.js` con `{ scope: "/", updateViaCache: "none" }`.
- *(Opcional)* Sincronizar `<meta name="theme-color">` dinámicamente desde `ThemeProvider` al cambiar entre modo claro y oscuro.

### 8. Safe Areas y Banner de Instalación
- En barras fijas inferiores/superiores (`AppShell.tsx`): usar `env(safe-area-inset-bottom)` y `env(safe-area-inset-top)` para no chocar con la barra de gestos o notch.
- En `globals.css`: agregar `overscroll-behavior-y: none` dentro de `@media (display-mode: standalone)`.
- Crear `InstallAppCard.tsx`: escucha `beforeinstallprompt` en Android/Chrome y muestra guía de *Compartir → Añadir a pantalla de inicio* en Safari iOS (ocultándose automáticamente si `display-mode: standalone`).

---

## Nivel 2: Web Push Notifications (en segundo plano)

### 1. Instalar dependencias y generar claves VAPID
```powershell
pnpm add web-push; if ($LASTEXITCODE -eq 0) { pnpm add -D @types/web-push }
```
*(En PowerShell usa `;` en lugar de `&&`).*

Generar claves VAPID y guardarlas en `.env.local`:
```env
NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:tu-correo@dominio.com
```
> **Importante:** `VAPID_SUBJECT` debe iniciar con `mailto:` o `https://`. Normalízalo en código por si falta el prefijo. Nunca imprimas ni subas `VAPID_PRIVATE_KEY` a Git.

### 2. Migración SQL en Supabase (`supabase/migrate_push_subscriptions.sql`)
Crear tabla `public.push_subscriptions` (`id`, `user_id`, `endpoint unique`, `p256dh`, `auth`, `user_agent`, `created_at`, `updated_at`), activar RLS y **otorgar permisos `GRANT`** explícitos:
```sql
alter table public.push_subscriptions enable row level security;

create policy "Users manage own push subscriptions"
  on public.push_subscriptions
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on table public.push_subscriptions to authenticated;
grant all on table public.push_subscriptions to service_role;
```
> **Pitfall común:** Si olvidas el `grant ... to authenticated`, Supabase devolverá `permission denied for table push_subscriptions` aunque la política RLS exista.

### 3. Helper de servidor (`lib/push/server.ts`)
- En `web-push@4.0.0`, usar **importaciones nombradas** (no existe `export default`):
  ```ts
  import { sendNotification, setVapidDetails, type PushSubscription as WebPushSub } from "web-push";
  ```
- Configurar `setVapidDetails` de forma lazy y detectar códigos `404` / `410` para marcar suscripciones expiradas y eliminarlas de la base de datos.

### 4. Endpoints API
- `app/api/notifications/push/subscribe/route.ts`:
  - `GET`: devuelve `{ ok: true, count }` de dispositivos del usuario autenticado.
  - `POST`: valida `endpoint` (`https://`), `keys.p256dh`, `keys.auth` y hace `upsert` por `endpoint`.
  - `DELETE`: elimina el `endpoint` del usuario.
- `app/api/notifications/push/send/route.ts`:
  - `POST`: envía notificación a todas las suscripciones del usuario y limpia las expiradas (`404`/`410`).

### 5. Listeners en `public/sw.js`
- `self.addEventListener("push", ...)`: parsea `event.data.json()` y llama `self.registration.showNotification(...)`.
- `self.addEventListener("notificationclick", ...)`: enfoca una ventana abierta o abre `targetUrl` con `clients.openWindow(targetUrl)`.

### 6. Interfaz en Ajustes (`PushNotificationsCard.tsx`)
- Verifica `"serviceWorker" in navigator && "PushManager" in window`.
- Evita `setState` síncrono dentro de `useEffect` (usa una función `async init()` interna para cumplir con React 19 / `eslint-config-next`).
- En iOS, muestra aviso si aún no está abierta en modo `standalone`.
- Incluye interruptor de suscripción, conteo de dispositivos y botón **Probar Push**.

---

## Verificación final
1. Ejecutar en PowerShell:
   ```powershell
   pnpm lint; if ($LASTEXITCODE -eq 0) { pnpm build }
   ```
2. En DevTools → **Application → Manifest** y **Service Workers**: verificar que no haya errores y que `/sw.js` esté `activated and is running`.
3. En producción: recordar copiar `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT` a las variables de entorno del hosting (ej. Vercel) y probar con **HTTPS**.
