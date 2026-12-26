-- Anonymous users are created on a visitor's first favourite. Remove the ones that never
-- kept anything: no favourites and no session activity within the window.
create or replace function public.delete_stale_anonymous_users(p_inactive_days int default 30, p_limit int default 500)
returns int
language plpgsql
security definer
set search_path = public, auth
set statement_timeout = '60s'
as $$
declare
  v_cutoff timestamptz := now() - make_interval(days => p_inactive_days);
  v_deleted int;
begin
  with stale as (
    select u.id
    from auth.users u
    where u.is_anonymous
      and u.created_at < v_cutoff
      and coalesce(u.last_sign_in_at, u.created_at) < v_cutoff
      and not exists (select 1 from public.user_favorites f where f.user_id = u.id)
      and not exists (
        select 1 from auth.sessions s
        where s.user_id = u.id
          and coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at) >= v_cutoff
      )
    order by u.created_at
    limit p_limit
  )
  delete from auth.users u
  using stale
  where u.id = stale.id;

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke execute on function public.delete_stale_anonymous_users(int, int) from public, anon, authenticated;
grant execute on function public.delete_stale_anonymous_users(int, int) to service_role;
