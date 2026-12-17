# Manuel Lora — 60 Años

Invitación digital bilingüe (español e inglés) para el cumpleaños #60 de Manuel Lora, con enlaces personalizados por invitado, confirmación RSVP, pases con código QR único, panel de administración protegido por PIN, página independiente de registro de llegada (`/puerta`) y despliegue listo para CapRover con PostgreSQL integrado.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server
- `pnpm --filter @workspace/manuel-lora-60 run dev` — run the web app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- CapRover deployment guide: `CAPROVER.md`

## Stack

- pnpm workspaces, Node.js 22/24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS + Wouter + TanStack Query + `qrcode.react` + `html5-qrcode`
- API: Express 5 + Zod (`zod/v4`) + signed HTTP-only PIN session cookie
- DB: PostgreSQL + Drizzle ORM (`event_settings`, `guests`)
- Deployment: Replit or single-container CapRover Docker (`Dockerfile` + `captain-definition` + embedded PostgreSQL)

## Main Routes

- `/` — Public bilingual invitation showcase
- `/i/:code` — Personalized guest invitation, RSVP form, and downloadable/printable QR pass
- `/admin` — PIN-protected organizer console (Overview, Guests & WhatsApp tracking, Dedications booklet, Event & Schedule Settings)
- `/puerta` (and `/checkin`) — Fast standalone mobile door check-in page with QR scanner and partial guest check-in
