
-- Mega auction defaults: clean franchise setup and ₹130 crore per franchise.
-- Safe to rerun. Resets the shared room only when no auction has started.
create or replace function public.reset_auction_room()
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  v_role text;
  v_state jsonb;
  v_setup jsonb := '{
    "CSK":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
    "MI":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
    "RCB":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
    "KKR":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
    "DC":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
    "SRH":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
    "RR":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
    "PBKS":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
    "GT":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
    "LSG":{"purse":"130.00","squadSlots":"25","osSlots":"8"}
  }'::jsonb;
begin
  select role into v_role from public.auction_profiles where user_id = auth.uid();
  if v_role <> 'host' then raise exception 'Only the Host can reset the auction'; end if;

  update public.auction_profiles
  set franchise = null
  where role in ('owner','host');
  delete from public.auction_unsold_selections;

  v_state := jsonb_build_object(
    'teamSetup', v_setup,
    'currentPlayerIndex', 0,
    'currentBid', 0,
    'bidTeam', '',
    'purchases', '[]'::jsonb,
    'unsoldPlayers', '[]'::jsonb,
    'bidTimer', '{"durationSeconds":10,"remainingSeconds":10,"deadlineMs":null,"running":false,"paused":false}'::jsonb,
    'auctionStarted', false,
    'playerOrderIds', '[]'::jsonb,
    'lotResult', null,
    'unsoldAuctionStarted', false,
    'finalUnsoldAuctionPlayers', '[]'::jsonb,
    'roomPhase', 'lobby',
    'seasonSetup', '[]'::jsonb,
    'seasonLocked', false,
    'seasonResult', null
  );

  update public.auction_room_state set state = v_state, updated_at = now() where room_id = 'main';
  return v_state;
end;
$$;
revoke all on function public.reset_auction_room() from public, anon;
grant execute on function public.reset_auction_room() to authenticated;

-- Restore ₹130cr balances for a not-yet-started room without disturbing active auctions.
update public.auction_room_state
set state = jsonb_set(coalesce(state,'{}'::jsonb), '{teamSetup}', '{
  "CSK":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
  "MI":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
  "RCB":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
  "KKR":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
  "DC":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
  "SRH":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
  "RR":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
  "PBKS":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
  "GT":{"purse":"130.00","squadSlots":"25","osSlots":"8"},
  "LSG":{"purse":"130.00","squadSlots":"25","osSlots":"8"}
}'::jsonb, true), updated_at=now()
where room_id='main' and coalesce((state->>'auctionStarted')::boolean,false)=false;
