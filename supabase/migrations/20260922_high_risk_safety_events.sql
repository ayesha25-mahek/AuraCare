-- Migration: High-Risk Safety Event Tracking
-- Creates persistent tracking for HIGH_RISK_SELF_HARM and IMMEDIATE_DANGER events
-- Strict privacy: Does NOT store full chat text or sensitive credentials

create table if not exists public.high_risk_safety_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  risk_level text not null check (risk_level in ('HIGH_RISK_SELF_HARM', 'IMMEDIATE_DANGER')),
  confidence text not null check (confidence in ('LOW', 'MODERATE', 'HIGH', 'Low', 'Moderate', 'High')),
  evidence_type text not null,
  source_type text not null default 'chat' check (source_type in ('chat', 'check_in', 'voice_analysis', 'manual')),
  status text not null default 'active' check (status in ('active', 'in_progress', 'resolved', 'dismissed')),
  human_review_status text not null default 'pending' check (human_review_status in ('not_required', 'pending', 'in_review', 'reviewed', 'escalated')),
  voice_call_status text not null default 'not_initiated' check (voice_call_status in ('not_initiated', 'pending', 'connected', 'failed', 'completed', 'cancelled')),
  resolution_note text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes for efficient lookups
create index if not exists idx_high_risk_safety_events_user_id on public.high_risk_safety_events(user_id);
create index if not exists idx_high_risk_safety_events_status on public.high_risk_safety_events(status);
create index if not exists idx_high_risk_safety_events_created_at on public.high_risk_safety_events(created_at desc);

-- Automatic updated_at trigger
create or replace function public.update_high_risk_safety_events_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists update_high_risk_safety_events_timestamp on public.high_risk_safety_events;
create trigger update_high_risk_safety_events_timestamp
before update on public.high_risk_safety_events
for each row execute function public.update_high_risk_safety_events_updated_at();

-- Row Level Security (RLS)
alter table public.high_risk_safety_events enable row level security;

-- Policy 1: Victims can view their own safety events
drop policy if exists "victims view own safety events" on public.high_risk_safety_events;
create policy "victims view own safety events"
  on public.high_risk_safety_events for select
  using (auth.uid() = user_id);

-- Policy 2: Users can insert their own safety events
drop policy if exists "users create own safety events" on public.high_risk_safety_events;
create policy "users create own safety events"
  on public.high_risk_safety_events for insert
  with check (auth.uid() = user_id);

-- Policy 3: Authorized support staff can view safety events for assigned victims or caseload
drop policy if exists "staff view assigned safety events" on public.high_risk_safety_events;
create policy "staff view assigned safety events"
  on public.high_risk_safety_events for select
  using (
    coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff', 'district_officer', 'state_officer', 'national_admin', 'system_admin')
    and (
      exists (
        select 1
        from public.counsellor_victim_assignments a
        where a.counsellor_id = auth.uid()
          and a.victim_id = high_risk_safety_events.user_id
          and a.status = 'active'
      )
      or exists (
        select 1
        from public.check_in_schedules s
        where s.victim_user_id = high_risk_safety_events.user_id
          and s.assigned_by = auth.uid()
      )
      or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('district_officer', 'state_officer', 'national_admin', 'system_admin')
    )
  );

-- Policy 4: Authorized support staff can update safety events (e.g. human review status, resolution note)
drop policy if exists "staff update assigned safety events" on public.high_risk_safety_events;
create policy "staff update assigned safety events"
  on public.high_risk_safety_events for update
  using (
    coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff', 'district_officer', 'state_officer', 'national_admin', 'system_admin')
    and (
      exists (
        select 1
        from public.counsellor_victim_assignments a
        where a.counsellor_id = auth.uid()
          and a.victim_id = high_risk_safety_events.user_id
          and a.status = 'active'
      )
      or exists (
        select 1
        from public.check_in_schedules s
        where s.victim_user_id = high_risk_safety_events.user_id
          and s.assigned_by = auth.uid()
      )
      or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('district_officer', 'state_officer', 'national_admin', 'system_admin')
    )
  )
  with check (
    coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff', 'district_officer', 'state_officer', 'national_admin', 'system_admin')
  );
