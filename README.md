# Protrack GPS Website

Official website for Protrack GPS (protrackgps.co.ke).

## Stack
- Next.js 16 (App Router, TypeScript) + Tailwind CSS 4
- npm workspaces monorepo (`apps/*`, `packages/*`)

## Structure
```
apps/web   → Next.js website (landing page, later: shop, bookings, customer portal)
```

## Run locally
```powershell
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint
```

## Edit content
Phone, email, nav links, stats and social/app-store URLs live in `apps/web/lib/site.ts`.
