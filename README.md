# Kinyo front end

Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS 4 for [Kinyo](https://github.com/nishanneupane/kinyo),
a multi-tenant e-commerce platform for Nepali sellers.

One deployment serves three apps, picked by the `Host` header in `src/middleware.ts` (which asks the API
`/v1/public/resolve`):

| Host | Route group | App |
|---|---|---|
| `localhost` | `src/app/mkt` | Marketing site |
| `app.localhost` | `src/app/dash` | Seller dashboard + platform admin (`/admin`) |
| `<slug>.localhost` or a verified custom domain | `src/app/sf` | Server-rendered storefront |

Set `NEXT_PUBLIC_ROUTING=path` to run on a single hostname instead (`/app` for the dashboard, `/s/<slug>` for stores).

## Getting started

Requires Node.js 20+ and the [Kinyo back end](https://github.com/nishanneupane/kinyo) running at `API_URL`
(default `http://localhost:8765`).

```powershell
copy .env.example .env.local
npm install
npm run dev        # http://localhost:3000
```

`*.localhost` resolves to `127.0.0.1` in Chrome, Edge and Firefox.

## Scripts

| Command | Action |
|---|---|
| `npm run dev` | Dev server with Turbopack |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |

## Environment

| Variable | Purpose |
|---|---|
| `API_URL` | Back-end address used by the server |
| `NEXT_PUBLIC_API_URL` | Back-end address used by the browser |
| `NEXT_PUBLIC_ROUTING` | Unset for subdomains, `path` for one hostname |
| `NEXT_PUBLIC_ROOT_URL`, `NEXT_PUBLIC_APP_URL` | Marketing and dashboard URLs (subdomain mode) |

## License

[MIT](LICENSE)
