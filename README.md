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
