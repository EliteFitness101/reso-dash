create table public.resofit_member_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_at timestamptz not null default now(),
  weight_kg numeric(5,2) not null check (weight_kg between 25 and 350),
  waist_cm numeric(5,2) not null check (waist_cm between 30 and 250),
  arm_cm numeric(5,2) not null check (arm_cm between 10 and 100),
  energy smallint not null check (energy between 1 and 10),
  created_at timestamptz not null default now()
);

create index resofit_member_checkins_user_measured_idx
  on public.resofit_member_checkins (user_id, measured_at desc);

alter table public.resofit_member_checkins enable row level security;
revoke all on table public.resofit_member_checkins from anon, authenticated;
grant all on table public.resofit_member_checkins to service_role;
create policy resofit_member_checkins_service_only
  on public.resofit_member_checkins
  for all to service_role
  using (true) with check (true);

create table public.resofit_member_chat_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  request_count integer not null default 0 check (request_count between 0 and 20),
  updated_at timestamptz not null default now(),
  primary key (user_id, window_start)
);

alter table public.resofit_member_chat_usage enable row level security;
revoke all on table public.resofit_member_chat_usage from anon, authenticated;
grant all on table public.resofit_member_chat_usage to service_role;
create policy resofit_member_chat_usage_service_only
  on public.resofit_member_chat_usage
  for all to service_role
  using (true) with check (true);

create or replace function public.consume_resofit_member_chat_quota(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := date_trunc('hour', now());
  v_count integer;
begin
  if p_user_id is null then
    return false;
  end if;

  insert into public.resofit_member_chat_usage as u
    (user_id, window_start, request_count)
  values
    (p_user_id, v_window, 1)
  on conflict (user_id, window_start)
  do update set
    request_count = u.request_count + 1,
    updated_at = now()
  where u.request_count < 20
  returning request_count into v_count;

  return found;
end;
$$;

revoke all on function public.consume_resofit_member_chat_quota(uuid) from public, anon, authenticated;
grant execute on function public.consume_resofit_member_chat_quota(uuid) to service_role;
