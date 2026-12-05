-- Unsold auction team selections. Apply in Supabase SQL Editor after the main auction schema.
create table if not exists public.auction_unsold_selections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  franchise text not null,
  selected_player_ids jsonb not null default '[]'::jsonb,
  submitted_at timestamptz not null default now()
);

alter table public.auction_unsold_selections enable row level security;
revoke all on public.auction_unsold_selections from anon, authenticated;
grant select on public.auction_unsold_selections to authenticated;

drop policy if exists "Host can read unsold selections" on public.auction_unsold_selections;
create policy "Host can read unsold selections"
on public.auction_unsold_selections for select to authenticated
using (exists (
  select 1 from public.auction_profiles p
  where p.user_id = auth.uid() and p.role = 'host'
));

create or replace function public.submit_unsold_selection(p_player_ids jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_franchise text;
  v_unsold jsonb;
  v_count integer;
begin
  if v_uid is null then raise exception 'Sign in to submit unsold selections'; end if;
  select role, franchise into v_role, v_franchise
    from public.auction_profiles where user_id = v_uid;
  if v_role <> 'owner' or v_franchise is null then
    raise exception 'Only a franchise owner with a selected team can submit selections';
  end if;
  if jsonb_typeof(p_player_ids) <> 'array' then
    raise exception 'Selections must be a JSON array';
  end if;
  select count(*) into v_count from jsonb_array_elements(p_player_ids);
  if v_count > 10 then raise exception 'Select no more than 10 players'; end if;
  if (select count(distinct value) from jsonb_array_elements(p_player_ids)) <> v_count then
    raise exception 'Duplicate player selections are not allowed';
  end if;
  select state->'unsoldPlayers' into v_unsold
    from public.auction_room_state where room_id = 'main';
  if v_unsold is null then raise exception 'Unsold player list is not available'; end if;
  if exists (
    select 1 from jsonb_array_elements_text(p_player_ids) selected(id)
    where not exists (
      select 1 from jsonb_array_elements(coalesce(v_unsold, '[]'::jsonb)) item
      where item->>'playerId' = selected.id
    )
  ) then raise exception 'Selections may only include players in the unsold list'; end if;

  insert into public.auction_unsold_selections(user_id, franchise, selected_player_ids, submitted_at)
  values (v_uid, v_franchise, p_player_ids, now())
  on conflict (user_id) do update
    set franchise = excluded.franchise,
        selected_player_ids = excluded.selected_player_ids,
        submitted_at = excluded.submitted_at;
  return jsonb_build_object('franchise', v_franchise, 'selected_player_ids', p_player_ids);
end;
$$;

create or replace function public.get_unsold_selections()
returns table(franchise text, selected_player_ids jsonb, submitted_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.auction_profiles where user_id = auth.uid() and role = 'host') then
    raise exception 'Only the Host can view all franchise selections';
  end if;
  return query
    select s.franchise, s.selected_player_ids, s.submitted_at
    from public.auction_unsold_selections s
    order by s.franchise;
end;
$$;

grant execute on function public.submit_unsold_selection(jsonb) to authenticated;
grant execute on function public.get_unsold_selections() to authenticated;
