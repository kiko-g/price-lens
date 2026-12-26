-- Automatic successors: when a delisted listing has exactly one available listing in the same store
-- with the same barcode, its product page redirects there. Fuzzier matches stay manual
-- (suggest_product_successors).

create table if not exists public.store_product_successors (
  predecessor_id bigint primary key references public.store_products (id) on delete cascade,
  successor_id bigint not null references public.store_products (id) on delete cascade,
  reason text not null default 'same_barcode' check (reason in ('same_barcode')),
  applied_at timestamptz not null default now(),
  check (predecessor_id <> successor_id)
);

-- Only reachable through the functions below.
alter table public.store_product_successors enable row level security;

create or replace function public.apply_barcode_successors()
returns jsonb
language plpgsql
security definer
set search_path = public
set statement_timeout = '60s'
as $$
declare
  v_removed int;
  v_upserted int;
begin
  -- The delete and the upsert touch disjoint predecessors, so one statement is safe.
  with candidates as (
    select old.id as predecessor_id, min(new.id) as successor_id
    from store_products old
    join store_products new
      on new.origin_id = old.origin_id
     and new.barcode = old.barcode
     and new.id <> old.id
     and new.available = true
    where old.available = false
      and old.barcode is not null
      and btrim(old.barcode) <> ''
    group by old.id
    having count(*) = 1
  ),
  -- Predecessor came back, successor went away, or the match became ambiguous.
  removed as (
    delete from store_product_successors s
    where not exists (select 1 from candidates c where c.predecessor_id = s.predecessor_id)
    returning 1
  ),
  upserted as (
    insert into store_product_successors (predecessor_id, successor_id, reason)
    select c.predecessor_id, c.successor_id, 'same_barcode'
    from candidates c
    on conflict (predecessor_id) do update
      set successor_id = excluded.successor_id, applied_at = now()
      where store_product_successors.successor_id <> excluded.successor_id
    returning 1
  )
  select (select count(*) from removed), (select count(*) from upserted) into v_removed, v_upserted;

  return jsonb_build_object(
    'upserted', v_upserted,
    'removed', v_removed,
    'total', (select count(*) from store_product_successors)
  );
end;
$$;

revoke all on function public.apply_barcode_successors() from public, anon, authenticated;
grant execute on function public.apply_barcode_successors() to service_role;

-- Successor for a delisted listing, or null. Rechecks availability so a stale link never redirects.
create or replace function public.get_store_product_successor(p_store_product_id bigint)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select s.successor_id
  from store_product_successors s
  join store_products old on old.id = s.predecessor_id and old.available = false
  join store_products new on new.id = s.successor_id and new.available = true
  where s.predecessor_id = p_store_product_id;
$$;

grant execute on function public.get_store_product_successor(bigint) to anon, authenticated, service_role;
