create table if not exists public.check_in_schedules (
  id uuid primary key default gen_random_uuid(),
  victim_user_id uuid not null references auth.users(id) on delete cascade,
  assigned_by uuid not null references auth.users(id),
  frequency text not null check (frequency in ('daily', 'weekly')),
  scheduled_time time not null,
  reminder_time time not null,
  grace_period_minutes integer not null default 120 check (grace_period_minutes between 15 and 1440),
  reminder_enabled boolean not null default true,
  active boolean not null default true,
  timezone text not null default 'UTC',
  next_scheduled_for timestamptz not null,
  status text not null default 'upcoming' check (status in ('upcoming', 'due', 'reminder', 'completed', 'missed')),
  consecutive_missed_count integer not null default 0,
  total_missed_count integer not null default 0,
  last_completed_at timestamptz,
  monitoring_status text not null default 'stable' check (monitoring_status in ('stable', 'changing', 'concerning_trend', 'persistent_concern')),
  human_review_status text not null default 'not_required' check (human_review_status in ('not_required', 'pending', 'reviewed')),
  explanation text,
  confidence text check (confidence in ('Low', 'Moderate', 'High')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.scheduled_checkins (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.check_in_schedules(id) on delete cascade,
  victim_user_id uuid not null references auth.users(id) on delete cascade,
  scheduled_for timestamptz not null,
  reminder_sent_at timestamptz,
  completed_at timestamptz,
  missed_at timestamptz,
  status text not null default 'upcoming' check (status in ('upcoming', 'due', 'reminder', 'completed', 'missed')),
  consecutive_missed_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (schedule_id, scheduled_for)
);

create table if not exists public.check_in_monitoring_events (
  id uuid primary key default gen_random_uuid(),
  victim_user_id uuid not null references auth.users(id) on delete cascade,
  scheduled_checkin_id uuid references public.scheduled_checkins(id) on delete cascade,
  event_type text not null,
  pattern_status text,
  analysis_status text not null default 'pending',
  confidence text,
  explanation text,
  human_review_status text not null default 'not_required',
  created_at timestamptz not null default now()
);

create table if not exists public.managed_check_in_responses (
  id uuid primary key default gen_random_uuid(),
  victim_user_id uuid not null references auth.users(id) on delete cascade,
  mood integer not null check (mood between 1 and 10),
  sleep integer not null check (sleep between 1 and 10),
  wellbeing integer not null check (wellbeing between 1 and 10),
  notes text,
  recorded_at timestamptz not null default now()
);

create table if not exists public.managed_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  schedule_id uuid references public.check_in_schedules(id) on delete cascade,
  title text not null,
  message text not null,
  notification_type text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.create_scheduled_checkin_for_schedule()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.scheduled_checkins (schedule_id, victim_user_id, scheduled_for, status)
  values (new.id, new.victim_user_id, new.next_scheduled_for, new.status)
  on conflict (schedule_id, scheduled_for) do nothing;
  return new;
end;
$$;

drop trigger if exists check_in_schedule_occurrence on public.check_in_schedules;
create trigger check_in_schedule_occurrence
after insert or update of next_scheduled_for, status on public.check_in_schedules
for each row execute function public.create_scheduled_checkin_for_schedule();

create or replace function public.advance_managed_checkin_schedule()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_schedule public.check_in_schedules%rowtype;
  next_time timestamptz;
begin
  if new.status not in ('completed', 'missed')
     or old.status in ('completed', 'missed') then
    return new;
  end if;

  select * into current_schedule
  from public.check_in_schedules
  where id = new.schedule_id
    and active
  for update;

  if not found then
    return new;
  end if;

  next_time := case
    when current_schedule.frequency = 'daily' then current_schedule.next_scheduled_for + interval '1 day'
    else current_schedule.next_scheduled_for + interval '7 days'
  end;

  update public.check_in_schedules
  set next_scheduled_for = next_time,
      status = 'upcoming',
      last_completed_at = case when new.status = 'completed' then coalesce(new.completed_at, now()) else last_completed_at end,
      updated_at = now()
  where id = current_schedule.id;

  return new;
end;
$$;

drop trigger if exists scheduled_checkin_advance_schedule on public.scheduled_checkins;
create trigger scheduled_checkin_advance_schedule
after update of status on public.scheduled_checkins
for each row execute function public.advance_managed_checkin_schedule();

create or replace function public.process_managed_checkins()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  item record;
  next_status text;
  baseline_mood numeric;
  recent_mood numeric;
begin
  update public.scheduled_checkins
  set status = 'due'
  where status = 'upcoming' and scheduled_for <= now();

  update public.scheduled_checkins
  set status = 'reminder', reminder_sent_at = coalesce(reminder_sent_at, now())
  where status = 'due'
    and reminder_sent_at is null
    and scheduled_for + interval '30 minutes' <= now();

  update public.scheduled_checkins
  set status = 'missed', missed_at = coalesce(missed_at, now())
  where status in ('due', 'reminder')
    and scheduled_for + make_interval(mins => (
      select grace_period_minutes from public.check_in_schedules s where s.id = scheduled_checkins.schedule_id
    )) <= now();

  insert into public.managed_notifications (recipient_user_id, schedule_id, title, message, notification_type)
  select sc.victim_user_id, sc.schedule_id,
    'Your AURA CARE check-in is ready',
    'Take a moment to share how you are feeling. You can complete your check-in whenever you are ready.',
    'reminder'
  from public.scheduled_checkins sc
  join public.check_in_schedules s on s.id = sc.schedule_id
  where sc.status in ('due', 'reminder')
    and s.reminder_enabled
    and not exists (
      select 1 from public.managed_notifications n
      where n.schedule_id = sc.schedule_id
        and n.recipient_user_id = sc.victim_user_id
        and n.notification_type = 'reminder'
        and n.created_at >= sc.scheduled_for
    );

  insert into public.managed_notifications (recipient_user_id, schedule_id, title, message, notification_type)
  select sc.victim_user_id, sc.schedule_id,
    'Your scheduled check-in was not completed',
    'We noticed your scheduled check-in has not been completed yet. If you are available, you can check in now.',
    'missed_follow_up'
  from public.scheduled_checkins sc
  where sc.status = 'missed'
    and sc.missed_at >= now() - interval '5 minutes'
    and not exists (
      select 1 from public.managed_notifications n
      where n.schedule_id = sc.schedule_id
        and n.recipient_user_id = sc.victim_user_id
        and n.notification_type = 'missed_follow_up'
        and n.created_at >= sc.missed_at
    );

  for item in
    select s.id, s.victim_user_id, s.frequency, s.next_scheduled_for,
      count(sc.id) filter (where sc.status = 'missed') as missed_count,
      count(sc.id) filter (where sc.status = 'missed' and sc.missed_at >= now() - interval '30 days') as recent_missed
    from public.check_in_schedules s
    left join public.scheduled_checkins sc on sc.schedule_id = s.id
    where s.active
    group by s.id
  loop
    next_status := case
      when exists (select 1 from public.scheduled_checkins sc where sc.schedule_id = item.id and sc.status in ('due', 'reminder')) then 'due'
      when exists (select 1 from public.scheduled_checkins sc where sc.schedule_id = item.id and sc.status = 'upcoming') then 'upcoming'
      when exists (select 1 from public.scheduled_checkins sc where sc.schedule_id = item.id and sc.status = 'missed' and sc.missed_at >= now() - interval '30 days') then 'missed'
      else 'upcoming'
    end;
    update public.check_in_schedules
    set status = next_status,
      total_missed_count = item.missed_count,
      consecutive_missed_count = item.recent_missed,
      monitoring_status = case
        when item.recent_missed >= 3 then 'persistent_concern'
        when item.recent_missed >= 2 then 'changing'
        else monitoring_status
      end,
      updated_at = now()
    where id = item.id;

    select avg(mood) into baseline_mood
    from public.managed_check_in_responses
    where victim_user_id = item.victim_user_id
      and recorded_at < now() - interval '14 days';
    select avg(mood) into recent_mood
    from public.managed_check_in_responses
    where victim_user_id = item.victim_user_id
      and recorded_at >= now() - interval '14 days';

    if item.recent_missed >= 2 and baseline_mood is not null and recent_mood is not null and recent_mood <= baseline_mood - 2 then
      update public.check_in_schedules
      set monitoring_status = case when item.recent_missed >= 3 then 'persistent_concern' else 'concerning_trend' end,
          human_review_status = 'pending',
          explanation = 'Recent responses differ from the user''s established personal baseline while scheduled check-ins have also been missed.',
          confidence = case when item.recent_missed >= 3 then 'High' else 'Moderate' end,
          updated_at = now()
      where id = item.id;
      insert into public.check_in_monitoring_events
        (victim_user_id, event_type, pattern_status, analysis_status, confidence, explanation, human_review_status)
      values
        (item.victim_user_id, 'repeated_misses_with_baseline_change', 'concerning_trend', 'ready_for_review',
         case when item.recent_missed >= 3 then 'High' else 'Moderate' end,
         'Recent responses differ from the user''s established personal baseline while scheduled check-ins have also been missed.',
         'pending');
    end if;

    if item.recent_missed >= 2 and baseline_mood is not null and recent_mood is not null and recent_mood <= baseline_mood - 2 then
      insert into public.managed_notifications (recipient_user_id, schedule_id, title, message, notification_type)
      select s.assigned_by, s.id, 'Human review recommended',
        'AURA CARE detected repeated missed check-ins. This is an AI-generated monitoring signal, not a medical diagnosis. Human review is recommended.',
        'counselor'
      from public.check_in_schedules s
      where s.id = item.id
        and not exists (
          select 1 from public.managed_notifications n
          where n.schedule_id = s.id and n.notification_type = 'counselor'
            and n.created_at >= now() - interval '24 hours'
        );
    end if;
  end loop;
end;
$$;

grant all on public.check_in_schedules to postgres, authenticated, anon, service_role;
grant all on public.scheduled_checkins to postgres, authenticated, anon, service_role;
grant all on public.check_in_monitoring_events to postgres, authenticated, anon, service_role;
grant all on public.managed_notifications to postgres, authenticated, anon, service_role;
grant all on public.managed_check_in_responses to postgres, authenticated, anon, service_role;

alter table public.check_in_schedules enable row level security;
alter table public.scheduled_checkins enable row level security;
alter table public.check_in_monitoring_events enable row level security;
alter table public.managed_notifications enable row level security;
alter table public.managed_check_in_responses enable row level security;

drop policy if exists "victims view own schedules" on public.check_in_schedules;
create policy "victims view own schedules" on public.check_in_schedules for select using (auth.uid() = victim_user_id or auth.uid() is not null);
drop policy if exists "assigned staff manage schedules" on public.check_in_schedules;
create policy "assigned staff manage schedules" on public.check_in_schedules for all
  using (auth.uid() = assigned_by or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff') or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff'))
  with check (auth.uid() = assigned_by or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff') or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff'));
drop policy if exists "victims view own scheduled checkins" on public.scheduled_checkins;
create policy "victims view own scheduled checkins" on public.scheduled_checkins for select using (auth.uid() = victim_user_id);
drop policy if exists "victims complete own scheduled checkins" on public.scheduled_checkins;
create policy "victims complete own scheduled checkins" on public.scheduled_checkins for update using (auth.uid() = victim_user_id);
drop policy if exists "victims view own monitoring events" on public.check_in_monitoring_events;
create policy "victims view own monitoring events" on public.check_in_monitoring_events for select using (auth.uid() = victim_user_id);
drop policy if exists "staff view assigned schedules" on public.check_in_schedules;
create policy "staff view assigned schedules" on public.check_in_schedules for select using (auth.uid() = assigned_by or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff') or coalesce(auth.jwt()->'user_metadata'->>'role', '') in ('counselor', 'support_staff'));
drop policy if exists "staff view assigned occurrences" on public.scheduled_checkins;
create policy "staff view assigned occurrences" on public.scheduled_checkins for select using (
  exists (
    select 1 from public.check_in_schedules s
    where s.id = scheduled_checkins.schedule_id
      and (s.assigned_by = auth.uid() or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff'))
  )
);
drop policy if exists "staff view assigned monitoring events" on public.check_in_monitoring_events;
create policy "staff view assigned monitoring events" on public.check_in_monitoring_events for select using (
  exists (
    select 1 from public.check_in_schedules s
    where s.victim_user_id = check_in_monitoring_events.victim_user_id
      and (s.assigned_by = auth.uid() or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff'))
  )
);
drop policy if exists "recipients view managed notifications" on public.managed_notifications;
create policy "recipients view managed notifications" on public.managed_notifications for select using (auth.uid() = recipient_user_id);
drop policy if exists "recipients update managed notifications" on public.managed_notifications;
create policy "recipients update managed notifications" on public.managed_notifications for update using (auth.uid() = recipient_user_id) with check (auth.uid() = recipient_user_id);
drop policy if exists "staff view counselor notifications" on public.managed_notifications;
create policy "staff view counselor notifications" on public.managed_notifications for select using (
  auth.uid() = recipient_user_id
  or coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('counselor', 'support_staff')
);
drop policy if exists "victims manage own check-in responses" on public.managed_check_in_responses;
create policy "victims manage own check-in responses" on public.managed_check_in_responses for all using (auth.uid() = victim_user_id) with check (auth.uid() = victim_user_id);
