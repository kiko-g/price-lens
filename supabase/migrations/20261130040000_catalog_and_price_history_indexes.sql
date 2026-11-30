-- Match the default browse predicate and its stable newest-first pagination.
create index if not exists idx_store_products_browse_newest
  on public.store_products (updated_at desc nulls last, id desc)
  where available = true and name is not null and name <> '';

-- Page through one product's history in observation order, including tied timestamps.
create index if not exists idx_prices_product_created_id
  on public.prices (store_product_id, created_at, id);
