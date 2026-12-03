-- Migration: Persistent Distress Evaluation History
-- Tracks longitudinal XGBoost distress scores and SHAP explainability feature attributions
-- Strict Privacy: Stores ONLY standardized risk scores, SHAP contribution values, and categorical signals.
-- NEVER stores raw user chat messages, conversation transcripts, API keys, or private secrets.

create table if not exists public.distress_evaluation_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  distress_score integer not null check (distress_score between 0 and 100),
  risk_level text not null check (risk_level in ('LOW', 'MODERATE', 'HIGH', 'CRITICAL')),
  requires_human_review boolean not null default false,
  evaluation_source text not null default 'check_in' check (evaluation_source in ('check_in', 'chat_session', 'scheduled_monitoring', 'manual', 'xgboost_service')),
  shap_explanations jsonb not null default '[]'::jsonb,
  contributing_signals jsonb not null default '[]'::jsonb,
  shap_summary jsonb,
  model_version text not null default '1.1.0-demo-calibrated',
  is_clinically_validated boolean not null default false,
  evaluated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Indexes for efficient historical trend lookups
create index if not exists idx_distress_eval_history_user_id on public.distress_evaluation_history(user_id);
create index if not exists idx_distress_eval_history_evaluated_at on public.distress_evaluation_history(user_id, evaluated_at desc);
create index if not exists idx_distress_eval_history_risk_level on public.distress_evaluation_history(risk_level);
create index if not exists idx_distress_eval_history_score on public.distress_evaluation_history(distress_score);

-- Row Level Security (RLS)
alter table public.distress_evaluation_history enable row level security;

-- Policy 1: Complainants/victims can view only their own distress evaluation history
drop policy if exists "victims view own distress evaluations" on public.distress_evaluation_history;
create policy "victims view own distress evaluations"
  on public.distress_evaluation_history for select
  using (auth.uid() = user_id);

-- Policy 2: Authenticated users can insert their own evaluation records
drop policy if exists "users insert own distress evaluations" on public.distress_evaluation_history;
create policy "users insert own distress evaluations"
  on public.distress_evaluation_history for insert
  with check (auth.uid() = user_id);

-- Policy 3: Authorized counselors and support staff can view evaluations for assigned victims on their caseload
drop policy if exists "staff view assigned victim distress evaluations" on public.distress_evaluation_history;
create policy "staff view assigned victim distress evaluations"
  on public.distress_evaluation_history for select
  using (
    coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff', 'district_officer', 'state_officer', 'national_admin', 'system_admin')
    and (
      exists (
        select 1
        from public.counsellor_victim_assignments a
        where a.counsellor_id = auth.uid()
          and a.victim_id = distress_evaluation_history.user_id
          and a.status = 'active'
      )
      or exists (
        select 1
        from public.check_in_schedules s
        where s.victim_user_id = distress_evaluation_history.user_id
          and s.assigned_by = auth.uid()
      )
      or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('district_officer', 'state_officer', 'national_admin', 'system_admin')
    )
  );

-- Policy 4: Historical evaluation records are append-only to preserve longitudinal clinical audit integrity
-- No update or delete policy is provided for regular users or staff.
