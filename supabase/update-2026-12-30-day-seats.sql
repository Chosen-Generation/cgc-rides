-- Update 2026-12-30: seats for one day.
-- Safe to run more than once.

-- Seats for one day: a driver can have fewer (or more) seats free for one service, e.g. a car seat
-- or luggage that day. Empty means their usual number from their profile.
alter table driver_weeks add column if not exists seats int check (seats is null or (seats >= 0 and seats <= 14));

-- Plans check each car against that day's seats.
create or replace function save_plan(p_sunday date, p_status text, p_summary jsonb,
                                     p_assignments jsonb, p_waitlist jsonb)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare pid uuid;
begin
  if not is_leader() then raise exception 'Only the transport leader can save a plan.'; end if;
  if p_status not in ('draft', 'approved') then raise exception 'Status must be draft or approved.'; end if;

  insert into plans (sunday, status, summary, approved_at)
  values (p_sunday, p_status, coalesce(p_summary, '{}'::jsonb), case when p_status = 'approved' then now() end)
  on conflict (sunday) do update
    set status = excluded.status,
        summary = excluded.summary,
        approved_at = case when excluded.status = 'approved' then coalesce(plans.approved_at, now()) end
  returning id into pid;

  delete from assignments where plan_id = pid;
  delete from waitlist where plan_id = pid;

  insert into assignments (plan_id, rider_id, driver_id, trip, stop_order, pickup_min, ready_by_min, arrive_min, depart_min, seats)
  select pid, (e ->> 'riderId')::uuid, (e ->> 'driverId')::uuid, coalesce((e ->> 'trip')::int, 1),
         coalesce((e ->> 'order')::int, 0), (e ->> 'pickupMin')::int, (e ->> 'readyByMin')::int, (e ->> 'arriveMin')::int,
         (e ->> 'departMin')::int,
         greatest(coalesce((e ->> 'seats')::int, 1), 1)
  from jsonb_array_elements(coalesce(p_assignments, '[]'::jsonb)) e;

  insert into waitlist (plan_id, rider_id, reason, seats)
  select pid, (e ->> 'riderId')::uuid, e ->> 'reason', greatest(coalesce((e ->> 'seats')::int, 1), 1)
  from jsonb_array_elements(coalesce(p_waitlist, '[]'::jsonb)) e
  on conflict do nothing;

  if exists (
    select 1 from assignments a join profiles d on d.id = a.driver_id
    where a.plan_id = pid and d.driver_status <> 'cleared'
  ) then
    raise exception 'Only cleared drivers can be given riders.';
  end if;

  if exists (
    select 1 from (
      select driver_id, trip, sum(seats) c from assignments where plan_id = pid group by 1, 2) x
    join profiles d on d.id = x.driver_id
    left join driver_weeks w on w.driver_id = d.id and w.sunday = p_sunday
    where x.c > case when d.is_vehicle then d.seats else coalesce(w.seats, d.seats) end
  ) then
    raise exception 'A car has more people than seats (counting everyone coming with each rider).';
  end if;

  if p_status = 'approved'
     and exists (select 1 from assignments a join profiles d on d.id = a.driver_id where a.plan_id = pid and d.is_vehicle)
     and not exists (select 1 from van_shifts where sunday = p_sunday and driver_id is not null) then
    raise exception 'Choose who drives the church van before approving.';
  end if;

  return pid;
end $$;
