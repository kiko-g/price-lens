-- One deal definition for /deals and the home page drops.
-- A deal is a plausible price drop in the last 14 days, or a shelf discount whose price changed
-- in the last 30 days, so long-running shelf promos no longer count. Must stay in sync with
-- DEAL_* constants in src/lib/business/deals.ts.

create or replace function public.current_deals(p_origin_id int default null)
returns table (
  store_product_id bigint,
  origin_id int,
  category text,
  category_2 text,
  category_3 text,
  deal_percent numeric,
  deal_savings numeric,
  deal_rank numeric
)
language sql
stable
set search_path = public
as $$
  with candidates as (
    select
      sp.id, sp.origin_id, sp.category, sp.category_2, sp.category_3,
      sp.price, sp.price_recommended, sp.discount, sp.price_change_pct, sp.price_drop_smart_score,
      coalesce(
        sp.last_price_change_at >= now() - interval '14 days'
          and sp.price_change_pct < 0 and sp.price_change_pct >= -0.65,
        false
      ) as is_drop,
      coalesce(sp.discount > 0 and sp.discount <= 0.65, false) as is_shelf
    from store_products sp
    where sp.available
      and sp.name is not null and sp.name <> ''
      and sp.price > 0
      and sp.last_price_change_at >= now() - interval '30 days'
      and (p_origin_id is null or sp.origin_id = p_origin_id)
  ),
  deals as (
    select
      c.*,
      greatest(
        case when c.is_drop then -c.price_change_pct else 0 end,
        case when c.is_shelf then c.discount else 0 end
      ) as pct,
      greatest(
        case when c.is_drop then c.price / (1 + c.price_change_pct) - c.price else 0 end,
        case
          when not c.is_shelf then 0
          when c.price_recommended > c.price then c.price_recommended - c.price
          else c.price * c.discount / (1 - c.discount)
        end
      ) as savings
    from candidates c
    where c.is_drop or c.is_shelf
  )
  -- Deal quality first (smart score, or half the percentage when there is no score yet);
  -- relevance scales it between 0.6x and 1.4x, and unscored products count as 50.
  select
    d.id,
    d.origin_id::int,
    d.category,
    d.category_2,
    d.category_3,
    round(d.pct::numeric, 4),
    round(d.savings::numeric, 2),
    round((coalesce(d.price_drop_smart_score, d.pct * 0.5) * (0.6 + 0.8 * coalesce(r.relevance, 50) / 100.0))::numeric, 6)
  from deals d
  left join store_product_relevance r on r.store_product_id = d.id
$$;

-- p_category_id includes its descendants. p_sort: 'best' (default), 'savings' or 'percent'.
create or replace function public.get_deals_feed(
  p_origin_id int default null,
  p_category_id int default null,
  p_min_discount numeric default null,
  p_sort text default 'best',
  p_limit int default 20,
  p_offset int default 0
)
returns table (store_product_id bigint, deal_percent numeric, deal_savings numeric, deal_rank numeric)
language sql
stable
set search_path = public
set statement_timeout = '10s'
as $$
  with recursive category_tree as (
    select cc.id from canonical_categories cc where cc.id = p_category_id
    union all
    select c.id from canonical_categories c join category_tree t on c.parent_id = t.id
  )
  select d.store_product_id, d.deal_percent, d.deal_savings, d.deal_rank
  from public.current_deals(p_origin_id) d
  where (p_min_discount is null or d.deal_percent >= p_min_discount)
    and (
      p_category_id is null
      or exists (
        select 1
        from category_mappings cm
        where cm.canonical_category_id in (select id from category_tree)
          and cm.origin_id = d.origin_id
          and cm.store_category = d.category
          and cm.store_category_2 is not distinct from d.category_2
          and cm.store_category_3 is not distinct from d.category_3
      )
    )
  order by
    case p_sort when 'savings' then d.deal_savings when 'percent' then d.deal_percent end desc nulls last,
    d.deal_rank desc,
    d.store_product_id
  limit least(greatest(p_limit, 1), 101)
  offset greatest(p_offset, 0)
$$;

-- Deal counts per top-level canonical category, for the /deals category chips.
create or replace function public.get_deal_category_counts(
  p_origin_id int default null,
  p_min_discount numeric default null
)
returns table (category_id int, name text, deals int)
language sql
stable
set search_path = public
set statement_timeout = '10s'
as $$
  with recursive tree as (
    select cc.id, cc.id as root_id from canonical_categories cc where cc.parent_id is null
    union all
    select c.id, t.root_id from canonical_categories c join tree t on c.parent_id = t.id
  ),
  mapped as (
    select t.root_id
    from public.current_deals(p_origin_id) d
    join category_mappings cm
      on cm.origin_id = d.origin_id
      and cm.store_category = d.category
      and cm.store_category_2 is not distinct from d.category_2
      and cm.store_category_3 is not distinct from d.category_3
    join tree t on t.id = cm.canonical_category_id
    where p_min_discount is null or d.deal_percent >= p_min_discount
  )
  select cc.id, cc.name, count(*)::int
  from mapped m
  join canonical_categories cc on cc.id = m.root_id
  where cc.tracked
  group by cc.id, cc.name
  order by count(*) desc, cc.name
$$;

grant execute on function public.current_deals(int) to anon, authenticated, service_role;
grant execute on function public.get_deals_feed(int, int, numeric, text, int, int) to anon, authenticated, service_role;
grant execute on function public.get_deal_category_counts(int, numeric) to anon, authenticated, service_role;
