-- Supermarkets a shopper chose in Settings. Empty means no preference (show every store).
alter table public.profiles
  add column if not exists preferred_origin_ids smallint[] not null default '{}'
  constraint profiles_preferred_origin_ids_size check (cardinality(preferred_origin_ids) <= 10);
