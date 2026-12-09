-- Workspace-scoped contact preferences and inbound reply drafts.
-- Server-only access through the Supabase service role; no client policies.
-- This migration is additive and is not applied automatically.

create table if not exists public.workspace_contact_preferences (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  email text not null check (email = lower(email) and length(email) <= 254),
  status text not null default 'active' check (status in ('active', 'opted_out', 'blocked')),
  permission_basis text not null default 'unknown'
    check (permission_basis in ('inbound_request', 'explicit_consent', 'existing_customer', 'other', 'unknown')),
  evidence text,
  source text,
  captured_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (workspace_id, email)
);
create index if not exists workspace_contact_preferences_suppression_idx on public.workspace_contact_preferences (workspace_id, email, status);

create table if not exists public.gmail_reply_queue (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  gmail_message_id text not null,
  thread_id text,
  recipient_email text not null check (recipient_email = lower(recipient_email)),
  subject text not null check (length(subject) between 1 and 250),
  draft_body text not null check (length(draft_body) between 1 and 20000),
  status text not null default 'draft' check (status in ('draft', 'reviewed', 'dismissed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  expires_at timestamptz not null default (timezone('utc', now()) + interval '30 days'),
  unique (workspace_id, gmail_message_id)
);
create index if not exists gmail_reply_queue_workspace_status_idx on public.gmail_reply_queue (workspace_id, status, created_at desc);

alter table public.workspace_contact_preferences enable row level security;
alter table public.gmail_reply_queue enable row level security;
-- Intentionally no anon/authenticated policies. Only server-side service role may access these tables.
