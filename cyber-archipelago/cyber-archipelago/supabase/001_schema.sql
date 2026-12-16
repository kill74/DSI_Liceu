create table public.sessions (
 id uuid primary key default gen_random_uuid(), organizer_id uuid not null references auth.users(id),
 name text not null, join_code text not null unique, status text not null default 'waiting' check(status in ('waiting','active','finished')), started_at timestamptz
);
create table public.teams (
 id uuid primary key default gen_random_uuid(), session_id uuid not null references public.sessions(id),
 name text not null, started_at timestamptz, finished_at timestamptz
);
create table public.players (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 team_id uuid not null references public.teams(id), nickname text not null, unique(user_id,team_id)
);
create table public.islands (id integer primary key, name text not null);
create table public.questions (id uuid primary key default gen_random_uuid(), island_id integer not null references public.islands(id), question text not null, options jsonb not null);
create table public.answer_keys (question_id uuid primary key references public.questions(id), correct_option integer not null);
create table public.badges (id uuid primary key default gen_random_uuid(), island_id integer not null unique references public.islands(id), name text not null, model_url text);
create table public.attempts (id uuid primary key, team_id uuid not null references public.teams(id), player_id uuid not null references public.players(id), question_id uuid not null references public.questions(id), is_correct boolean not null, created_at timestamptz not null default now());
create table public.progress (team_id uuid references public.teams(id), island_id integer references public.islands(id), attempts_count integer not null default 0, correct_count integer not null default 0, completed_at timestamptz, primary key(team_id,island_id));
create table public.team_badges (team_id uuid references public.teams(id), badge_id uuid references public.badges(id), unlocked_at timestamptz not null default now(), primary key(team_id,badge_id));
alter table public.sessions enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.islands enable row level security;
alter table public.questions enable row level security;
alter table public.answer_keys enable row level security;
alter table public.badges enable row level security;
alter table public.attempts enable row level security;
alter table public.progress enable row level security;
alter table public.team_badges enable row level security;
revoke all on public.answer_keys from anon,authenticated;
create policy own_player on public.players for select to authenticated using(user_id=auth.uid());
create policy read_islands on public.islands for select to authenticated using(true);
create policy read_questions on public.questions for select to authenticated using(true);
create policy read_badges on public.badges for select to authenticated using(true);
create policy team_progress on public.progress for select to authenticated using(exists(select 1 from public.players p where p.team_id=progress.team_id and p.user_id=auth.uid()));
create policy team_rewards on public.team_badges for select to authenticated using(exists(select 1 from public.players p where p.team_id=team_badges.team_id and p.user_id=auth.uid()));
create or replace function public.submit_answer(p_team_id uuid,p_question_id uuid,p_option integer,p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare player uuid; island integer; correct_option integer; options jsonb; correct boolean; completed boolean; badge uuid;
begin
 select id into player from public.players where user_id=auth.uid() and team_id=p_team_id;
 if player is null then raise exception 'Acesso não autorizado'; end if;
 perform t.id from public.teams t join public.sessions s on s.id=t.session_id where t.id=p_team_id and s.status='active' for update of t;
 if not found then raise exception 'Sessão indisponível'; end if;
 if exists(select 1 from public.attempts where id=p_attempt_id and team_id=p_team_id and player_id=player and question_id=p_question_id) then return jsonb_build_object('duplicate',true); end if;
 select q.island_id,a.correct_option,q.options into strict island,correct_option,options from public.questions q join public.answer_keys a on a.question_id=q.id where q.id=p_question_id;
 if p_option is null or p_option<0 or p_option>=jsonb_array_length(options) then raise exception 'Opção inválida'; end if;
 if exists(select 1 from public.progress where team_id=p_team_id and island_id=island and completed_at is not null) then return jsonb_build_object('already_completed',true); end if;
 correct:=p_option=correct_option;
 insert into public.attempts(id,team_id,player_id,question_id,is_correct) values(p_attempt_id,p_team_id,player,p_question_id,correct);
 insert into public.progress(team_id,island_id,attempts_count,correct_count) values(p_team_id,island,1,case when correct then 1 else 0 end)
 on conflict(team_id,island_id) do update set attempts_count=progress.attempts_count+1,correct_count=progress.correct_count+excluded.correct_count;
 select not exists(select 1 from public.questions q where q.island_id=island and not exists(select 1 from public.attempts a where a.question_id=q.id and a.team_id=p_team_id and a.is_correct)) into completed;
 if completed then
   update public.progress set completed_at=now() where team_id=p_team_id and island_id=island;
   select id into strict badge from public.badges where island_id=island;
   insert into public.team_badges(team_id,badge_id) values(p_team_id,badge) on conflict do nothing;
   if (select count(*) from public.progress where team_id=p_team_id and completed_at is not null)=11 then update public.teams set finished_at=now() where id=p_team_id and finished_at is null; end if;
 end if;
 return jsonb_build_object('correct',correct,'completed',completed,'badge_id',badge);
end $$;
revoke execute on function public.submit_answer(uuid,uuid,integer,uuid) from public,anon;
grant execute on function public.submit_answer(uuid,uuid,integer,uuid) to authenticated;
alter publication supabase_realtime add table public.progress;
