# Database (Supabase)

There is **one** Supabase project for TokenOtter: the one in `site/config.js`. Its structure lives here, in `migrations/`, and nowhere else. Don't change tables, policies or grants by clicking in the Supabase dashboard; add a migration and open a PR.

## First time on a machine

Install the Supabase CLI (https://supabase.com/docs/guides/local-development/cli/getting-started), then from the repo root:

```bash
supabase login
supabase init            # once per repo: creates supabase/config.toml (commit it)
supabase link --project-ref <ref from site/config.js>
```

The baseline `20261125202102_dashboard_schema.sql` was applied by hand before this folder existed. Mark it as applied once, so the CLI doesn't run it again:

```bash
supabase migration repair 20261125202102 --status applied
supabase migration list  # local and remote should both show it
```

## Making a change

```bash
supabase migration new add_something      # creates migrations/<timestamp>_add_something.sql
# write the SQL: tables, RLS policies, grants (new projects grant nothing by default)
supabase db push --dry-run                 # shows what would run
```

Open a PR with the migration and the code that needs it. After the PR is merged, one founder runs `supabase db push` against the live project. Never edit a migration that has been applied; add a new one.

Every table in `public` needs row level security on, and explicit grants. The service key is only used by `functions/api/*` (Cloudflare secret `SUPABASE_SERVICE_KEY`), never in `site/`.
