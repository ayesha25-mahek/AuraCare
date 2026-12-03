-- Migration: Victim Location Sharing
-- Table for explicit, consent-based victim location sharing with assigned support staff

create table if not exists public.victim_location_shares (
  id uuid primary key default gen_random_uuid(),
  victim_user_id uuid not null references auth.users(id) on delete cascade,
  latitude double precision not null,
  longitude double precision not null,
  accuracy_meters double precision,
  shared_at timestamptz not null default now(),
  is_active boolean not null default true,
  stopped_at timestamptz null
);

-- 1. Create indexes for performance
create index if not exists idx_victim_location_shares_victim_user_id on public.victim_location_shares(victim_user_id);
create index if not exists idx_victim_location_shares_shared_at on public.victim_location_shares(shared_at desc);
create index if not exists idx_victim_location_shares_is_active on public.victim_location_shares(is_active);

-- 2. Revoke anon access and grant authenticated permissions
revoke all on public.victim_location_shares from anon;
grant select, insert, update on public.victim_location_shares to authenticated;

-- 3. Enable Row Level Security (RLS)
alter table public.victim_location_shares enable row level security;

-- 4. Drop existing policies to prevent conflicts
drop policy if exists "victims view own location shares" on public.victim_location_shares;
drop policy if exists "victims insert own location shares" on public.victim_location_shares;
drop policy if exists "victims update own location shares" on public.victim_location_shares;
drop policy if exists "counselors view assigned victims location shares" on public.victim_location_shares;

-- 5. Victim Policies
-- Victim can SELECT only their own location shares
create policy "victims view own location shares"
  on public.victim_location_shares for select
  to authenticated
  using (
    auth.uid() = victim_user_id
  );

-- Victim can INSERT only their own location shares
create policy "victims insert own location shares"
  on public.victim_location_shares for insert
  to authenticated
  with check (
    auth.uid() = victim_user_id
  );

-- Victim can UPDATE only their own location shares (e.g. stop sharing)
create policy "victims update own location shares"
  on public.victim_location_shares for update
  to authenticated
  using (
    auth.uid() = victim_user_id
  )
  with check (
    auth.uid() = victim_user_id
  );

-- 6. Counselor / Support Staff Policies
-- Assigned Counsellor/Staff can SELECT location shares only for victims assigned to them
create policy "counselors view assigned victims location shares"
  on public.victim_location_shares for select
  to authenticated
  using (
    exists (
      select 1
      from public.counsellor_victim_assignments a
      where a.counsellor_id = auth.uid()
        and a.victim_id = victim_location_shares.victim_user_id
        and a.status = 'active'
    )
  );
