-- Migration: Fast Emergency / Immediate Help Requests
-- Table for immediate help requests independent of AI/video models

create table if not exists public.emergency_help_requests (
  id text primary key,
  victim_user_id text not null,
  victim_name text not null,
  request_type text not null default 'IMMEDIATE_HELP',
  priority text not null default 'CRITICAL',
  status text not null default 'OPEN' check (status in ('OPEN', 'ACKNOWLEDGED', 'HUMAN_REVIEW', 'RESOLVED', 'FAILED')),
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  assigned_counsellor_id text,
  human_review_required boolean not null default true,
  notes text default ''
);

-- 1. Revoke anon access and grant authenticated permissions
revoke all on public.emergency_help_requests from anon;
grant select, insert, update on public.emergency_help_requests to authenticated;

-- 2. Enable Row Level Security (RLS)
alter table public.emergency_help_requests enable row level security;

-- 3. Drop existing policies to prevent conflicts
drop policy if exists "victims view own emergency requests" on public.emergency_help_requests;
drop policy if exists "victims insert own emergency requests" on public.emergency_help_requests;
drop policy if exists "counselors view assigned victims emergency requests" on public.emergency_help_requests;
drop policy if exists "counselors update assigned victims emergency requests" on public.emergency_help_requests;

-- 4. Victim Policies
-- Victim can SELECT only their own emergency requests
create policy "victims view own emergency requests"
  on public.emergency_help_requests for select
  to authenticated
  using (
    auth.uid()::text = victim_user_id
  );

-- Victim can INSERT only their own emergency requests (cannot update status)
create policy "victims insert own emergency requests"
  on public.emergency_help_requests for insert
  to authenticated
  with check (
    auth.uid()::text = victim_user_id
  );

-- 5. Counselor / Support Staff Policies
-- Assigned Counsellor/Staff can SELECT emergency requests of their assigned victims
create policy "counselors view assigned victims emergency requests"
  on public.emergency_help_requests for select
  to authenticated
  using (
    exists (
      select 1
      from public.counsellor_victim_assignments a
      where a.counsellor_id = auth.uid()
        and a.victim_id::text = emergency_help_requests.victim_user_id
        and a.status = 'active'
    )
    or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff')
  );

-- Assigned Counsellor/Staff can UPDATE emergency requests of their assigned victims
create policy "counselors update assigned victims emergency requests"
  on public.emergency_help_requests for update
  to authenticated
  using (
    exists (
      select 1
      from public.counsellor_victim_assignments a
      where a.counsellor_id = auth.uid()
        and a.victim_id::text = emergency_help_requests.victim_user_id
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
        and a.victim_id::text = emergency_help_requests.victim_user_id
        and a.status = 'active'
    )
    or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff')
  );
