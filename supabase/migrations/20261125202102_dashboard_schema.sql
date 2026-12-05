-- TokenOtter dashboard schema (baseline). Already applied to the live project; see supabase/README.md.
-- Accounts are Supabase Auth users. Events are written only by /api/ingest (service key);
-- users can read their own rows and manage their own API keys.

create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null default 'default',
  key_hash text not null unique,          -- base64url sha256 of the key; the key itself is never stored
  created_at timestamptz not null default now()
);

create table public.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  event_id text not null,                 -- client-chosen id, makes retries idempotent
  ts timestamptz not null,
  project text not null,
  model text not null default '',
  input_tokens bigint not null default 0 check (input_tokens >= 0),
  output_tokens bigint not null default 0 check (output_tokens >= 0),
  cost_usd numeric(14,6) not null default 0 check (cost_usd >= 0),
  saved_usd numeric(14,6) not null default 0 check (saved_usd >= 0),             -- spend a cap or loop stop avoided
  could_save_usd numeric(14,6) not null default 0 check (could_save_usd >= 0),   -- avoidable spend that still happened
  unique (user_id, event_id)
);
create index usage_events_user_ts on public.usage_events (user_id, ts desc);

alter table public.api_keys enable row level security;
alter table public.usage_events enable row level security;

create policy "own keys: read" on public.api_keys for select to authenticated using (user_id = (select auth.uid()));
create policy "own keys: create" on public.api_keys for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own keys: delete" on public.api_keys for delete to authenticated using (user_id = (select auth.uid()));
create policy "own events: read" on public.usage_events for select to authenticated using (user_id = (select auth.uid()));

-- Dashboard rollups. security_invoker makes them obey the policies above.
create view public.project_totals with (security_invoker = true) as
  select user_id, project, count(*) as events,
         sum(input_tokens) as input_tokens, sum(output_tokens) as output_tokens,
         sum(cost_usd) as cost_usd, sum(saved_usd) as saved_usd, sum(could_save_usd) as could_save_usd,
         max(ts) as last_ts
  from public.usage_events group by user_id, project;

create view public.daily_totals with (security_invoker = true) as
  select user_id, (ts at time zone 'utc')::date as day,
         sum(input_tokens + output_tokens) as tokens, sum(cost_usd) as cost_usd, sum(saved_usd) as saved_usd
  from public.usage_events group by user_id, (ts at time zone 'utc')::date;

revoke all on public.api_keys, public.usage_events, public.project_totals, public.daily_totals from anon;

-- New Supabase projects do not grant table privileges automatically.
grant select on public.api_keys, public.usage_events to service_role;
grant insert on public.usage_events to service_role;
grant select, insert, delete on public.api_keys to authenticated;
grant select on public.usage_events, public.project_totals, public.daily_totals to authenticated;

-- At most 20 API keys per account.
create function public.limit_api_keys() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.api_keys where user_id = new.user_id) >= 20 then
    raise exception 'API key limit reached (20)';
  end if;
  return new;
end $$;
create trigger api_keys_limit before insert on public.api_keys for each row execute function public.limit_api_keys();
