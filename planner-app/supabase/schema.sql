-- Мой Планер: схема для Supabase (v2)
-- Выполни в SQL Editor проекта Supabase.

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text default '',
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists tasks (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  notes text not null default '',
  date date not null,
  time text,
  priority text not null default 'medium',
  status text not null default 'todo',
  project text not null default 'Личное',
  repeat jsonb not null default '{"type":"none"}'::jsonb,
  remind_minutes int,
  reminder_sent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists transactions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income','expense')),
  amount numeric not null,
  category text not null default '',
  account text not null default '',
  date date not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists recurring_tx (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income','expense')),
  amount numeric not null,
  category text not null default '',
  account text not null default '',
  note text not null default '',
  day_of_month int not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists budgets (
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  month_limit numeric not null,
  primary key (user_id, category)
);

create table if not exists savings_goals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target numeric not null,
  saved numeric not null default 0,
  color text not null default '#4f7cff',
  created_at timestamptz not null default now()
);

create table if not exists diary_entries (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  title text not null default '',
  text text not null default '',
  mood int not null default 3,
  tags text[] not null default '{}',
  photos text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists habits (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#4f7cff',
  archived boolean not null default false,
  target_per_week int not null default 7,
  created_at timestamptz not null default now()
);

create table if not exists habit_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id text not null references habits(id) on delete cascade,
  date date not null,
  done boolean not null default true,
  primary key (user_id, habit_id, date)
);

create table if not exists goals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  deadline date,
  progress int not null default 0,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

alter table profiles add column if not exists name text default '';
alter table profiles add column if not exists settings jsonb not null default '{}'::jsonb;
alter table tasks add column if not exists repeat jsonb not null default '{"type":"none"}'::jsonb;
alter table tasks add column if not exists remind_minutes int;
alter table tasks add column if not exists reminder_sent boolean not null default false;
alter table diary_entries add column if not exists photos text[] not null default '{}';
alter table habits add column if not exists target_per_week int not null default 7;

alter table profiles enable row level security;
alter table tasks enable row level security;
alter table transactions enable row level security;
alter table recurring_tx enable row level security;
alter table budgets enable row level security;
alter table savings_goals enable row level security;
alter table diary_entries enable row level security;
alter table habits enable row level security;
alter table habit_logs enable row level security;
alter table goals enable row level security;

drop policy if exists "profiles own" on profiles;
drop policy if exists "tasks own" on tasks;
drop policy if exists "transactions own" on transactions;
drop policy if exists "recurring own" on recurring_tx;
drop policy if exists "budgets own" on budgets;
drop policy if exists "savings own" on savings_goals;
drop policy if exists "diary own" on diary_entries;
drop policy if exists "habits own" on habits;
drop policy if exists "habit_logs own" on habit_logs;
drop policy if exists "goals own" on goals;

create policy "profiles own" on profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "tasks own" on tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "transactions own" on transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "recurring own" on recurring_tx for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "budgets own" on budgets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "savings own" on savings_goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "diary own" on diary_entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "habits own" on habits for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "habit_logs own" on habit_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "goals own" on goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.profiles, public.tasks, public.transactions, public.recurring_tx, public.budgets, public.savings_goals, public.diary_entries, public.habits, public.habit_logs, public.goals to authenticated;

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
