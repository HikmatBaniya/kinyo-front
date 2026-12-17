# Kinyo front end

Next.js 15 + Tailwind. One deployment serves three apps, picked by the `Host` header in `src/middleware.ts`
(which asks the API `/v1/public/resolve`):

| Host | Route group | What |
|---|---|---|
| `localhost` | `src/app/m` | marketing |
| `app.localhost` | `src/app/d` | seller dashboard + platform admin (`/admin`) |
| `<slug>.localhost` or verified custom domain | `src/app/s` | server-rendered storefront |

```
copy .env.example .env.local
npm install
npm run dev        # http://localhost:3000 ; *.localhost resolves to 127.0.0.1 in Chrome/Edge/Firefox
```
Backend must run at `API_URL` (default http://localhost:8765, see ../kinyo/README.md).

## Android app (Capacitor)

The Android shell loads this existing Next.js app from a server because its middleware, server components, authentication callbacks, and tenant resolution need Next.js at runtime. No storefront or dashboard UI is duplicated. Local Android runs use one origin with the existing path-routing mode: `/` for marketing, `/app` for the dashboard, and `/s/<store-slug>` for any tenant storefront.

### One-time setup

1. Install Android Studio and its Android SDK / platform tools. Open this repository's `kinyo-frontend` folder in VS Code.
2. In a terminal here, run `npm install`, then `npm run android:sync:dev`.
3. Open the generated native project with `npm run android:open` and let Android Studio finish its first Gradle sync. You only need Android Studio for SDK/emulator setup and native build/run.
4. For push-notification testing, add the Firebase Android `google-services.json` for package `com.kinyo.mobile` at `android/app/google-services.json`. Keep it out of Git; this file is ignored. Push delivery also needs a Firebase project and a backend endpoint to store/use device tokens; this repository currently exposes the native registration hook only.

### Run on an Android device

Connect the phone and computer to the same trusted Wi-Fi network. Start the API in a backend terminal, replacing the example IP with the computer's Wi-Fi IPv4 address:

```powershell
$env:CORS_ORIGINS = "http://localhost:3000,http://192.168.1.20:3000"
uvicorn app.main:app --host 0.0.0.0 --reload --port 8765
```

In the frontend terminal run `npm run dev:android`. It binds Next.js to the LAN, enables path routing for this process only, and prints the API address. If the selected address is wrong, set `KINYO_DEV_HOST` (and optionally `KINYO_DEV_API_URL`) before starting it. Then run `npm run android:sync:dev`, open `android/` in Android Studio, select a device, and press Run. Allow the Android app through the computer firewall for ports 3000 and 8765. Tenant storefronts are available in the same app at `/s/<slug>`.

For an emulator, use the computer's LAN address the same way. The API must bind to `0.0.0.0`; `localhost` inside Android refers to the device itself.

### Native feature hooks

`src/lib/native.ts` provides on-demand helpers for camera capture, QR scanning, geolocation, and push-token registration. They request sensitive permissions only when called. `NativeAppSetup` configures the Android status bar. Web use remains unchanged. Push registration needs the local Firebase setup above; no notification permission is requested until a feature calls the registration helper.

### Production configuration

There is no localhost URL in `capacitor.config.ts`. It uses `KINYO_CAP_SERVER_URL` when set and rejects insecure non-local HTTP URLs; without it, Capacitor uses the small local setup screen. For a future mobile web-origin test, set this variable to an HTTPS address before running `npx cap sync android`. Tenant routes on one mobile origin require that Next.js deployment to enable `NEXT_PUBLIC_ROUTING=path`. Leave your existing production routing unchanged until you choose a mobile deployment approach. Next.js currently depends on server rendering and middleware, so do not treat `next export` as a production bundle for this app.
