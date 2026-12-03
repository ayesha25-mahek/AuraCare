-- Migration: Secure RLS for Victim Help / Assistance Requests
-- 1. Ensure table exists without recreating
create table if not exists public.help_requests (
  id text primary key,
  victim_user_id text not null,
  victim_name text not null,
  support_type text not null,
  support_label text not null,
  icon text not null default '🛡️',
  priority text not null default 'normal',
  status text not null default 'pending',
  notes text default '',
  requested_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 2. Revoke anon access and grant authenticated permissions
revoke all on public.help_requests from anon;
grant select, insert, update on public.help_requests to authenticated;

-- 3. Enable RLS
alter table public.help_requests enable row level security;

-- 4. Drop existing / permissive policies
drop policy if exists "Allow all authenticated users to read help_requests" on public.help_requests;
drop policy if exists "Allow all users to insert help_requests" on public.help_requests;
drop policy if exists "Allow all users to update help_requests" on public.help_requests;
drop policy if exists "victims view own help requests" on public.help_requests;
drop policy if exists "victims insert own help requests" on public.help_requests;
drop policy if exists "counselors view assigned victims help requests" on public.help_requests;
drop policy if exists "counselors update assigned victims help requests" on public.help_requests;

-- 5. Victim Policies
-- Victim can SELECT only their own help requests
create policy "victims view own help requests"
  on public.help_requests for select
  to authenticated
  using (
    auth.uid()::text = victim_user_id
  );

-- Victim can INSERT only their own help requests
create policy "victims insert own help requests"
  on public.help_requests for insert
  to authenticated
  with check (
    auth.uid()::text = victim_user_id
  );

-- 6. Counselor / Support Staff Policies
-- Assigned Counsellor/Staff can SELECT help requests of their assigned victims
create policy "counselors view assigned victims help requests"
  on public.help_requests for select
  to authenticated
  using (
    exists (
      select 1
      from public.counsellor_victim_assignments a
      where a.counsellor_id = auth.uid()
        and a.victim_id::text = help_requests.victim_user_id
        and a.status = 'active'
    )
    or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff')
  );

-- Assigned Counsellor/Staff can UPDATE status of their assigned victims' requests
create policy "counselors update assigned victims help requests"
  on public.help_requests for update
  to authenticated
  using (
    exists (
      select 1
      from public.counsellor_victim_assignments a
      where a.counsellor_id = auth.uid()
        and a.victim_id::text = help_requests.victim_user_id
        and a.status = 'active'
    )
    or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff')
  )
  with check (
    exists (
      select 1
      from public.counsellor_victim_assignments a
      where a.counsellor_id = auth.uid()
        and a.victim_id::text = help_requests.victim_user_id
        and a.status = 'active'
    )
    or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff')
  );
