-- Migration: Check-In History & Source Tracking
-- Supports permanent recording of both Scheduled and Self-Initiated victim check-ins with strict counselor caseload RLS

-- 1. Add missing tracking and evaluation columns to public.managed_check_in_responses
alter table if exists public.managed_check_in_responses
  add column if not exists check_in_source text not null default 'SELF_INITIATED',
  add column if not exists schedule_id uuid references public.check_in_schedules(id) on delete set null,
  add column if not exists schedule_title text,
  add column if not exists distress_score integer,
  add column if not exists risk_level text default 'NORMAL',
  add column if not exists human_review_status text default 'not_required',
  add column if not exists reviewed_by uuid references auth.users(id),
  add column if not exists reviewed_at timestamptz,
  add column if not exists signals_observed text[],
  add column if not exists engagement_score integer default 8;

-- 2. Performance indexes
create index if not exists idx_checkin_responses_victim on public.managed_check_in_responses(victim_user_id);
create index if not exists idx_checkin_responses_recorded on public.managed_check_in_responses(recorded_at desc);
create index if not exists idx_checkin_responses_source on public.managed_check_in_responses(check_in_source);
create index if not exists idx_checkin_responses_schedule on public.managed_check_in_responses(schedule_id);

-- 3. Row Level Security
alter table public.managed_check_in_responses enable row level security;

-- 4. Clean up old policies
drop policy if exists "victims manage own check-in responses" on public.managed_check_in_responses;
drop policy if exists "victims view own check-in responses" on public.managed_check_in_responses;
drop policy if exists "victims insert own check-in responses" on public.managed_check_in_responses;
drop policy if exists "counselors view assigned victims check-in responses" on public.managed_check_in_responses;
drop policy if exists "counselors update assigned victims check-in responses" on public.managed_check_in_responses;

-- 5. Victim Policies
create policy "victims view own check-in responses"
  on public.managed_check_in_responses for select
  to authenticated
  using (auth.uid() = victim_user_id);

create policy "victims insert own check-in responses"
  on public.managed_check_in_responses for insert
  to authenticated
  with check (auth.uid() = victim_user_id);

create policy "victims update own check-in responses"
  on public.managed_check_in_responses for update
  to authenticated
  using (auth.uid() = victim_user_id)
  with check (auth.uid() = victim_user_id);

-- 6. Counselor / Support Staff Policies (Strict Caseload Assignment Only)
create policy "counselors view assigned victims check-in responses"
  on public.managed_check_in_responses for select
  to authenticated
  using (
    exists (
      select 1
      from public.counsellor_victim_assignments a
      where a.counsellor_id = auth.uid()
        and a.victim_id = managed_check_in_responses.victim_user_id
        and a.status = 'active'
    )
  );

create policy "counselors update assigned victims check-in responses"
  on public.managed_check_in_responses for update
  to authenticated
  using (
    exists (
      select 1
      from public.counsellor_victim_assignments a
      where a.counsellor_id = auth.uid()
        and a.victim_id = managed_check_in_responses.victim_user_id
        and a.status = 'active'
    )
  );

-- 7. Table Permissions (required for Supabase PostgREST before RLS evaluation)
grant all on table public.managed_check_in_responses to authenticated, anon, service_role;

