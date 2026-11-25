
## Cloudflare Pages (live host)
Site is `site/`, API is `functions/api/*` (Pages Functions), dashboard data is in Supabase (`supabase/schema.sql`).
Deploy: `npm run deploy`. Secrets via `wrangler pages secret put NAME --project-name tokenotter`: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET,
RAZORPAY_PLAN_ID, LICENSE_SIGNING_KEY, SUPABASE_URL, SUPABASE_SERVICE_KEY. Public Supabase URL and publishable key go in `site/config.js`.
Warning: `wrangler pages dev` reads `.env`, so local API calls hit LIVE Razorpay. Use test keys in `.dev.vars` instead.
