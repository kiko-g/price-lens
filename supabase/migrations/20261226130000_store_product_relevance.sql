-- Relevance (0–100): one measure of how much a product matters to shoppers.
-- Shadow mode: computed nightly by /api/admin/data-health/compute-worker next to `priority`,
-- compared in /admin/relevance, and not yet read by the scheduler.
--
-- Stored in a narrow side table instead of a store_products column: rewriting ~100k wide
-- store_products rows every night would bloat a database that sits close to the 500 MB cap.
-- Only rows whose score changed are rewritten.

create table if not exists public.store_product_relevance (
  store_product_id bigint primary key references public.store_products (id) on delete cascade,
  relevance smallint not null check (relevance between 0 and 100),
  updated_at timestamptz not null default now()
);

alter table public.store_product_relevance enable row level security;

create policy "Relevance is public" on public.store_product_relevance
  for select to anon, authenticated using (true);

grant select on public.store_product_relevance to anon, authenticated;
grant all on public.store_product_relevance to service_role;

-- Raw scoring inputs for every available product. Category weight comes from the most specific
-- category mapping (exact path, then parent paths); when no mapping matches, a priority that was
-- set from a category default stands in for it.
create or replace function public.store_product_relevance_inputs()
returns table (
  store_product_id bigint,
  category_priority smallint,
  favorites int,
  views_30d int,
  multi_chain boolean,
  has_barcode boolean,
  fresh boolean,
  manual_priority smallint
)
language sql
stable
set search_path = public
as $$
  with multi_chain as (
    select barcode
    from store_products
    where barcode is not null and available
    group by barcode
    having count(distinct origin_id) >= 2
  ),
  favs as (
    select uf.store_product_id, count(*)::int as c
    from user_favorites uf
    group by 1
  ),
  views as (
    select pv.store_product_id, count(*)::int as c
    from product_views pv
    where pv.viewed_at > now() - interval '30 days'
    group by 1
  )
  select
    sp.id,
    coalesce(cat.priority, case when sp.priority_source = 'category_default' then sp.priority end)::smallint,
    coalesce(f.c, 0),
    coalesce(v.c, 0),
    m.barcode is not null,
    sp.barcode is not null,
    coalesce(sp.price is not null and sp.scraped_at > now() - interval '30 days', false),
    (case when sp.priority_source = 'manual' then sp.priority end)::smallint
  from store_products sp
  left join lateral (
    select case when cc.tracked then cc.default_priority else 0 end as priority
    from category_mappings cm
    join canonical_categories cc on cc.id = cm.canonical_category_id
    where cm.origin_id = sp.origin_id
      and cm.store_category = sp.category
      and (cm.store_category_2 is null or cm.store_category_2 = sp.category_2)
      and (cm.store_category_3 is null or cm.store_category_3 = sp.category_3)
      and (cm.store_category_2 is not null or cm.store_category_3 is null)
    order by (cm.store_category_3 is not null) desc, (cm.store_category_2 is not null) desc
    limit 1
  ) cat on true
  left join multi_chain m on m.barcode = sp.barcode
  left join favs f on f.store_product_id = sp.id
  left join views v on v.store_product_id = sp.id
  where sp.available
$$;

-- Must stay in sync with computeRelevance() in src/lib/business/relevance.ts; weights are passed
-- in from RELEVANCE_WEIGHTS so the numbers live in one place.
create or replace function public.relevance_score(
  p_category_priority smallint,
  p_favorites int,
  p_views_30d int,
  p_multi_chain boolean,
  p_has_barcode boolean,
  p_fresh boolean,
  p_manual_priority smallint,
  p_weights jsonb
)
returns smallint
language sql
immutable
as $$
  select (
    case
      when p_manual_priority = 0 then 0
      else greatest(
        least(
          100,
          round(
            (p_weights ->> 'category')::numeric * least(greatest(coalesce(p_category_priority, 0), 0), 5) / 5.0
            + (p_weights ->> 'favorites')::numeric
              * least(p_favorites, (p_weights ->> 'favoritesCap')::numeric) / (p_weights ->> 'favoritesCap')::numeric
            + (p_weights ->> 'views')::numeric
              * least(1, ln(1 + p_views_30d) / ln(1 + (p_weights ->> 'viewsCap')::numeric))
            + (p_weights ->> 'multiChain')::numeric * p_multi_chain::int
            + (p_weights ->> 'barcode')::numeric * p_has_barcode::int
            + (p_weights ->> 'fresh')::numeric * p_fresh::int
          )
        ),
        coalesce(20 * p_manual_priority - 10, 0)
      )
    end
  )::smallint
$$;

create or replace function public.compute_store_product_relevance(p_weights jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
set statement_timeout = '120s'
as $$
declare
  v_start timestamptz := clock_timestamp();
  v_scored int;
  v_changed int;
  v_removed int;
  v_result jsonb;
begin
  if p_weights is null
    or not (p_weights ?& array['category', 'favorites', 'favoritesCap', 'views', 'viewsCap', 'multiChain', 'barcode', 'fresh'])
  then
    raise exception 'compute_store_product_relevance: incomplete weights %', p_weights;
  end if;

  with scored as (
    select
      i.store_product_id,
      public.relevance_score(
        i.category_priority, i.favorites, i.views_30d, i.multi_chain,
        i.has_barcode, i.fresh, i.manual_priority, p_weights
      ) as relevance
    from public.store_product_relevance_inputs() i
  ),
  upserted as (
    insert into store_product_relevance as r (store_product_id, relevance)
    select store_product_id, relevance from scored
    on conflict (store_product_id) do update
      set relevance = excluded.relevance, updated_at = now()
      where r.relevance is distinct from excluded.relevance
    returning 1
  )
  select (select count(*) from scored), (select count(*) from upserted)
  into v_scored, v_changed;

  delete from store_product_relevance r
  where not exists (
    select 1 from store_products sp where sp.id = r.store_product_id and sp.available
  );
  get diagnostics v_removed = row_count;

  v_result := jsonb_build_object(
    'computed_at', now(),
    'scored', v_scored,
    'changed', v_changed,
    'removed', v_removed,
    'duration_ms', round(extract(epoch from clock_timestamp() - v_start) * 1000)::int,
    'weights', p_weights
  );

  insert into app_settings (key, value, updated_at)
  values ('relevance_last_run', v_result, now())
  on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at;

  return v_result;
end;
$$;

-- Admin comparison of stored relevance against priority over available products.
create or replace function public.get_relevance_priority_comparison(
  p_daily_threshold int default 70,
  p_low_threshold int default 20,
  p_limit int default 25
)
returns jsonb
language sql
stable
security definer
set search_path = public
set statement_timeout = '60s'
as $$
  with base as (
    select sp.id, sp.name, sp.origin_id, sp.priority, r.relevance
    from store_products sp
    left join store_product_relevance r on r.store_product_id = sp.id
    where sp.available
  ),
  matrix as (
    select priority, least(relevance / 10, 9) as band, count(*)::int as c
    from base
    group by 1, 2
  ),
  priority_only as (
    select * from base
    where priority = 5 and relevance < p_low_threshold
    order by relevance, id
    limit p_limit
  ),
  relevance_only as (
    select * from base
    where relevance >= p_daily_threshold and (priority is null or priority <= 2)
    order by relevance desc, id
    limit p_limit
  ),
  picked as (
    select id from priority_only union select id from relevance_only
  ),
  inputs as (
    select i.* from public.store_product_relevance_inputs() i
    where i.store_product_id in (select id from picked)
  ),
  with_inputs as (
    select
      b.id, b.name, b.origin_id, b.priority, b.relevance,
      jsonb_build_object(
        'categoryPriority', i.category_priority,
        'favorites', i.favorites,
        'views30d', i.views_30d,
        'multiChain', i.multi_chain,
        'hasBarcode', i.has_barcode,
        'fresh', i.fresh,
        'manualPriority', i.manual_priority
      ) as inputs
    from base b
    left join inputs i on i.store_product_id = b.id
    where b.id in (select id from picked)
  )
  select jsonb_build_object(
    'available', (select count(*) from base),
    'scored', (select count(relevance) from base),
    'daily', jsonb_build_object(
      'priority', (select count(*) from base where priority = 5),
      'relevance', (select count(*) from base where relevance >= p_daily_threshold),
      'both', (select count(*) from base where priority = 5 and relevance >= p_daily_threshold)
    ),
    'matrix', coalesce((select jsonb_agg(jsonb_build_object('priority', priority, 'band', band, 'count', c)) from matrix), '[]'::jsonb),
    'priorityOnly', coalesce((
      select jsonb_agg(to_jsonb(w) order by w.relevance, w.id)
      from with_inputs w where w.id in (select id from priority_only)
    ), '[]'::jsonb),
    'relevanceOnly', coalesce((
      select jsonb_agg(to_jsonb(w) order by w.relevance desc, w.id)
      from with_inputs w where w.id in (select id from relevance_only)
    ), '[]'::jsonb)
  )
$$;

revoke execute on function public.store_product_relevance_inputs() from public, anon, authenticated;
revoke execute on function public.compute_store_product_relevance(jsonb) from public, anon, authenticated;
revoke execute on function public.get_relevance_priority_comparison(int, int, int) from public, anon, authenticated;
grant execute on function public.store_product_relevance_inputs() to service_role;
grant execute on function public.compute_store_product_relevance(jsonb) to service_role;
grant execute on function public.get_relevance_priority_comparison(int, int, int) to service_role;
