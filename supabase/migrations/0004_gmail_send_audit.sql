create table if not exists public.gmail_send_audit (
  id bigint generated always as identity primary key,
  workspace_id text not null,
  recipient_hash text not null check (length(recipient_hash) = 64),
  outcome text not null check (outcome in ('sent', 'failed')),
  gmail_message_id text,
  error_code text,
  created_at timestamptz not null default now()
);

create index if not exists gmail_send_audit_workspace_created_idx
  on public.gmail_send_audit (workspace_id, created_at desc);

alter table public.gmail_send_audit enable row level security;

-- No client-facing policies: the server uses the Supabase service role key.
-- Never expose SUPABASE_SERVICE_ROLE_KEY to browser code.
