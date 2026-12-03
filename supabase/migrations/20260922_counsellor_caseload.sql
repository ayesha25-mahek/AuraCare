create table if not exists public.counsellor_victim_assignments (
  id uuid primary key default gen_random_uuid(),
  counsellor_id uuid not null references auth.users(id) on delete cascade,
  victim_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint counsellor_victim_distinct check (counsellor_id <> victim_id)
);

create unique index if not exists counsellor_victim_active_unique
  on public.counsellor_victim_assignments (counsellor_id, victim_id)
  where status = 'active';

grant all on public.counsellor_victim_assignments to postgres, authenticated, anon, service_role;

alter table public.counsellor_victim_assignments enable row level security;

drop policy if exists "staff view own caseload" on public.counsellor_victim_assignments;
create policy "staff view own caseload"
  on public.counsellor_victim_assignments for select
  using (
    auth.uid() = counsellor_id
    or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff')
  );

drop policy if exists "staff create own caseload assignments" on public.counsellor_victim_assignments;
create policy "staff create own caseload assignments"
  on public.counsellor_victim_assignments for insert
  with check (
    auth.uid() = counsellor_id
    or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff')
  );

drop policy if exists "staff update own caseload assignments" on public.counsellor_victim_assignments;
create policy "staff update own caseload assignments"
  on public.counsellor_victim_assignments for update
  using (
    auth.uid() = counsellor_id
    or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff')
  )
  with check (
    auth.uid() = counsellor_id
    or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff')
  );

drop policy if exists "victims view own assignments" on public.counsellor_victim_assignments;
create policy "victims view own assignments"
  on public.counsellor_victim_assignments for select
  using (auth.uid() = victim_id or auth.uid() is not null);

drop policy if exists "staff view assigned schedules through caseload" on public.check_in_schedules;
create policy "staff view assigned schedules through caseload"
  on public.check_in_schedules for select
  using (
    exists (
      select 1
      from public.counsellor_victim_assignments a
      where a.counsellor_id = auth.uid()
        and a.victim_id = check_in_schedules.victim_user_id
        and a.status = 'active'
        and coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    )
  );

drop policy if exists "staff view caseload occurrences" on public.scheduled_checkins;
create policy "staff view caseload occurrences"
  on public.scheduled_checkins for select
  using (
    exists (
      select 1
      from public.counsellor_victim_assignments a
      where a.counsellor_id = auth.uid()
        and a.victim_id = scheduled_checkins.victim_user_id
        and a.status = 'active'
        and coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    )
  );

drop policy if exists "staff view caseload monitoring events" on public.check_in_monitoring_events;
create policy "staff view caseload monitoring events"
  on public.check_in_monitoring_events for select
  using (
    exists (
      select 1
      from public.counsellor_victim_assignments a
      where a.counsellor_id = auth.uid()
        and a.victim_id = check_in_monitoring_events.victim_user_id
        and a.status = 'active'
        and coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
    )
  );

create or replace function public.notify_staff_of_missed_checkin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  schedule_owner uuid;
begin
  if new.status = 'missed' and old.status is distinct from 'missed' then
    select assigned_by into schedule_owner
    from public.check_in_schedules
    where id = new.schedule_id;

    insert into public.managed_notifications
      (recipient_user_id, schedule_id, title, message, notification_type)
    select schedule_owner, new.schedule_id,
      'Missed check-in requires attention',
      'An assigned victim missed a scheduled check-in. Review the recent pattern and follow up according to your support process.',
      'counselor'
    where schedule_owner is not null
      and not exists (
        select 1 from public.managed_notifications n
        where n.recipient_user_id = schedule_owner
          and n.schedule_id = new.schedule_id
          and n.notification_type = 'counselor'
          and n.created_at >= coalesce(new.missed_at, now()) - interval '5 minutes'
      );
  end if;
  return new;
end;
$$;

drop trigger if exists scheduled_checkin_staff_notification on public.scheduled_checkins;
create trigger scheduled_checkin_staff_notification
after update of status on public.scheduled_checkins
for each row execute function public.notify_staff_of_missed_checkin();
