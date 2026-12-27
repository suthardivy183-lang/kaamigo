-- Optional Web Push delivery. Apply after the updated dispatch.sql.
begin;
create table if not exists public.push_devices (
  id text primary key,
  scope text not null,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists push_devices_scope on public.push_devices(scope);
create table if not exists public.push_deliveries (
  device_id text references public.push_devices(id) on delete cascade,
  event_id text not null,
  created_at timestamptz not null default now(),
  primary key (device_id,event_id)
);
alter table public.push_devices enable row level security;
alter table public.push_deliveries enable row level security;
revoke all on public.push_devices, public.push_deliveries from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='anon') then
    revoke all on public.push_devices, public.push_deliveries from anon, authenticated;
    grant select,insert,update,delete on public.push_devices, public.push_deliveries to service_role;
  end if;
end $$;
commit;
