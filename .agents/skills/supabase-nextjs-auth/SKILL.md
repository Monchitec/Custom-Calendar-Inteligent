---
name: supabase-nextjs-auth
description: >-
  Plantilla completa y reutilizable para implementar autenticación profesional
  en Next.js 16 (App Router) con Supabase Auth: inicio de sesión sin contraseña
  con código OTP al correo (6–8 dígitos), Google OAuth, Custom SMTP, aislamiento
  de datos por usuario con RLS, páginas legales para verificación de Google y
  endurecimiento de seguridad en producción.
---

# Plantilla de Autenticación Profesional — Next.js 16 + Supabase Auth

Guía paso a paso y lista de verificación para agregar autenticación moderna (estilo Notion/Linear: **Correo con código OTP + Continuar con Google**) a cualquier aplicación web con Next.js 16, React 19, TypeScript y Supabase.

---

## Fase 1: Configuración en la nube (Supabase + Google Cloud + SMTP)

### 1.1 Variables de entorno (`.env.local` y hosting de producción)
Obtener desde **Supabase → Project Settings → API**:
```env
NEXT_PUBLIC_SUPABASE_URL=https://<tu-proyecto>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=<tu-clave-publishable-o-anon>
```
> En todo el código leer `process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY` para compatibilidad con claves nuevas y antiguas de Supabase.

### 1.2 Google OAuth (Google Cloud Console)
1. En **Supabase → Authentication → Sign In / Providers → Google**, copiar la **Callback URL** (`https://<tu-proyecto>.supabase.co/auth/v1/callback`).
2. En **[console.cloud.google.com](https://console.cloud.google.com)** → crear/elegir proyecto → **Google Auth Platform**:
   - **Overview → Get started:** elegir **External**, nombre de la app y correo de soporte.
   - **Clients → Create OAuth client:** tipo **Web application** → agregar en **Authorized redirect URIs** la Callback URL de Supabase → **Create**.
   - Copiar **Client ID** y **Client Secret** y pegarlos en Supabase → **Google** → activar **Enable Sign in with Google** → **Save**.
3. En **Supabase → Authentication → URL Configuration**:
   - **Site URL:** `https://tudominio.com` *(sin `/**`; **obligatorio** cambiarlo de `http://localhost:3000` al dominio real, porque Supabase redirige aquí cuando hay un error OAuth como `flow_state_already_used`)*.
   - **Redirect URLs (con `/**` al final):**
     - `http://localhost:3000/**` *(solo para tus pruebas en local)*
     - `https://tudominio.com/**`
     - `https://www.tudominio.com/**`

### 1.3 Correo propio (Custom SMTP) y plantillas OTP
El SMTP gratuito por defecto de Supabase limita el envío (~2 correos/hora) y bloquea la edición de plantillas.
1. En **Supabase → Authentication → Emails → SMTP Settings**:
   - Activar **Enable Custom SMTP**.
   - Configurar tu servidor (ej. Hostinger: `smtp.hostinger.com`, puerto `465`, usuario `no-reply@tudominio.com`, contraseña, **Sender email** idéntico al usuario y **Sender name** con el nombre de tu app).
2. En **Supabase → Authentication → Emails → Templates**, actualizar **AMBAS** plantillas:
   - **`Confirm sign up`** (se usa la primera vez que entra un correo nuevo).
   - **`Magic link or OTP`** (se usa cuando el correo ya existe).
   - **Subject:** `Tu código temporal de inicio de sesión en <TuApp>` *(sin incluir el código en el asunto si prefieres privacidad en pantalla bloqueada)*.
   - **Body (Source):**
     ```html
     <h2>Tu código de acceso a TuApp</h2>
     <p>Usa este código temporal para iniciar sesión:</p>
     <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px;">{{ .Token }}</p>
     <p>Este código vence en pocos minutos. Si no solicitaste este acceso, puedes ignorar este correo.</p>
     ```

---

## Fase 2: Configuración base en Next.js 16

### 2.1 Dependencias
```bash
pnpm add @supabase/supabase-js @supabase/ssr
```

### 2.2 Archivos base
1. **`lib/supabase/client.ts`** (navegador):
   - Usar `createBrowserClient(url, key)` de `@supabase/ssr` (guarda la sesión en cookies compatibles con SSR/Proxy).
2. **`lib/supabase/server.ts`** (servidor):
   - Helper `createSupabaseServerClient()` usando `createServerClient` de `@supabase/ssr` y `await cookies()` de `next/headers`.
3. **`proxy.ts` en la raíz** *(Next.js 16 deprecó `middleware.ts`)*:
   - Exportar `export async function proxy(request: NextRequest)`.
   - **Regla crítica:** si `request.nextUrl.pathname.startsWith("/auth/callback")`, retornar `NextResponse.next({ request })` de inmediato para no interferir con el intercambio de cookies PKCE.
   - Refrescar la sesión con `await supabase.auth.getUser()`.
   - Definir rutas públicas: `/login`, `/privacidad`, `/terminos`, `/auth/*`, `/api/*`.
   - Si `!user && !isPublicRoute` → redirigir a `/login`.
   - Si `user && pathname === "/login"` → redirigir a `/`.
   - Excluir en `config.matcher` archivos estáticos (`_next/static`, `_next/image`, `favicon.ico`, imágenes).

---

## Fase 3: Flujo OAuth, Login sin contraseña y Menú de Usuario

### 3.1 Ruta `app/auth/callback/route.ts`
- **Regla crítica de producción:** crear `response = NextResponse.redirect(...)` **antes** de `exchangeCodeForSession(code)` y escribir las cookies directamente en `response.cookies.set(...)` (no depender de `cookies()` de `next/headers` con `NextResponse.redirect`, ya que puede perder la cookie en el primer intento en producción).
- Sanitizar `next` (`rawNext.startsWith("/") && !rawNext.startsWith("//")`).
- Validar `x-forwarded-host` contra una lista blanca de dominios permitidos (`ALLOWED_FORWARDED_HOSTS`) para evitar *Open Redirect*.

### 3.2 Página `/login` y componentes (`components/auth/`)
Orden recomendado (estilo Notion):
1. **Logo + Título de la app** (sin subtítulos largos innecesarios).
2. **`EmailOtpForm.tsx`** (arriba):
   - Paso 1: input de correo (`Escribe tu dirección de correo electrónico`) → `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })`.
   - Paso 2: input numérico que acepte **de 6 a 8 dígitos** (`maxLength={8}`, porque Supabase puede emitir OTP de 6 u 8 dígitos según configuración) → `supabase.auth.verifyOtp({ email, token, type: "email" })` → `router.replace("/")` + `router.refresh()`.
   - Incluir botón **"Cambiar correo"** y **"Reenviar código"** con temporizador de 60 segundos.
3. Separador `o continúa con`.
4. **`GoogleSignInButton.tsx`** (abajo):
   - Llama a `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback` } })`.
   - **Regla crítica (`bfcache`):** escuchar `window.addEventListener("pageshow", ...)` y `document.addEventListener("visibilitychange", ...)` para resetear `loading = false` si el usuario presiona el botón **Atrás** desde Google.
5. **`LoginErrorBanner.tsx`**:
   - Si usa `useSearchParams()` para `?error=auth`, envolverlo siempre en `<Suspense fallback={null}>` (obligatorio con `cacheComponents: true`).
6. Enlaces discretos al pie: `/privacidad` y `/terminos`.
7. En `AppShell.tsx`: ocultar sidebar/nav en `/login`, `/privacidad` y `/terminos` (siempre **después** de declarar todos los hooks de React).

### 3.3 Menú de cuenta (`UserAccountMenu.tsx`)
- Inicializar `loading` con `useState(() => isSupabaseConfigured())` (evitar `setState` síncrono dentro de `useEffect` por ESLint React 19).
- Escuchar `supabase.auth.getUser()` y `supabase.auth.onAuthStateChange(...)`.
- Mostrar avatar de Google (`referrerPolicy="no-referrer"`) o inicial del usuario + popover con nombre, correo y botón **"Cerrar sesión"** (`supabase.auth.signOut()` + `router.refresh()`).

---

## Fase 4: Aislamiento de datos por usuario (RLS + `user_id`)

### 4.1 Migración SQL idempotente
Para cada tabla de negocio:
1. Agregar `user_id uuid references auth.users(id) on delete cascade default auth.uid()`.
2. Si hay datos previos, asignarlos al propietario existente en `auth.users` antes de `set not null`.
3. Crear índice en `(user_id)`.
4. Revocar permisos de `anon` y otorgar `select, insert, update, delete` solo a `authenticated`.
5. Activar RLS con política estricta:
   ```sql
   create policy "Users manage own rows" on public.<tabla>
     for all to authenticated
     using (auth.uid() = user_id)
     with check (auth.uid() = user_id);
   ```
6. **Storage (`storage.objects`):** lectura pública solo si el bucket lo requiere; `insert` para `authenticated`; `update` y `delete` restringidos a `owner = auth.uid()`.

### 4.2 Evitar choques de Primary Key entre usuarios
- **Tablas de configuración (1 fila por usuario):** usar `id = userId` (nunca un ID fijo como `"default"`).
- **Datos semilla iniciales:** generar IDs únicos por usuario (ej. `prf_${userId.slice(0, 8)}_personal`), nunca IDs estáticos compartidos.
- **Realtime:** filtrar suscripciones con `filter: "user_id=eq." + userId` y reconectar al cambiar `authUserId`.

---

## Fase 5: Producción, Branding de Google y Seguridad

### 5.1 Páginas legales públicas (obligatorias para publicar en Google)
- Crear `/privacidad` y `/terminos` accesibles sin sesión, usando un correo formal de contacto (`help@tudominio.com`, no correo personal).
- Desplegar a producción primero para que Google pueda verificar los enlaces.
- En **Google Cloud → Google Auth Platform → Branding**: configurar `App name`, logo, `Application home page`, `Privacy policy link`, `Terms of service link` y `Authorized domains` (`tudominio.com` y `supabase.co`).
- En **Audience**: hacer clic en **Publish app** y enviar verificación en **Verification Center** (toma 1–5 días hábiles para branding básico).

### 5.2 Checklist de seguridad obligatorio antes de lanzar
- [ ] **Todas las rutas `/api/*` privadas verifican sesión** con `createSupabaseServerClient()` → `supabase.auth.getUser()` (responder `401` si no hay sesión), especialmente endpoints que envían correos o consumen créditos.
- [ ] Validar formato y longitudes máximas de payloads en API routes y no exponer errores internos en respuestas `500`.
- [ ] Configurar headers HTTP de seguridad en `next.config.ts` (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`).
- [ ] Confirmar que `.env.local` esté en `.gitignore` y nunca se suba al repositorio.
- [ ] Verificar con `pnpm lint` y `pnpm build` antes de desplegar.

---

## Trampas comunes ya resueltas

| Síntoma | Causa | Solución |
| :--- | :--- | :--- |
| El primer login con Google devuelve a `/login` en producción | `cookies()` de `next/headers` no se adjunta al `NextResponse.redirect` o `proxy.ts` interfiere | Escribir cookies directo en `response.cookies.set(...)` dentro de `/auth/callback` y saltar `/auth/callback` en `proxy.ts` |
| El botón de Google queda girando al presionar Atrás | El navegador restaura el estado desde `bfcache` | Resetear `loading` en eventos `pageshow` y `visibilitychange` |
| Llega un enlace en inglés en vez del código OTP | Usuarios nuevos usan `Confirm sign up`, no `Magic link or OTP` | Editar **ambas** plantillas con `{{ .Token }}` y activar Custom SMTP |
| El usuario no puede escribir el código completo | Supabase envió un OTP de 8 dígitos | Aceptar códigos de 6 a 8 dígitos (`maxLength={8}`) |
| Error de build con `useSearchParams()` | `cacheComponents: true` en Next.js 16 | Envolver el componente en `<Suspense fallback={null}>` |
| Error `flow_state_already_used` redirige a `localhost:3000` | `Site URL` sigue en `http://localhost:3000` y el usuario retrocedió en Google reutilizando el `state` | Cambiar **Site URL** a `https://tudominio.com` y agregar `/**` en **Redirect URLs** |
| Error ESLint `react-hooks/set-state-in-effect` | `setState` síncrono al inicio de un `useEffect` | Inicializar estado con `useState(() => ...)` y actualizar solo en callbacks asíncronos |
