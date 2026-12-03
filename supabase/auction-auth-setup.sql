-- IPL Mock Auction: authentication and franchise-role foundation
-- Run this in Supabase SQL Editor before deploying the role-aware frontend.

create table if not exists public.auction_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'player' check (role in ('player','host','owner')),
  franchise text unique check (franchise in ('CSK','MI','RCB','KKR','DC','SRH','RR','PBKS','GT','LSG')),
  created_at timestamptz not null default now()
);

alter table public.auction_profiles enable row level security;

drop policy if exists "Users can read their own profile" on public.auction_profiles;
create policy "Users can read their own profile"
  on public.auction_profiles for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users cannot directly edit profiles" on public.auction_profiles;
-- No authenticated insert/update/delete policies: profile role/franchise changes
-- must be performed through controlled database functions or the SQL editor.

create or replace function public.create_auction_profile()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.auction_profiles(user_id, role)
  values (new.id, 'player')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_auction_profile on auth.users;
create trigger on_auth_user_created_auction_profile
  after insert on auth.users
  for each row execute function public.create_auction_profile();

create or replace function public.claim_franchise(p_franchise text)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  v_role text;
  v_franchise text;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if p_franchise not in ('CSK','MI','RCB','KKR','DC','SRH','RR','PBKS','GT','LSG') then
    raise exception 'Invalid franchise';
  end if;

  select role, franchise into v_role, v_franchise
  from public.auction_profiles where user_id = auth.uid() for update;

  if v_role = 'host' then raise exception 'Host account cannot claim a franchise'; end if;
  if v_franchise is not null and v_franchise <> p_franchise then
    raise exception 'This account already represents %', v_franchise;
  end if;

  update public.auction_profiles
  set role = 'owner', franchise = p_franchise
  where user_id = auth.uid();

  return jsonb_build_object('role','owner','franchise',p_franchise);
end;
$$;

revoke all on function public.claim_franchise(text) from public;
grant execute on function public.claim_franchise(text) to authenticated;

-- Host designation: run manually after the host has signed up, replacing the email.
-- update public.auction_profiles p set role='host', franchise=null
-- from auth.users u where p.user_id=u.id and u.email='harishkumar.r.2002@gmail.com';
