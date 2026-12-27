-- Relevance becomes the default product order.
-- Browsing without a search lists scored products (every available product after the nightly run)
-- by relevance. Search keeps its text-match ranking and uses relevance as the tie-breaker.
--
-- The browse functions stay plain SQL with no SET clause and no set operation, so Postgres inlines
-- them: PostgREST filters (store, brand, category) are pushed inside and LIMIT stops the walk down
-- idx_store_product_relevance_rank after one page instead of sorting every product.

create index if not exists idx_store_product_relevance_rank
  on public.store_product_relevance (relevance desc, store_product_id desc);

create or replace function public.store_products_by_relevance()
returns setof public.store_products
language sql
stable
as $$
  select sp.*
  from public.store_product_relevance r
  join public.store_products sp on sp.id = r.store_product_id
  order by r.relevance desc, r.store_product_id desc
$$;

create or replace function public.store_products_with_canonical_by_relevance()
returns setof public.store_products_with_canonical
language sql
stable
as $$
  select v.*
  from public.store_product_relevance r
  join public.store_products_with_canonical v on v.id = r.store_product_id
  order by r.relevance desc, r.store_product_id desc
$$;

create or replace function public.search_products_ranked(query_text text)
returns setof public.store_products
language sql
stable
as $$
  select sp.*
  from public.store_products sp
  cross join websearch_to_tsquery('portuguese_unaccent', query_text) q
  left join public.store_product_relevance r on r.store_product_id = sp.id
  where sp.search_vector @@ q
  order by ts_rank_cd(sp.search_vector, q) desc, r.relevance desc nulls last, sp.id desc;
$$;

grant execute on function public.store_products_by_relevance() to anon, authenticated, service_role;
grant execute on function public.store_products_with_canonical_by_relevance() to anon, authenticated, service_role;
