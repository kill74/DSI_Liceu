create table if not exists public.cyber_state (
 id integer primary key check(id=1),
 version bigint not null default 0,
 document jsonb not null default '{"sessions":{}}'::jsonb
);
alter table public.cyber_state enable row level security;
revoke all on public.cyber_state from anon, authenticated;
grant select, update, insert on public.cyber_state to service_role;
insert into public.cyber_state(id) values (1) on conflict do nothing;
