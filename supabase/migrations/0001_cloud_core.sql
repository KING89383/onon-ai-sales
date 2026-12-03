-- ONON AI Sales cloud core schema (Supabase/Postgres).
-- Apply only after creating a Supabase project and reviewing this migration.
-- Private rows are isolated to the authenticated owner by row-level security.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = timezone('utc', now()); return new; end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  company text not null, contact text, email text, industry text, website text, notes text,
  source text not null default 'manual',
  status text not null default 'New',
  score integer not null default 0 check (score between 0 and 100),
  outreach_eligibility text not null default 'unknown'
    check (outreach_eligibility in ('unknown','eligible','ineligible','suppressed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (id, owner_id)
);

create table if not exists public.contact_permissions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid not null,
  purpose text not null, legal_basis text not null, evidence text, source_url text,
  captured_at timestamptz, expires_at timestamptz, revoked_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  unique (id, owner_id),
  foreign key (lead_id, owner_id) references public.leads(id, owner_id) on delete cascade
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid not null,
  channel text not null default 'email', subject text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (id, owner_id),
  foreign key (lead_id, owner_id) references public.leads(id, owner_id) on delete cascade
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null,
  direction text not null check (direction in ('inbound','outbound','draft')),
  body text not null, provider_message_id text,
  created_at timestamptz not null default timezone('utc', now()),
  foreign key (conversation_id, owner_id) references public.conversations(id, owner_id) on delete cascade
);

create table if not exists public.website_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid,
  business_name text not null, status text not null default 'draft',
  language text not null default 'English',
  content jsonb not null default '{}'::jsonb, exported_file_path text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  foreign key (lead_id, owner_id) references public.leads(id, owner_id) on delete cascade
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  status text not null default 'draft'
    check (status in ('draft','review','queued','paused','completed','cancelled')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (id, owner_id)
);

create table if not exists public.campaign_recipients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  campaign_id uuid not null,
  lead_id uuid not null,
  permission_id uuid,
  eligibility_status text not null default 'pending'
    check (eligibility_status in ('pending','eligible','blocked','suppressed')),
  sent_at timestamptz, opted_out_at timestamptz, provider_message_id text,
  created_at timestamptz not null default timezone('utc', now()),
  unique (campaign_id, lead_id),
  foreign key (campaign_id, owner_id) references public.campaigns(id, owner_id) on delete cascade,
  foreign key (lead_id, owner_id) references public.leads(id, owner_id) on delete cascade,
  foreign key (permission_id, owner_id) references public.contact_permissions(id, owner_id)
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  action text not null, entity_type text not null, entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists leads_owner_updated_idx on public.leads(owner_id, updated_at desc);
create index if not exists permissions_owner_lead_idx on public.contact_permissions(owner_id, lead_id);
create index if not exists conversations_owner_lead_idx on public.conversations(owner_id, lead_id);
create index if not exists messages_owner_conversation_idx on public.messages(owner_id, conversation_id, created_at);
create index if not exists projects_owner_updated_idx on public.website_projects(owner_id, updated_at desc);
create index if not exists campaign_recipients_owner_campaign_idx on public.campaign_recipients(owner_id, campaign_id);

do $$
declare t text;
begin
  foreach t in array array['profiles','leads','contact_permissions','conversations','messages','website_projects','campaigns','campaign_recipients','audit_events']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists leads_set_updated_at on public.leads;
create trigger leads_set_updated_at before update on public.leads for each row execute function public.set_updated_at();
drop trigger if exists conversations_set_updated_at on public.conversations;
create trigger conversations_set_updated_at before update on public.conversations for each row execute function public.set_updated_at();
drop trigger if exists website_projects_set_updated_at on public.website_projects;
create trigger website_projects_set_updated_at before update on public.website_projects for each row execute function public.set_updated_at();
drop trigger if exists campaigns_set_updated_at on public.campaigns;
create trigger campaigns_set_updated_at before update on public.campaigns for each row execute function public.set_updated_at();

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select using (id = auth.uid());
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles for insert with check (id = auth.uid());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['leads','contact_permissions','conversations','messages','website_projects','campaigns','campaign_recipients','audit_events']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_owner_all', t);
    execute format('create policy %I on public.%I for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t || '_owner_all', t);
  end loop;
end;
$$;
