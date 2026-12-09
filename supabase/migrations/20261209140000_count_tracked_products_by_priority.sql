-- The scheduler sized refresh intervals from four parallel exact counts on store_products.
-- Each is a sequential scan (~5 s on production), so together they exceeded the 8 s role
-- statement timeout on every run. One grouped scan with its own timeout replaces them.
create or replace function public.count_tracked_products_by_priority(
  p_origin_ids bigint[],
  p_priorities int[]
)
returns table (priority int, total int)
language sql
stable
set search_path = public
set statement_timeout = '30s'
as $$
  select sp.priority::int, count(*)::int
  from store_products sp
  where sp.origin_id = any (p_origin_ids)
    and sp.available = true
    and sp.priority = any (p_priorities)
    and sp.url is not null
  group by sp.priority
$$;

revoke execute on function public.count_tracked_products_by_priority(bigint[], int[]) from public, anon, authenticated;
grant execute on function public.count_tracked_products_by_priority(bigint[], int[]) to service_role;
