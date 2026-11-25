
## Cloudflare Pages (new host, replaces Vercel once cut over)
Site is `site/`, API is `functions/api/*` (Pages Functions), dashboard data is in Supabase (`supabase/schema.sql`).
Deploy: `npm run deploy`. Secrets via `wrangler pages secret put NAME --project-name tokenotter`: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET,
RAZORPAY_PLAN_ID, LICENSE_SIGNING_KEY, SUPABASE_URL, SUPABASE_SERVICE_KEY. Public Supabase URL and publishable key go in `site/config.js`.
Until cutover, every change to `api/` must be mirrored in `functions/api/`.
Warning: `wrangler pages dev` reads `.env`, so local API calls hit LIVE Razorpay. Use test keys in `.dev.vars` instead.

## Deploying this project (old Vercel host)
This project is hosted on Vercel (project `tokenotter`, scope token-otter), served at https://www.tokenotter.com.
When the user asks to ship or update it, run `vercel deploy --prod --yes` from this folder. Secrets (RAZORPAY_*, LICENSE_SIGNING_KEY)
live in the Vercel project's environment, never in this repo. An older copy runs on Antideploy (id in .antideploy.json); it is no longer the main host.
