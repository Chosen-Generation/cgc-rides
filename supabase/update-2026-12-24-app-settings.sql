-- Update for an EXISTING Chosen Generation Rides database (24 Dec 2026):
-- a church-wide switch for the seasonal look (lights, snow, greetings, bursts), set by leaders in the app.
-- Supabase -> SQL Editor -> New query -> paste ALL of this -> Run. Safe to run more than once.

-- ---------------------------------------------------------------- app settings
-- Church-wide switches leaders control from the app (e.g. the seasonal look). Everyone may read
-- them (even before signing in, for the welcome page); only leaders change them, via set_app_setting.
create table if not exists app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text
);
alter table app_settings enable row level security;
drop policy if exists app_settings_read on app_settings;
create policy app_settings_read on app_settings for select using (true);

create or replace function set_app_setting(p_key text, p_value jsonb)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not is_leader() then raise exception 'Only leaders can change this.'; end if;
  if p_key not in ('seasonal_effects') then raise exception 'Unknown setting.'; end if;
  insert into app_settings (key, value, updated_at, updated_by)
  values (p_key, p_value, now(), (select full_name from profiles where user_id = auth.uid()))
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
  return 'ok';
end $$;

grant select on app_settings to anon, authenticated;
revoke execute on function set_app_setting(text, jsonb) from public, anon;
grant execute on function set_app_setting(text, jsonb) to authenticated;

select 'Leaders can now turn the seasonal look on or off for everyone (Services tab).' as result;
