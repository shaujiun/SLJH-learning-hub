-- 益智遊戲通關答案：登入帳號跨裝置保留；訪客不寫入資料庫。

create table if not exists public.student_puzzle_answer_states (
  user_id uuid not null references auth.users(id) on delete cascade,
  game_code text not null,
  puzzle_id text not null,
  state jsonb not null default '{}'::jsonb,
  completed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, game_code, puzzle_id),
  constraint student_puzzle_answer_states_game_code_check
    check (game_code in ('word-grid', 'number-grid', 'news-crossword', 'idiom-word-grid')),
  constraint student_puzzle_answer_states_puzzle_id_check
    check (char_length(puzzle_id) between 1 and 160)
);

create index if not exists student_puzzle_answer_states_updated_idx
  on public.student_puzzle_answer_states(user_id, updated_at desc);

alter table public.student_puzzle_answer_states enable row level security;

drop policy if exists student_puzzle_answer_states_self_read on public.student_puzzle_answer_states;
create policy student_puzzle_answer_states_self_read on public.student_puzzle_answer_states
for select to authenticated
using (user_id = auth.uid());

drop policy if exists student_puzzle_answer_states_self_insert on public.student_puzzle_answer_states;
create policy student_puzzle_answer_states_self_insert on public.student_puzzle_answer_states
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists student_puzzle_answer_states_self_update on public.student_puzzle_answer_states;
create policy student_puzzle_answer_states_self_update on public.student_puzzle_answer_states
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant select, insert, update on public.student_puzzle_answer_states to authenticated;
revoke all on public.student_puzzle_answer_states from anon;
