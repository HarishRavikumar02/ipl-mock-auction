import React, { useEffect, useState, useRef, useMemo, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { supabase } from "./supabase";
import { getNextBid, formatBid, getOpeningBid } from "./bidding";
import "./style.css";

const TEAMS = ["CSK", "MI", "RCB", "KKR", "DC", "SRH", "RR", "PBKS", "GT", "LSG"];
const MAX_SQUAD_SIZE = 25;
const MAX_OVERSEAS_SLOTS = 8;
const TEAM_COLORS = {
  CSK: "#f5c400", MI: "#2784ff", RCB: "#ef4444", KKR: "#a855f7",
  DC: "#3b82f6", SRH: "#f97316", RR: "#ec4899", PBKS: "#e11d48",
  GT: "#14b8a6", LSG: "#800020"
};
const emptyTeamSetup = Object.fromEntries(
  TEAMS.map((team) => [team, { purse: "", squadSlots: "", osSlots: "" }])
);

function App() {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [guestName, setGuestName] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [claimTeam, setClaimTeam] = useState("CSK");
  const [franchiseOwners, setFranchiseOwners] = useState([]);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [currentBid, setCurrentBid] = useState(0);
  const [bidTeam, setBidTeam] = useState("");
  const [activeTab, setActiveTab] = useState("setup");
  const [teamSetup, setTeamSetup] = useState(emptyTeamSetup);
  const [purchases, setPurchases] = useState([]);
  const [unsoldPlayers, setUnsoldPlayers] = useState([]);
  const [lotResult, setLotResult] = useState(null);
  const resolvedPlayerIndex = useRef(-1);
  const [bidTimer, setBidTimer] = useState({ durationSeconds: 10, remainingSeconds: 10, deadlineMs: null, running: false, paused: false });
  const [auctionStarted, setAuctionStarted] = useState(false);
  const [playerOrderIds, setPlayerOrderIds] = useState([]);
  const [timerNow, setTimerNow] = useState(Date.now());
  const [roomReady, setRoomReady] = useState(false);
  const [syncMessage, setSyncMessage] = useState("Connecting to shared auction room…");
  const lastSyncedJson = useRef("");
  const ownerBidRequestCount = useRef(0);
  const ownerBidRequestHandled = useRef(0);
  const hostRefreshResetDone = useRef(false);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  useEffect(() => {
    let active = true;
    async function loadProfile(user) {
      if (!user) { if (active) setProfile(null); return; }
      const { data, error } = await supabase.from("auction_profiles").select("role, franchise").eq("user_id", user.id).maybeSingle();
      if (!active) return;
      if (error) setAuthMessage("Signed in, but profile could not be loaded: " + error.message);
      else setProfile(data || { role: "player", franchise: null });
    }
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthMessage(error.message);
      const current = data?.session || null;
      setSession(current);
      loadProfile(current?.user);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, current) => {
      if (!active) return;
      setSession(current);
      loadProfile(current?.user);
    });
    return () => { active = false; listener?.subscription?.unsubscribe(); };
  }, []);

  useEffect(() => {
    async function loadPlayers() {
      const { data, error } = await supabase.from("players").select("*").order("list_serial", { ascending: true });
      if (error) setError(error.message);
      else {
        setPlayers(data || []);
        if (data?.length) setCurrentBid(getOpeningBid(data[0].reserve_price_lakh));
      }
      setLoading(false);
    }
    loadPlayers();
  }, []);

  useEffect(() => {
    if (!session) { setFranchiseOwners([]); return; }
    let active = true;
    const loadOwners = async () => {
      const { data, error } = await supabase.rpc("get_franchise_owners");
      if (active && !error) setFranchiseOwners(data || []);
    };
    loadOwners();
    const interval = window.setInterval(loadOwners, 5000);
    return () => { active = false; window.clearInterval(interval); };
  }, [session]);

  useEffect(() => {
    if (profile?.role === "owner" && profile.franchise) setActiveTab("live");
  }, [profile]);

  useEffect(() => {
    let active = true;
    const applyRoom = (state) => {
      if (!active || !state || !Object.keys(state).length) return;
      if (state.teamSetup) setTeamSetup(state.teamSetup);
      if (Number.isInteger(state.currentPlayerIndex)) setCurrentPlayerIndex(state.currentPlayerIndex);
      if (Number.isFinite(state.currentBid)) setCurrentBid(state.currentBid);
      if (typeof state.bidTeam === "string") setBidTeam(state.bidTeam);
      if (Array.isArray(state.purchases)) setPurchases(state.purchases);
      if (Array.isArray(state.unsoldPlayers)) setUnsoldPlayers(state.unsoldPlayers);
      if (state.bidTimer) setBidTimer(state.bidTimer);
      if (state.lotResult !== undefined) setLotResult(state.lotResult);
      if (typeof state.auctionStarted === "boolean") setAuctionStarted(state.auctionStarted);
      if (Array.isArray(state.playerOrderIds)) setPlayerOrderIds(state.playerOrderIds);
    };
    async function loadRoom() {
      const { data, error } = await supabase.from("auction_room_state").select("state").eq("room_id", "main").maybeSingle();
      if (!active) return;
      if (error) setSyncMessage("Shared room unavailable: " + error.message);
      else { applyRoom(data?.state); setSyncMessage("Shared auction room connected"); }
      setRoomReady(true);
    }
    loadRoom();
    const channel = supabase.channel("auction-room-main")
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_room_state", filter: "room_id=eq.main" }, (payload) => {
        // The Host is the authoritative editor; ignore room echoes that can overwrite setup input while typing.
        if (profileRef.current?.role !== "host") applyRoom(payload.new?.state);
        setSyncMessage("Live updates connected");
      })
      .subscribe((status) => { if (status === "SUBSCRIBED") setSyncMessage("Live updates connected"); });
    return () => { active = false; supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    if (!roomReady || !session || !profile || !["host", "owner"].includes(profile.role)) return;
    // Hosts publish room state normally. Owners may only call the RPC for an explicit bid action.
    if (profile.role === "owner") {
      if (ownerBidRequestHandled.current >= ownerBidRequestCount.current) return;
      ownerBidRequestHandled.current = ownerBidRequestCount.current;
    }
    const state = { teamSetup, currentPlayerIndex, currentBid, bidTeam, purchases, unsoldPlayers, bidTimer, auctionStarted, playerOrderIds, lotResult };
    const stateJson = JSON.stringify(state);
    if (profile.role === "host" && stateJson === lastSyncedJson.current) return;
    lastSyncedJson.current = stateJson;
    supabase.rpc("sync_auction_room_state", { p_state: state }).then(async ({ data, error }) => {
      if (error) {
        lastSyncedJson.current = "";
        setSyncMessage("Sync rejected: " + error.message);
        if (profile.role === "owner" && /Another owner placed a bid first/i.test(error.message)) {
          window.alert("Another owner placed bid. Your bid was not accepted; the auction has been refreshed.");
          const { data: room } = await supabase.from("auction_room_state").select("state").eq("room_id", "main").maybeSingle();
          if (room?.state) {
            const fresh = room.state;
            if (fresh.teamSetup) setTeamSetup(fresh.teamSetup);
            if (Number.isInteger(fresh.currentPlayerIndex)) setCurrentPlayerIndex(fresh.currentPlayerIndex);
            if (Number.isFinite(fresh.currentBid)) setCurrentBid(fresh.currentBid);
            if (typeof fresh.bidTeam === "string") setBidTeam(fresh.bidTeam);
            if (Array.isArray(fresh.purchases)) setPurchases(fresh.purchases);
            if (Array.isArray(fresh.unsoldPlayers)) setUnsoldPlayers(fresh.unsoldPlayers);
            if (fresh.bidTimer) setBidTimer(fresh.bidTimer);
            if (fresh.lotResult !== undefined) setLotResult(fresh.lotResult);
          }
        }
      } else {
        if (profile.role === "owner" && data) {
          if (Number.isFinite(data.currentBid)) setCurrentBid(data.currentBid);
          if (data.bidTeam && TEAMS.includes(data.bidTeam)) setBidTeam(data.bidTeam);
        }
        setSyncMessage("Shared auction room connected");
      }
    });
  }, [roomReady, session, profile, teamSetup, currentPlayerIndex, currentBid, bidTeam, purchases, unsoldPlayers, bidTimer, auctionStarted, playerOrderIds, lotResult]);

  const auctionPlayers = useMemo(() => playerOrderIds.length === players.length ? playerOrderIds.map((id) => players.find((player) => player.id === id)).filter(Boolean) : players, [playerOrderIds, players]);
  // A fresh page load by the Host resets the room to pre-auction setup. Owners only read the room state.
  useEffect(() => {
    if (!roomReady || profile?.role !== "host" || !players.length || hostRefreshResetDone.current) return;
    hostRefreshResetDone.current = true;
    setTeamSetup(Object.fromEntries(TEAMS.map((team) => [team, { purse: "", squadSlots: "", osSlots: "" }])));
    setCurrentPlayerIndex(0);
    setCurrentBid(getOpeningBid(players[0].reserve_price_lakh));
    setBidTeam("");
    setPurchases([]);
    setUnsoldPlayers([]);
    setPlayerOrderIds([]);
    setAuctionStarted(false);
    setBidTimer({ durationSeconds: 10, remainingSeconds: 10, deadlineMs: null, running: false, paused: false });
    setActiveTab("setup");
    lastSyncedJson.current = "";
  }, [roomReady, profile, players]);

  const currentPlayer = auctionPlayers[currentPlayerIndex];

  useEffect(() => {
    const interval = window.setInterval(() => setTimerNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, []);

  const timerRemaining = bidTimer.running && bidTimer.deadlineMs
    ? Math.max(0, Math.ceil((bidTimer.deadlineMs - timerNow) / 1000))
    : Math.max(0, Number(bidTimer.remainingSeconds || 0));

  useEffect(() => {
    if (auctionStarted && bidTimer.running && bidTimer.deadlineMs && timerNow >= bidTimer.deadlineMs) {
      setBidTimer((previous) => ({ ...previous, remainingSeconds: 0, deadlineMs: null, running: false }));
    }
  }, [timerNow, auctionStarted, bidTimer.running, bidTimer.deadlineMs]);

  // Host controls timer duration and can pause/resume the live countdown.
  function updateTimerDuration(value) {
    const seconds = [5, 10, 15, 20].includes(Number(value)) ? Number(value) : 10;
    setBidTimer((previous) => ({
      ...previous,
      durationSeconds: seconds,
      ...(previous.running ? { remainingSeconds: seconds, deadlineMs: Date.now() + seconds * 1000 } : {})
    }));
  }

  function restartBidTimer() {
    const seconds = [5, 10, 15, 20].includes(Number(bidTimer.durationSeconds)) ? Number(bidTimer.durationSeconds) : 10;
    setBidTimer((previous) => ({ ...previous, remainingSeconds: seconds, deadlineMs: Date.now() + seconds * 1000, running: true, paused: false }));
  }

  function toggleAuctionPause() {
    if (profile?.role !== "host") return;
    if (bidTimer.running) {
      setBidTimer((previous) => ({ ...previous, remainingSeconds: timerRemaining, deadlineMs: null, running: false, paused: true }));
    } else if (bidTimer.paused && timerRemaining > 0) {
      setBidTimer((previous) => ({ ...previous, deadlineMs: Date.now() + timerRemaining * 1000, running: true, paused: false }));
    }
  }

  // On the first load, the host starts the first player's countdown automatically.
  useEffect(() => {
    if (profile?.role !== "host" || !auctionStarted || !roomReady || !currentPlayer || bidTimer.running || bidTimer.paused || Number(bidTimer.remainingSeconds || 0) <= 0) return;
    const seconds = Math.max(1, Number(bidTimer.durationSeconds || 30));
    setBidTimer((previous) => ({ ...previous, remainingSeconds: seconds, deadlineMs: Date.now() + seconds * 1000, running: true }));
  }, [profile, auctionStarted, roomReady, currentPlayer, bidTimer.running, bidTimer.remainingSeconds, bidTimer.durationSeconds]);

  // Host automatically resolves the lot when the shared countdown expires.
  useEffect(() => {
    if (profile?.role !== "host" || !auctionStarted || timerRemaining > 0 || resolvedPlayerIndex.current === currentPlayerIndex || !currentPlayer) return;
    resolvedPlayerIndex.current = currentPlayerIndex;
    const openingBid = getOpeningBid(currentPlayer.reserve_price_lakh);
    const hasBid = Boolean(bidTeam) && currentBid >= openingBid;
    if (hasBid) {
      const team = bidTeam;
      const setup = teamSetup[team];
      const purse = Number(setup?.purse || 0);
      const costCr = currentBid / 100;
      setPurchases((previous) => [...previous, { team, playerId: currentPlayer.id, playerName: currentPlayer.player_name, amountLakh: currentBid, country: currentPlayer.country }]);
      setTeamSetup((previous) => ({ ...previous, [team]: { ...previous[team], purse: (purse - costCr).toFixed(2) } }));
    } else {
      setUnsoldPlayers((previous) => previous.some((player) => player.playerId === currentPlayer.id) ? previous : [...previous, { playerId: currentPlayer.id, playerName: currentPlayer.player_name, country: currentPlayer.country, reservePriceLakh: currentPlayer.reserve_price_lakh }]);
    }
    setLotResult(hasBid
      ? { playerName: currentPlayer.player_name, status: "SOLD", team: bidTeam, amountLakh: currentBid, playerIndex: currentPlayerIndex }
      : { playerName: currentPlayer.player_name, status: "UNSOLD", playerIndex: currentPlayerIndex });
    setBidTimer((previous) => ({ ...previous, remainingSeconds: 0, deadlineMs: null, running: false }));
  }, [profile, auctionStarted, bidTimer.running, timerRemaining, currentPlayerIndex, currentPlayer, currentBid, bidTeam, teamSetup, auctionPlayers]);

  // Keep the lot outcome visible for three seconds before advancing the player.
  useEffect(() => {
    if (profile?.role !== "host" || !auctionStarted || !lotResult || lotResult.playerIndex !== currentPlayerIndex) return;
    const timeout = window.setTimeout(() => {
      const nextIndex = currentPlayerIndex + 1;
      setLotResult(null);
      if (nextIndex < auctionPlayers.length) {
        setCurrentPlayerIndex(nextIndex);
        setCurrentBid(getOpeningBid(auctionPlayers[nextIndex].reserve_price_lakh));
        setBidTeam("");
        const seconds = Math.max(1, Number(bidTimer.durationSeconds || 10));
        setBidTimer({ durationSeconds: seconds, remainingSeconds: seconds, deadlineMs: Date.now() + seconds * 1000, running: true, paused: false });
      } else setBidTimer((previous) => ({ ...previous, remainingSeconds: 0, deadlineMs: null, running: false }));
    }, 3000);
    return () => window.clearTimeout(timeout);
  }, [profile, auctionStarted, lotResult, currentPlayerIndex, auctionPlayers, bidTimer.durationSeconds]);

  async function handleAuth(mode) {
    setAuthBusy(true);
    setAuthMessage("");
    const result = mode === "signin"
      ? await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword })
      : await supabase.auth.signUp({ email: authEmail.trim(), password: authPassword });
    setAuthBusy(false);
    if (result.error) setAuthMessage(result.error.message);
    else if (mode === "signup" && !result.data.session) setAuthMessage("Account created. Check your email to confirm the account before signing in.");
    else setAuthMessage(mode === "signin" ? "Signed in successfully." : "Account created successfully.");
  }

  async function handleGuestSignIn() {
    const name = guestName.trim();
    if (!name) { setAuthMessage("Choose a display name to continue as guest."); return; }
    setAuthBusy(true);
    setAuthMessage("");
    const { data, error } = await supabase.auth.signInAnonymously({ options: { data: { display_name: name } } });
    if (!error && data?.user) {
      const { error: metadataError } = await supabase.auth.updateUser({ data: { display_name: name } });
      if (metadataError) setAuthMessage("Guest signed in, but name could not be saved: " + metadataError.message);
      else setAuthMessage("Welcome, " + name + "! You joined as a guest.");
    } else setAuthMessage(error?.message || "Guest sign in failed. Check that anonymous sign-ins are enabled in Supabase.");
    setAuthBusy(false);
  }

  async function handleSignOut() {
    setAuthBusy(true);
    const { error } = await supabase.auth.signOut();
    setAuthBusy(false);
    if (error) setAuthMessage(error.message);
    else { setSession(null); setProfile(null); setAuthMessage("Signed out."); setActiveTab("live"); }
  }

  async function handleClaimTeam() {
    setAuthBusy(true);
    setAuthMessage("");
    const { data, error } = await supabase.rpc("claim_franchise", { p_franchise: claimTeam });
    setAuthBusy(false);
    if (error) setAuthMessage(error.message);
    else { setProfile(data); setActiveTab("live"); setAuthMessage("Franchise claimed: " + claimTeam); }
  }

  async function handlePasswordReset() {
    if (!authEmail.trim()) {
      setAuthMessage("Enter your account email first, then click Forgot Password.");
      return;
    }
    setAuthBusy(true);
    setAuthMessage("");
    const { error } = await supabase.auth.resetPasswordForEmail(authEmail.trim(), {
      redirectTo: window.location.origin
    });
    setAuthBusy(false);
    setAuthMessage(error
      ? "Password reset could not be sent: " + error.message
      : "Password reset link sent. Check your email inbox (and spam folder).");
  }

  function updateTeamField(team, field, value) {
    setTeamSetup((previous) => ({ ...previous, [team]: { ...previous[team], [field]: value } }));
  }

  function canTeamBid(team) {
    const setup = teamSetup[team];
    if (!setup || setup.purse === "" || setup.squadSlots === "" || setup.osSlots === "") return false;
    const teamPurchases = purchases.filter((purchase) => purchase.team === team);
    const squadUsed = MAX_SQUAD_SIZE - Number(setup.squadSlots || 0) + teamPurchases.length;
    const isOverseas = !String(currentPlayer.country || "").toLowerCase().includes("india");
    const overseasUsed = MAX_OVERSEAS_SLOTS - Number(setup.osSlots || 0) + teamPurchases.filter((purchase) => !String(purchase.country || "").toLowerCase().includes("india")).length;
    return squadUsed < MAX_SQUAD_SIZE && (!isOverseas || overseasUsed < MAX_OVERSEAS_SLOTS);
  }

  function handleNextBid() {
    const team = profile.franchise;
    // The currently leading franchise cannot raise its own bid.
    if (bidTeam && bidTeam === team) {
      window.alert("Your franchise is already the leading bidder. Wait for another team to bid before raising the price.");
      return;
    }
    if (!canTeamBid(team)) {
      window.alert(team + " cannot bid for this player because its squad or overseas limit is full.");
      return;
    }
    setBidTeam(team);
    setCurrentBid((previousBid) => bidTeam ? getNextBid(previousBid) : previousBid);
    ownerBidRequestCount.current += 1;
    restartBidTimer();
  }

  function handleSellPlayer() {
    const setup = teamSetup[bidTeam];
    const purse = Number(setup.purse);
    const teamPurchases = purchases.filter((purchase) => purchase.team === bidTeam);
    const initialSquadFilled = MAX_SQUAD_SIZE - Number(setup.squadSlots || 0);
    const initialOverseasFilled = MAX_OVERSEAS_SLOTS - Number(setup.osSlots || 0);
    const squadUsed = initialSquadFilled + teamPurchases.length;
    const overseasUsed = initialOverseasFilled + teamPurchases.filter((purchase) => !String(purchase.country || "").toLowerCase().includes("india")).length;
    const costCr = currentBid / 100;
    const isOverseas = !String(currentPlayer.country || "").toLowerCase().includes("india");
    if (setup.purse === "" || setup.squadSlots === "" || setup.osSlots === "") {
      window.alert("Please configure purse, vacant squad slots, and vacant overseas slots for this franchise in Auction Setup.");
      return;
    }
    if (purse < costCr) { window.alert(bidTeam + " does not have enough purse remaining."); return; }
    if (squadUsed >= MAX_SQUAD_SIZE) { window.alert(bidTeam + " has reached the maximum squad size of 25 players."); return; }
    if (isOverseas && overseasUsed >= MAX_OVERSEAS_SLOTS) { window.alert(bidTeam + " has reached the maximum of 8 overseas players."); return; }
    setPurchases((previous) => [...previous, { team: bidTeam, playerId: currentPlayer.id, playerName: currentPlayer.player_name, amountLakh: currentBid, country: currentPlayer.country }]);
    setTeamSetup((previous) => ({ ...previous, [bidTeam]: { ...previous[bidTeam], purse: (purse - costCr).toFixed(2) } }));
    handleNextPlayer();
  }

  function handleNextPlayer() {
    // Explicit host skip: advance and immediately begin the next lot's countdown.
    if (profile?.role !== "host" || currentPlayerIndex >= auctionPlayers.length - 1) return;
    resolvedPlayerIndex.current = currentPlayerIndex;
    const nextIndex = currentPlayerIndex + 1;
    setCurrentPlayerIndex(nextIndex);
    setCurrentBid(getOpeningBid(auctionPlayers[nextIndex].reserve_price_lakh));
    setBidTeam("");
    setLotResult(null);
    const seconds = Math.max(1, Number(bidTimer.durationSeconds || 10));
    setBidTimer({ durationSeconds: seconds, remainingSeconds: seconds, deadlineMs: Date.now() + seconds * 1000, running: true });
  }

  if (loading) return <div className="app shell"><div className="loadingCard">Loading auction players…</div></div>;
  if (error) return <div className="app shell"><div className="errorCard"><h2>Error loading players</h2><p>{error}</p></div></div>;
  if (!currentPlayer) return <div className="app shell">No players found in Supabase.</div>;

  return (
    <div className="app">
      <div className="shell">
        <header className="appHeader">
          <div className="brand">IPL <span>MOCK AUCTION</span> 2027</div>
          <div className="sub">THE AUCTION ROOM <span className="headerDot">●</span> LIVE MANAGEMENT CONSOLE</div>
          <div className="headerMeta"><span className="liveIndicator"></span> AUCTION CONTROL <span className="metaDivider">/</span> {players.length} PLAYERS DATABASE</div>
        </header>


        {!session ? (
          <section className="panel authPanel">
            <p className="eyebrow">SECURE AUCTION ACCESS</p><h1>Sign in to the Auction Room</h1>
            <p className="muted">Use your email and password. New franchise owners can create an account here, or join as a guest with a display name.</p>
            <div className="authFields"><label>Email<input type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></label><label>Password<input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="Password" autoComplete="current-password" /></label></div>
            <div className="auctionButtons"><button className="primary" disabled={authBusy || !authEmail || !authPassword} onClick={() => handleAuth("signin")}>Sign In</button><button className="secondary" disabled={authBusy || !authEmail || !authPassword} onClick={() => handleAuth("signup")}>Create Account</button></div>
            <div className="forgotPasswordRow"><button className="secondary forgotPasswordButton" disabled={authBusy || !authEmail.trim()} onClick={handlePasswordReset}>Forgot Password?</button></div>
            <div className="guestSignIn"><label>Guest display name<input type="text" maxLength="32" value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Enter the name you want others to see" /></label><button className="secondary" disabled={authBusy || !guestName.trim()} onClick={handleGuestSignIn}>Join as Guest</button></div>
            {authMessage && <p className="authMessage">{authMessage}</p>}
          </section>
        ) : (
          <section className="authBar"><span>Signed in as <strong>{session.user.user_metadata?.display_name || session.user.email || "Guest"}</strong> · Role: <strong>{profile?.role || "player"}</strong>{profile?.franchise ? " · Franchise: " + profile.franchise : ""}</span><button className="secondary" onClick={handleSignOut}>Sign Out</button>
            {profile && profile.role !== "host" && !profile.franchise && <div className="claimFranchise"><label>Choose your franchise<select value={claimTeam} onChange={(e) => setClaimTeam(e.target.value)}>{TEAMS.map((team) => { const occupied = franchiseOwners.find((entry) => entry.franchise === team); return <option key={team} value={team} disabled={Boolean(occupied && occupied.franchise !== profile?.franchise)}>{team}{occupied ? " — Picked by " + occupied.owner_name : " — Available"}</option>; })}</select></label><button className="primary" disabled={authBusy} onClick={handleClaimTeam}>Claim Franchise</button></div>}
            {authMessage && <span className="authMessage">{authMessage}</span>}
          </section>
        )}

        {session && (
          <section className="franchiseOwnerBoard">
            <div className="ownerBoardHead"><div><p className="eyebrow">FRANCHISE SELECTION</p><h2>Team Owners</h2></div><span>{franchiseOwners.length} / 10 selected</span></div>
            <div className="ownerBoardGrid">
              {TEAMS.map((team) => {
                const owner = franchiseOwners.find((entry) => entry.franchise === team);
                return <div key={team} className="ownerBoardItem" style={{ "--team-color": TEAM_COLORS[team] }}><span className="teamBadge">{team}</span><div><strong>{team}</strong><small>{owner ? "Picked by " + owner.owner_name : "Available"}</small></div><span className={owner ? "ownerBoardStatus selected" : "ownerBoardStatus"}>{owner ? "SELECTED" : "OPEN"}</span></div>;
              })}
            </div>
          </section>
        )}

        {session && (
        <nav className="mainNav">
          {profile?.role === "host" && <button className={activeTab === "setup" ? "active" : ""} onClick={() => setActiveTab("setup")}><span>01</span> Auction Setup</button>}
          <button className={activeTab === "live" ? "active" : ""} onClick={() => setActiveTab("live")}><span>02</span> Live Auction</button>
          <button className={activeTab === "teams" ? "active" : ""} onClick={() => setActiveTab("teams")}><span>03</span> Team Overview</button>
          <button className={activeTab === "unsold" ? "active" : ""} onClick={() => setActiveTab("unsold")}><span>04</span> Unsold Players</button>
        </nav>)}

        {session && profile?.role === "host" && activeTab === "setup" && (
          <main>
            <section className="panel">
              <div className="sectionHead">
                <div><p className="eyebrow">PRE-AUCTION CONFIGURATION</p><h1>Franchise Setup</h1><p className="muted">Configure each team's purse and roster capacity before the auction begins.</p></div>
                <div className="pill"><span className="pillDot"></span> {players.length} PLAYERS LOADED</div>
              </div>
              <div className="setupStats">
                <div className="setupStat"><span>FRANCHISES</span><strong>10</strong></div>
                <div className="setupStat"><span>PLAYER POOL</span><strong>{players.length}</strong></div>
                <div className="setupStat"><span>CONFIGURATION</span><strong className="statAccent">Editable</strong></div>
              </div>
              <div className="notice"><strong>Setup note</strong><span> Enter the finalized purse (₹ crore), total vacant squad slots, and overseas slots for each franchise.</span></div>
              <div className="tableWrap setupTableWrap">
                <table className="setupTable">
                  <thead><tr><th>Franchise</th><th>Purse remaining <small>₹ Cr</small></th><th>Vacant squad slots</th><th>Overseas slots</th></tr></thead>
                  <tbody>
                    {TEAMS.map((team) => (
                      <tr key={team} style={{ "--team-color": TEAM_COLORS[team] }}>
                        <td><div className="franchiseCell"><span className="teamStripe"></span><span className="teamBadge">{team}</span><strong>{team}</strong></div></td>
                        <td><div className="inputWithPrefix"><span>₹</span><input aria-label={team + " purse in crore"} type="number" min="0" step="0.01" placeholder="0.00" value={teamSetup[team].purse} onChange={(e) => updateTeamField(team, "purse", e.target.value)} /></div></td>
                        <td><input aria-label={team + " vacant squad slots"} type="number" min="0" max="25" step="1" placeholder="0" value={teamSetup[team].squadSlots} onChange={(e) => updateTeamField(team, "squadSlots", e.target.value)} /></td>
                        <td><input aria-label={team + " overseas slots"} type="number" min="0" max="8" step="1" placeholder="0" value={teamSetup[team].osSlots} onChange={(e) => updateTeamField(team, "osSlots", e.target.value)} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="tableFooter"><span><span className="footerDot"></span> {syncMessage}</span><span>Setup changes sync to the shared auction room</span></div>
              <div className="auctionButtons"><button className="primary" disabled={auctionStarted || TEAMS.some((team) => teamSetup[team].purse === "" || teamSetup[team].squadSlots === "" || teamSetup[team].osSlots === "" || Number(teamSetup[team].squadSlots) > 25 || Number(teamSetup[team].osSlots) > 8 || Number(teamSetup[team].squadSlots) < 0 || Number(teamSetup[team].osSlots) < 0)} onClick={() => { const grouped = []; for (const player of players) { const last = grouped[grouped.length - 1]; if (!last || last.set_code !== player.set_code) grouped.push({ set_code: player.set_code, players: [player] }); else last.players.push(player); } const shuffled = grouped.flatMap((group) => { const list = [...group.players]; for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; }); setPlayerOrderIds(shuffled.map((player) => player.id)); setCurrentPlayerIndex(0); setCurrentBid(getOpeningBid(shuffled[0]?.reserve_price_lakh || 0)); setAuctionStarted(true); restartBidTimer(); setActiveTab("live"); }}>▶ Start Auction</button></div>
            </section>
          </main>
        )}

        {session && activeTab === "live" && profile && (
          <main>
            <section className="panel livePanel">
              <div className="sectionHead"><div><p className="eyebrow">LIVE PLAYER NOMINATION</p><h1>On the Auction Block</h1><p className="muted">Player {currentPlayerIndex + 1} of {players.length} · Set {currentPlayer.set_code}</p></div><div className="pill livePill"><span className="liveIndicator"></span> LIVE BIDDING</div></div>
              <div className="playerCard" style={{ "--team-color": TEAM_COLORS[bidTeam] }}>
                <div className="playerPhoto">{(currentPlayer.player_name || "PL").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}</div>
                <div className="playerInfo"><span className="playerTag">{currentPlayer.specialization || "PLAYER"} · {currentPlayer.country || "COUNTRY"}</span><h2>{currentPlayer.player_name}</h2><p>{currentPlayer.country} <span className="bulletSep">•</span> {currentPlayer.specialization} <span className="bulletSep">•</span> Age {currentPlayer.age || "—"}</p><div className="basePrice">BASE PRICE <strong>{formatBid(currentPlayer.reserve_price_lakh)}</strong></div></div>
              </div>
              <div className="bidTimerPanel">
                <div className="bidTimerHeader"><span className="bidLabel">BIDDING TIMER</span><strong className={timerRemaining <= 10 ? "timerUrgent" : ""}>{String(Math.floor(timerRemaining / 60)).padStart(2, "0")}:{String(timerRemaining % 60).padStart(2, "0")}</strong><span className="timerState">{bidTimer.running ? (timerRemaining === 0 ? "TIME UP" : "RUNNING") : "PAUSED"}</span></div>
                <div className="bidTimerControls">
                  {profile.role === "host" && <><label>Timer duration <select aria-label="Auction timer duration" value={bidTimer.durationSeconds} onChange={(event) => updateTimerDuration(event.target.value)} disabled={auctionStarted}><option value="5">5 seconds</option><option value="10">10 seconds</option><option value="15">15 seconds</option><option value="20">20 seconds</option></select></label><button className="secondary" onClick={toggleAuctionPause} disabled={!auctionStarted || (!bidTimer.running && !bidTimer.paused)}>{bidTimer.paused ? "▶ Resume Auction" : "Ⅱ Pause Auction"}</button></>}
                </div>
                <div className="auctionFootnote">{profile.role === "host" ? (auctionStarted ? "Timer runs for each player and resets after every valid bid. Expiry settles the lot automatically." : "Choose a timer duration, complete setup, then press Start Auction.") : (auctionStarted ? "Countdown refreshes with every valid bid." : "Waiting for the Host to start the auction.")}</div>
              </div>
              <div className="bidBox"><div className="bidLabel">{bidTeam ? "CURRENT BID" : "BASE PRICE / OPENING BID"}</div><div className="amount">{formatBid(currentBid)}</div>{bidTeam ? <><div className="bidBy">Leading franchise</div><div className="bidTeamSelect" style={{ "--team-color": TEAM_COLORS[bidTeam] }}><span className="teamBadge">{bidTeam}</span><span className="leadingFranchise">{bidTeam}</span></div></> : <div className="bidBy">No bids yet</div>}</div>
              {lotResult && <div className={lotResult.status === "SOLD" ? "lotResultBanner lotSold" : "lotResultBanner lotUnsold"}><strong>{lotResult.status === "SOLD" ? "SOLD!" : "UNSOLD"}</strong><span>{lotResult.playerName}{lotResult.status === "SOLD" ? " — " + lotResult.team + " wins at " + formatBid(lotResult.amountLakh) : " — no bids received"}</span><small>Next player in 3 seconds…</small></div>}
              <div className="auctionButtons">{(profile.role !== "host" && Boolean(profile.franchise)) && <button className="primary bidButton" onClick={handleNextBid} disabled={!auctionStarted || !canTeamBid(profile.franchise) || !bidTimer.running || Boolean(lotResult)}>＋ Place Bid · {profile.franchise}</button>}{profile.role === "host" && <button className="secondary" onClick={handleNextPlayer} disabled={!auctionStarted || currentPlayerIndex >= auctionPlayers.length - 1}>Skip / Next Player →</button>}</div>
              <div className="auctionFootnote">{!canTeamBid(profile.role === "owner" ? profile.franchise : bidTeam) ? (profile.role === "owner" ? profile.franchise : bidTeam) + " is ineligible to bid for this player: squad capacity is full, overseas limit is full for an overseas player, or setup is incomplete." : syncMessage + ". The highest bidder wins automatically when the timer expires."}</div>
            </section>
          </main>
        )}

        {session && activeTab === "unsold" && (
          <main>
            <section className="panel">
              <div className="sectionHead"><div><p className="eyebrow">LOT RESULTS</p><h1>Unsold Players</h1><p className="muted">Players with no bids at timer expiry are listed here.</p></div><div className="pill">{unsoldPlayers.length} UNSOLD</div></div>
              <section className="unsoldPlayersPanel">
                {unsoldPlayers.length === 0
                  ? <p className="unsoldEmpty">No unsold players yet. They will appear here automatically when a player’s timer expires without a bid.</p>
                  : <div className="unsoldPlayersList">{unsoldPlayers.map((player, index) => <div className="unsoldPlayerRow" key={player.playerId || index}><div><strong>{player.playerName}</strong><small>{player.country || "Country unavailable"} · Base price {formatBid(player.reservePriceLakh)}</small></div><span>UNSOLD</span></div>)}</div>}
              </section>
            </section>
          </main>
        )}

        {session && activeTab === "teams" && (
          <main>
            <section className="panel">
              <div className="sectionHead"><div><p className="eyebrow">FRANCHISE DASHBOARD</p><h1>Team Overview</h1><p className="muted">Purse and roster usage for all ten franchises. Maximum squad size: 25, including up to 8 overseas players.</p></div><div className="pill">10 FRANCHISES</div></div>
              <div className="teamGrid">
                {TEAMS.map((team) => {
                  const teamPurchases = purchases.filter((purchase) => purchase.team === team);
                  const squadUsed = MAX_SQUAD_SIZE - Number(teamSetup[team].squadSlots || 0) + teamPurchases.length;
                  const overseasUsed = MAX_OVERSEAS_SLOTS - Number(teamSetup[team].osSlots || 0) + teamPurchases.filter((purchase) => !String(purchase.country || "").toLowerCase().includes("india")).length;
                  const isConfigured = teamSetup[team].purse !== "" && teamSetup[team].squadSlots !== "" && teamSetup[team].osSlots !== "";
                  return (
                    <article key={team} className="teamCard" style={{ "--team-color": TEAM_COLORS[team] }}>
                      <div className="teamCardHead">
                        <span className="teamBadge">{team}</span>
                        <div className="teamIdentity"><h3>{team}</h3><span className="teamCaption">FRANCHISE</span></div>
                        <span className={isConfigured ? "teamStatus teamStatusReady" : "teamStatus"}>{isConfigured ? "READY" : "SETUP"}</span>
                      </div>
                      <div className="teamMetrics">
                        <div className="teamMetric purseMetric"><span>PURSE REMAINING</span><strong>{teamSetup[team].purse === "" ? "—" : `₹${Number(teamSetup[team].purse).toFixed(2)}`}<small>{teamSetup[team].purse === "" ? "" : "Cr"}</small></strong></div>
                        <div className="teamMetric"><span>SQUAD USED</span><strong>{squadUsed}<small>/ 25</small></strong></div>
                        <div className="teamMetric"><span>OVERSEAS USED</span><strong>{overseasUsed}<small>/ 8</small></strong></div>
                      </div>
                      <details className="teamPurchasesDropdown">
                        <summary><span>Players bought</span><span className="purchaseCount">{teamPurchases.length}</span><span className="summaryChevron">⌄</span></summary>
                        <div className="teamPurchasesList">
                          {teamPurchases.length === 0
                            ? <div className="emptyPurchases"><span className="emptyPurchaseIcon">＋</span><p>No auction purchases yet</p><small>Players sold to {team} will appear here</small></div>
                            : teamPurchases.map((purchase, index) => (
                              <div className="teamPurchaseRow" key={purchase.playerId || index}>
                                <div className="purchasePlayerInfo"><strong>{purchase.playerName}</strong><span className={String(purchase.country || "").toLowerCase().includes("india") ? "playerNationality indian" : "playerNationality overseas"}>{String(purchase.country || "").toLowerCase().includes("india") ? "INDIAN" : "OVERSEAS"}</span></div>
                                <div className="purchasePrice"><small>WINNING BID</small><strong>{formatBid(purchase.amountLakh)}</strong></div>
                              </div>
                            ))}
                        </div>
                      </details>
                    </article>
                  );
                })}
              </div>
            </section>
          </main>
        )}
        {session && <footer><span>IPL MOCK AUCTION 2027</span><span>AUCTION CONTROL CONSOLE <b>•</b> BUILD 0.3</span></footer>}
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
