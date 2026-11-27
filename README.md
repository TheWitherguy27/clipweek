# Clipweek

Website and order system for Clipweek, a short-form clipping studio: landing page, a 3-step order flow with video links/uploads, private order tracking pages, a contact form, and an admin "Studio" for managing orders and delivering clips.

**Stack:** Vite + React + TypeScript, Supabase (Postgres, Storage, Auth), GitHub Pages.

## Pages
- `/` landing page · `/order` order flow · `/track/:id?t=…` private order page · `/orders` orders on this device
- `/contact`, `/terms`, `/privacy`
- `/admin` studio: sign in by email link, manage orders, mark paid, upload/deliver clips, handle change requests and messages

## Configuration (GitHub → Settings → Secrets and variables → Actions → Variables)
| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Supabase project (anon key is public by design; all access is guarded by RLS) |

Database schema and security rules: `supabase/migrations/`.

## Develop
```bash
npm install
npm run dev
```
