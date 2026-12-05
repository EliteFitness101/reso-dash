alter table public.resofit_member_states
  add column if not exists profile_verified boolean not null default false;
