-- Relevance drives category maintenance. Mirrors src/lib/business/refresh-schedule.ts; the scheduler
-- passes REFRESH_SCHEDULE_POLICY as p_policy.

-- Interval multiplier: 1 when volatility is unknown, otherwise linear from p_stable (cv 0) to
-- p_volatile (cv >= p_saturation). Plain SQL so it inlines into the queue query.
create or replace function public.refresh_volatility_factor(
  p_cv double precision,
  p_stable numeric,
  p_volatile numeric,
  p_saturation numeric
)
returns numeric
language sql
immutable
parallel safe
as $$
  select case
    when p_cv is null or p_cv < 0 or p_cv = 'NaN'::double precision then 1
    else p_stable + (p_volatile - p_stable) * least(1, p_cv::numeric / p_saturation)
  end
$$;

-- Overdue products for one scheduler run, most overdue first. Each product's interval comes from its
-- relevance tier times its volatility factor; every interval is then stretched by one factor until the
-- schedule fits p_daily_capacity scrapes a day. Products scraped in the last p_retry_hours are skipped
-- so failures do not retry every run.
--
-- Tiers use relevance as if every product were fresh: the score's freshness bonus depends on being
-- scraped, so counting it here would let a slow tier go stale, lose the bonus and drop out entirely.
create or replace function public.get_relevance_refresh_queue(
  p_policy jsonb,
  p_origin_ids int[],
  p_daily_capacity numeric,
  p_limit int,
  p_retry_hours int default 24
)
returns jsonb
language sql
stable
set search_path = public
set statement_timeout = '20s'
as $$
  with factors as (
    select
      (p_policy->>'stableFactor')::numeric as stable,
      (p_policy->>'volatileFactor')::numeric as volatile,
      (p_policy->>'saturationCv')::numeric as saturation,
      (p_policy->>'freshBonus')::numeric as fresh_bonus
  ),
  tiers as (
    select
      (t->>'minRelevance')::numeric as min_relevance,
      coalesce(lead((t->>'minRelevance')::numeric) over (order by (t->>'minRelevance')::numeric), 'Infinity'::numeric) as max_relevance,
      (t->>'hours')::numeric as hours
    from jsonb_array_elements(p_policy->'tiers') t
  ),
  scored as (
    select
      sp.id,
      r.relevance,
      sp.updated_at,
      sp.scraped_at,
      sp.price_stats_cv_ln_90d as cv,
      least(
        100,
        r.relevance + case
          when sp.price is not null and sp.scraped_at > now() - interval '30 days' then 0
          else f.fresh_bonus
        end
      ) as schedule_relevance
    from store_product_relevance r
    join store_products sp on sp.id = r.store_product_id
    cross join factors f
    where sp.available
      and sp.url is not null
      and sp.origin_id = any(p_origin_ids)
  ),
  tracked as (
    select
      s.id,
      s.relevance,
      s.updated_at,
      s.scraped_at,
      tier.hours * refresh_volatility_factor(s.cv, f.stable, f.volatile, f.saturation) as hours
    from scored s
    join tiers tier on s.schedule_relevance >= tier.min_relevance and s.schedule_relevance < tier.max_relevance
    cross join factors f
  ),
  budget as (
    select
      count(*) as tracked,
      coalesce(sum(24.0 / hours), 0) as required_daily,
      greatest(1, coalesce(sum(24.0 / hours), 0) / greatest(p_daily_capacity, 1)) as stretch
    from tracked
  ),
  overdue as (
    select
      t.id,
      t.relevance,
      t.hours * b.stretch as interval_hours,
      extract(epoch from now() - coalesce(t.updated_at, 'epoch'::timestamptz)) / 3600.0 / (t.hours * b.stretch) as due_ratio
    from tracked t
    cross join budget b
    where (t.scraped_at is null or t.scraped_at < now() - make_interval(hours => p_retry_hours))
      and extract(epoch from now() - coalesce(t.updated_at, 'epoch'::timestamptz)) / 3600.0 >= t.hours * b.stretch
  )
  select jsonb_build_object(
    'stretch', round(b.stretch, 3),
    'required_daily', round(b.required_daily),
    'tracked', b.tracked,
    'backlog', (select count(*) from overdue),
    'products', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', o.id,
            'relevance', o.relevance,
            'interval_hours', round(o.interval_hours, 1),
            'due_ratio', round(o.due_ratio, 3)
          )
          order by o.due_ratio desc, o.id
        )
        from (select * from overdue order by due_ratio desc, id limit p_limit) o
      ),
      '[]'::jsonb
    )
  )
  from budget b
$$;

revoke all on function public.get_relevance_refresh_queue(jsonb, int[], numeric, int, int) from public, anon, authenticated;
grant execute on function public.get_relevance_refresh_queue(jsonb, int[], numeric, int, int) to service_role;
