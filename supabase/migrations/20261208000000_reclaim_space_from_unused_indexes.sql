-- The free-tier database is at its 500 MB cap. Deleting rows does not shrink it; dropping indexes does.
-- None of these had a single scan in 8 days of production statistics. They only serve the admin
-- canonical-matches pages, where a sequential scan of the 16 MB canonical_products table is fine.
drop index if exists public.idx_canonical_products_name_trgm;
drop index if exists public.idx_canonical_products_counts;
drop index if exists public.idx_canonical_products_brand_trgm;
drop index if exists public.idx_scrape_runs_lane_started;

-- Price history reads filter by product and had no index, so each one scanned all of prices.
-- One column keeps B-tree deduplication effective; a product's few dozen rows sort in memory.
create index if not exists idx_prices_store_product_id on public.prices (store_product_id);
