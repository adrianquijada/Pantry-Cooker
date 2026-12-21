-- Run this once in Supabase -> SQL Editor to create the table the app uses.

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

-- Only the Express server talks to this table. If you use the anon key in SUPABASE_KEY,
-- keep RLS off for this table, or add policies that allow select/insert/delete.
-- If you use the service_role key (server-side only, never in the browser), RLS can stay on.
alter table saved_recipes disable row level security;
