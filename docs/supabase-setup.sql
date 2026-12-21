create table if not exists saved_recipes (
  id          bigint generated always as identity primary key,
  user_id     text        not null,
  meal_id     text        not null,
  name        text        not null,
  photo       text,
  category    text,
  created_at  timestamptz not null default now(),
  unique (user_id, meal_id)
);

alter table saved_recipes disable row level security;
