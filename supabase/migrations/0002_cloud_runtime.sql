-- Server-only workspace backup and encrypted Gmail token storage.
-- No anon/authenticated policies are intentionally created. The server uses the Supabase service-role key only.

create table if not exists public.workspace_state (
  workspace_id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.gmail_token_store (
  workspace_id text primary key,
  encrypted_tokens text not null,
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.workspace_state enable row level security;
alter table public.gmail_token_store enable row level security;
-- Intentionally no client policies: access is server-only through service role.

create or replace function public.merge_workspace_state(p_workspace_id text, p_payload jsonb)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.workspace_state (workspace_id, payload, updated_at)
  values (p_workspace_id, coalesce(p_payload, '{}'::jsonb), timezone('utc', now()))
  on conflict (workspace_id)
  do update set
    payload = public.workspace_state.payload || excluded.payload,
    updated_at = timezone('utc', now());
$$;

revoke all on function public.merge_workspace_state(text, jsonb) from public, anon, authenticated;
grant execute on function public.merge_workspace_state(text, jsonb) to service_role;
