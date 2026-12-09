-- Idempotency ledger for Gmail inbox triage, including messages intentionally skipped.
-- Contains message identifiers and compact status/reason only, never email bodies.
create table if not exists public.gmail_inbox_triage (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  gmail_message_id text not null,
  sender_email text,
  subject text,
  outcome text not null check (outcome in ('drafted', 'skipped', 'suppressed', 'already_queued', 'processing_error')),
  reason text,
  processed_at timestamptz not null default timezone('utc', now()),
  unique (workspace_id, gmail_message_id)
);
create index if not exists gmail_inbox_triage_workspace_date_idx
  on public.gmail_inbox_triage (workspace_id, processed_at desc);
alter table public.gmail_inbox_triage enable row level security;
-- No anon/authenticated policies; server service-role access only.
