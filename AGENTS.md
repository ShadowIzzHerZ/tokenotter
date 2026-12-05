# TokenOtter website and API

Public repo: the website, payment and license API, and the Supabase schema. The product itself (the Go binary) is in the private repo `tokenotter-core`; its `ARCHITECTURE.md`, `docs/TEAM.md` and `docs/HANDOFF.md` explain how the pieces fit and how the two founders work.

## How we work
- Branch from `main`, open a PR, the other founder reviews. Never push to `main` directly: every push to `main` deploys to tokenotter.com.
- Run `npm test` before a PR.
- Database changes only as new files in `supabase/migrations/` (see `supabase/README.md`), never by clicking in the dashboard.
- Secrets live in Cloudflare Pages secrets and the shared password manager. Only public values (Supabase URL, publishable key) go in git.
- Don't send anything from the user's machine to `/api/ingest` without opt-in.

## Cloudflare Pages (live host)
Site is `site/`, API is `functions/api/*` (Pages Functions), dashboard data is in Supabase (structure in `supabase/migrations/`; how to change it: `supabase/README.md`).
Deploy: `npm run deploy`. Secrets via `wrangler pages secret put NAME --project-name tokenotter`: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET,
RAZORPAY_PLAN_ID, LICENSE_SIGNING_KEY, SUPABASE_URL, SUPABASE_SERVICE_KEY. Public Supabase URL and publishable key go in `site/config.js`.
Warning: `wrangler pages dev` reads `.env`, so local API calls hit LIVE Razorpay. Use test keys in `.dev.vars` instead.
