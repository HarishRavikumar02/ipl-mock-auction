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
const INITIAL_TEAM_SQUADS = {
  CSK: [
    ["Sanju Samson", 1800], ["Ayush Mhatre", 30], ["Jos Buttler", 1000, true], ["Tim David", 200, true],
    ["Jamie Overton", 150, true], ["Prince Yadav", 30], ["Rinku Singh", 1000], ["Washington Sundar", 200],
    ["Karthik Tyagi", 30], ["Urvil Patel", 30], ["Harshit Rana", 400], ["Mukesh Choudhary", 30],
    ["Digvesh Rathi", 30], ["Noor Ahmed", 1000, true], ["Liam Livingstone", 600, true], ["Anukul Roy", 40],
    ["Rahul Chahar", 520], ["Shreyas Gopal", 30], ["Ramakrishna Gosh", 30], ["Shardul Thakur", 200]
  ],
  GT: [
    ["Shubhman Gill", 1650], ["Tom Banton", 200, true], ["Anuj Rawat", 30], ["Glenn Phillips", 200, true],
    ["Nishant Sindhu", 30], ["Sai Sudharshan", 850], ["Rahul Tewatia", 400], ["Jason Holder", 700, true],
    ["Rashid Khan", 1800, true], ["Kagiso Rabada", 1075, true], ["Mohammad Siraj", 1225], ["Gurnoor Brar", 130],
    ["Manav Suthar", 30], ["Kumar Kushagra", 65], ["Ashok Sharma", 90], ["Arshad Khan", 130],
    ["Risabh Pant", 750], ["Suryansh Shedge", 30], ["Shivam Dube", 800], ["Ramandeep Singh", 200],
    ["Kyle Jamieson", 200, true], ["Harshal Patel", 400], ["Jayanth Yadav", 75]
  ],
  RCB: [
    ["Virat Kohli", 2100], ["Rajat Patidar", 1100], ["Phil Salt", 1150, true], ["KL Rahul", 1200],
    ["Bhuvneshwar Kumar", 1075], ["Josh Hazlewood", 1250, true], ["Krunal Pandya", 575], ["Mukul Choudhary", 260],
    ["Dewald Brevis", 200, true], ["Romario Shepherd", 150, true], ["Nuwan Thushara", 160, true], ["Jordan Cox", 75, true],
    ["Rasikh Dar Salman", 600], ["Suyash Sharma", 260], ["Vicky Ostwal", 30], ["Abhinandan Singh", 30],
    ["Kanishk Chouhan", 30], ["Yash Dayal", 500], ["Arshin Kuralani", 30]
  ],
  DC: [
    ["Axar Patel", 1650], ["Prithvi Shaw", 75], ["Devdutt Padikkal", 200], ["Jitesh Sharma", 800],
    ["Will Jacks", 525, true], ["Tristan Stubbs", 1000, true], ["Abdul Samad", 210], ["Ashutosh Sharma", 380],
    ["Auqib Nabi", 840], ["Mukesh Kumar", 800], ["Vipraj Nigam", 50], ["Tripurana Vijay", 30],
    ["Zeeshan Ansari", 40], ["Akshit Raghuvanshi", 110], ["Lungi Ngidi", 200, true], ["Quinton de Kock", 100, true],
    ["Jacob Duffy", 200, true]
  ],
  SRH: [
    ["Heinrich Klassen", 2300, true], ["Ishan Kishan", 1400], ["Sunil Narine", 1200, true], ["Abhishek Sharma", 1400],
    ["NKR", 600], ["Khaleel Ahmed", 480], ["Nathan Ellis", 200, true], ["Eshan Malinga", 120, true],
    ["Salil Arora", 150], ["Raj Angad Bawa", 30], ["Harsh Dubey", 30], ["Praful Hinge", 30],
    ["Sakib Hussain", 30], ["Shivang Kumar", 30], ["Krains Fuletra", 30], ["Rovman Powell", 75, true]
  ],
  MI: [
    ["Rohit Sharma", 1630], ["Surya Kumar Yadav", 1635], ["Tilak Varma", 800], ["Ryan Rickleton", 100, true],
    ["Naman dhir", 525], ["Sherfane Rutherford", 260, true], ["Mitchell Santner", 200, true], ["Corbin Bosch", 75, true],
    ["Arshdeep Singh", 1800], ["Jasprit Bumrah", 1800], ["Raghu Sharma", 30], ["Sameer Rizvi", 100],
    ["Smaran Ravichandran", 30], ["Akeal Hosein", 200, true]
  ],
  RR: [
    ["Yashasvi Jaiswal", 1800], ["Riyan Parag", 1400], ["Dhruv Jurel", 1400], ["Ravindra Jadeja", 1400],
    ["Jofra Archer", 1250, true], ["Mohammed Shami", 800], ["Ravi Bishnoi", 720], ["Sandeep Sharma", 400],
    ["Nandre Burger", 350, true], ["Dasun Shanaka", 200, true], ["Vaibhav Sooryavanshi", 110], ["Donovan Ferreira", 100, true],
    ["Sushant Mishra", 90], ["Shubham Dubey", 80], ["Manimaran Siddharth", 75], ["Aman Rao Perala", 30],
    ["Brijesh Sharma", 30], ["Lhuan-dre Pretorius", 30, true], ["Yash Raj Punja", 30]
  ],
  PBKS: [
    ["Shreyas Iyer", 2675], ["Hardik Pandya", 1800], ["Yuzvendra Chahal", 1800], ["Cameron Green", 1260, true],
    ["Shashank Singh", 550], ["Prasidh Krishna", 500], ["Ben Dwarshuis", 440, true], ["Prabhsimran Singh", 400],
    ["Priyansh Arya", 380], ["Cooper Connolly", 300, true], ["T. Natarajan", 250], ["Azmatullah Omarzai", 240, true],
    ["Vyshak Vijaykumar", 180], ["Yash Thakur", 160], ["Harpreet Brar", 150], ["Vishnu Vinod", 95],
    ["Xavier Bartlett", 80, true], ["Harnoor Pannu", 30], ["Musheer Khan", 30]
  ],
  KKR: [
    ["Varun Chakravarthy", 1200], ["Angkrish Raghuvanshi", 300], ["Finn Allen", 200, true], ["Vaibhav Arora", 180],
    ["Tim Seifert", 150, true], ["Manish Pandey", 75], ["Prashant Solanki", 30], ["Sarthak Ranjan", 30],
    ["Saurabh Dubey", 30], ["Kartik Sharma", 720], ["Gurjapneet Singh", 110], ["Pat Cummins", 1500, true],
    ["Aniket Verma", 30], ["David Miller", 200, true], ["Marcus Stoinis", 700, true], ["Sai Kishore", 200],
    ["Ruturaj Gaikwad", 1200], ["Jack Edwards", 150, true], ["Brydon Carse", 75, true], ["Ashwani Kumar", 200]
  ]
};
function getInitialTeamSquad(team) {
  return (INITIAL_TEAM_SQUADS[team] || []).map(([playerName, valueLakh, overseas]) => ({
    playerName, valueLakh, country: overseas ? "Overseas" : "India", isAuctionBuy: false
  }));
}

// Mega-auction defaults: ten empty franchises, each with a ₹130 crore purse.
const INITIAL_TEAM_SETUP = Object.fromEntries(TEAMS.map((team) => [
  team, { purse: "130.00", squadSlots: "25", osSlots: "8" }
]));

function App() {
  const [seasonLineups, setSeasonLineups] = useState({});
  const [seasonUnlocked, setSeasonUnlocked] = useState(false);
  const [seasonResult, setSeasonResult] = useState(null);

  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [guestName, setGuestName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [claimTeam, setClaimTeam] = useState("CSK");
  const [franchiseOwners, setFranchiseOwners] = useState([]);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [currentBid, setCurrentBid] = useState(0);
  const [bidTeam, setBidTeam] = useState("");
  const [activeTab, setActiveTab] = useState("live");
  const [teamSetup, setTeamSetup] = useState(INITIAL_TEAM_SETUP);
  const [purchases, setPurchases] = useState([]);
  const [unsoldPlayers, setUnsoldPlayers] = useState([]);
  const [unsoldSelectionIds, setUnsoldSelectionIds] = useState([]);
  const [unsoldSelections, setUnsoldSelections] = useState([]);
  const [unsoldSelectionBusy, setUnsoldSelectionBusy] = useState(false);
  const [unsoldSelectionMessage, setUnsoldSelectionMessage] = useState("");
  const [unsoldAuctionStarted, setUnsoldAuctionStarted] = useState(false);
  const [finalUnsoldAuctionPlayers, setFinalUnsoldAuctionPlayers] = useState([]);

  const [lotResult, setLotResult] = useState(null);
  const [showSetQueue, setShowSetQueue] = useState(false);
  const resolvedPlayerIndex = useRef(-1);
  const [bidTimer, setBidTimer] = useState({ durationSeconds: 10, remainingSeconds: 10, deadlineMs: null, running: false, paused: false });
  const [auctionStarted, setAuctionStarted] = useState(false);
  const [playerOrderIds, setPlayerOrderIds] = useState([]);
  const [timerNow, setTimerNow] = useState(Date.now());
  const [roomReady, setRoomReady] = useState(false);
  const [syncMessage, setSyncMessage] = useState("Connecting to shared auction room…");
  const [audioEnabled, setAudioEnabled] = useState(false);
  const lastSyncedJson = useRef("");
  const ownerBidRequestCount = useRef(0);
  const ownerBidRequestHandled = useRef(0);
  const hostRefreshResetDone = useRef(false);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const currentAuctionRef = useRef({ currentPlayerIndex, currentBid, bidTeam });
  currentAuctionRef.current = { currentPlayerIndex, currentBid, bidTeam };
  const audioContextRef = useRef(null);
  const lastTickSecondRef = useRef(null);
  const lastResolvedSoundRef = useRef(null);

  function playAuctionTone(frequency, duration = 0.09, type = "square", volume = 0.045) {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioContextRef.current) audioContextRef.current = new AudioContextClass();
      const context = audioContextRef.current;
      const startTone = () => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, context.currentTime);
        gain.gain.setValueAtTime(volume, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + duration);
      };
      if (context.state === "suspended") context.resume().then(startTone).catch(() => {});
      else startTone();
    } catch (soundError) { /* Audio is optional; bidding must remain usable. */ }
  }

  async function enableAudioFromUserGesture() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) { setAuthMessage("This browser does not support auction audio."); return; }
      if (!audioContextRef.current) audioContextRef.current = new AudioContextClass();
      await audioContextRef.current.resume();
      setAudioEnabled(audioContextRef.current.state === "running");
      playAuctionTone(880, 0.22, "sine", 0.09);
    } catch (soundError) {
      setAuthMessage("Could not enable sound. Check your browser/device audio settings.");
    }
  }

  function unlockAuctionAudio() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioContextRef.current) audioContextRef.current = new AudioContextClass();
      if (audioContextRef.current.state === "suspended") audioContextRef.current.resume();
    } catch (soundError) { /* Audio is optional. */ }
  }

  function playBidSound() {
    unlockAuctionAudio();
    playAuctionTone(880, 0.10, "sine", 0.075);
    window.setTimeout(() => playAuctionTone(1175, 0.14, "sine", 0.065), 90);
  }

  function playBombTick() {
    unlockAuctionAudio();
    playAuctionTone(185, 0.16, "square", 0.075);
    window.setTimeout(() => playAuctionTone(105, 0.11, "triangle", 0.055), 70);
  }

  function playSoldCelebration() {
    unlockAuctionAudio();
    playAuctionTone(523, 0.18, "triangle", 0.075);
    window.setTimeout(() => playAuctionTone(659, 0.18, "triangle", 0.075), 130);
    window.setTimeout(() => playAuctionTone(784, 0.28, "triangle", 0.08), 260);
    window.setTimeout(() => playAuctionTone(1047, 0.36, "sine", 0.07), 390);
  }

  function playUnsoldHorn() {
    unlockAuctionAudio();
    playAuctionTone(220, 0.42, "sawtooth", 0.09);
    window.setTimeout(() => playAuctionTone(165, 0.48, "sawtooth", 0.085), 360);
    window.setTimeout(() => playAuctionTone(130, 0.58, "square", 0.075), 760);
  }

  useEffect(() => {
    const unlock = () => unlockAuctionAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, []);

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
    let lastRemoteAudioState = null;
    const applyRoom = (state, emitSounds = false) => {
      if (!active || !state || !Object.keys(state).length) return;
      if (emitSounds && profileRef.current?.role !== "host") {
        const previous = lastRemoteAudioState;
        if (previous && state.currentPlayerIndex === previous.currentPlayerIndex
            && state.bidTeam && state.bidTeam !== previous.bidTeam
            && state.bidTeam !== profileRef.current?.franchise) {
          playBidSound();
        }
        const previousResultKey = previous?.lotResult
          ? previous.lotResult.status + ":" + previous.lotResult.playerIndex
          : null;
        const nextResultKey = state.lotResult
          ? state.lotResult.status + ":" + state.lotResult.playerIndex
          : null;
        if (nextResultKey && nextResultKey !== previousResultKey) {
          if (state.lotResult.status === "SOLD") playSoldCelebration();
          else if (state.lotResult.status === "UNSOLD") playUnsoldHorn();
        }
      }
      lastRemoteAudioState = {
        currentPlayerIndex: state.currentPlayerIndex,
        bidTeam: state.bidTeam,
        lotResult: state.lotResult || null
      };
      if (state.teamSetup) setTeamSetup(state.teamSetup);
      if (Number.isInteger(state.currentPlayerIndex)) setCurrentPlayerIndex(state.currentPlayerIndex);
      if (Number.isFinite(state.currentBid)) setCurrentBid(state.currentBid);
      if (typeof state.bidTeam === "string") setBidTeam(state.bidTeam);
      if (Array.isArray(state.purchases)) setPurchases(state.purchases);
      if (Array.isArray(state.unsoldPlayers)) setUnsoldPlayers(state.unsoldPlayers);
      if (typeof state.unsoldAuctionStarted === "boolean") setUnsoldAuctionStarted(state.unsoldAuctionStarted);
      if (Array.isArray(state.finalUnsoldAuctionPlayers)) setFinalUnsoldAuctionPlayers(state.finalUnsoldAuctionPlayers);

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
        const sharedState = payload.new?.state;
        if (profileRef.current?.role === "host") {
          // Host keeps setup/progression authoritative, but must accept franchise-owner bids.
          const latest = currentAuctionRef.current;
          if (sharedState
              && sharedState.currentPlayerIndex === latest.currentPlayerIndex
              && typeof sharedState.bidTeam === "string"
              && TEAMS.includes(sharedState.bidTeam)
              && sharedState.bidTeam !== latest.bidTeam
              && Number(sharedState.currentBid) >= Number(latest.currentBid)) {
            setCurrentBid(Number(sharedState.currentBid));
            setBidTeam(sharedState.bidTeam);
            if (sharedState.bidTimer) setBidTimer(sharedState.bidTimer);
          }
        } else applyRoom(sharedState, true);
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
    const state = { teamSetup, currentPlayerIndex, currentBid, bidTeam, purchases, unsoldPlayers, bidTimer, auctionStarted, playerOrderIds, lotResult, unsoldAuctionStarted, finalUnsoldAuctionPlayers };
    const stateJson = JSON.stringify(state);
    if (profile.role === "host" && stateJson === lastSyncedJson.current) return;
    lastSyncedJson.current = stateJson;
    supabase.rpc("sync_auction_room_state", { p_state: state }).then(async ({ data, error }) => {
      if (error) {
        lastSyncedJson.current = "";
        setSyncMessage("Sync rejected: " + error.message);
        if (profile.role === "owner") {
          // A competing owner may have committed between this click and the RPC.
          // Refresh silently; the database remains authoritative and stale bids never overwrite it.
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
            if (typeof fresh.auctionStarted === "boolean") setAuctionStarted(fresh.auctionStarted);
            if (Array.isArray(fresh.playerOrderIds)) setPlayerOrderIds(fresh.playerOrderIds);

            // If another team won the race to submit, rebase this click on the
            // latest room snapshot and retry once instead of silently dropping it.
            const isRaceError = /Bid is stale|Another owner placed a bid first/i.test(error.message);
            const samePlayer = fresh.currentPlayerIndex === currentPlayerIndex;
            const roomStillBidding = !fresh.lotResult && fresh.auctionStarted;
            const notAlreadyLeading = fresh.bidTeam !== profile.franchise;
            if (isRaceError && samePlayer && roomStillBidding && notAlreadyLeading) {
              const rebasedBid = fresh.bidTeam ? getNextBid(Number(fresh.currentBid)) : Number(fresh.currentBid);
              const rebasedState = { ...fresh, currentBid: rebasedBid, bidTeam: profile.franchise };
              const retry = await supabase.rpc("sync_auction_room_state", { p_state: rebasedState });
              if (!retry.error && retry.data) {
                if (Number.isFinite(retry.data.currentBid)) setCurrentBid(Number(retry.data.currentBid));
                if (typeof retry.data.bidTeam === "string") setBidTeam(retry.data.bidTeam);
                if (retry.data.bidTimer) setBidTimer(retry.data.bidTimer);
                setSyncMessage("Bid accepted · Shared auction room connected");
              } else {
                // A further concurrent click may have arrived; refresh to show the
                // committed leading bid and avoid a popup or stale local price.
                const { data: latestRoom } = await supabase.from("auction_room_state").select("state").eq("room_id", "main").maybeSingle();
                const latest = latestRoom?.state;
                if (latest && Number.isFinite(latest.currentBid)) setCurrentBid(Number(latest.currentBid));
                if (latest && typeof latest.bidTeam === "string") setBidTeam(latest.bidTeam);
                if (latest?.bidTimer) setBidTimer(latest.bidTimer);
              }
            }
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
  }, [roomReady, session, profile, teamSetup, currentPlayerIndex, currentBid, bidTeam, purchases, unsoldPlayers, bidTimer, auctionStarted, playerOrderIds, lotResult, unsoldAuctionStarted, finalUnsoldAuctionPlayers]);

  const auctionPlayers = useMemo(() => {
    if (unsoldAuctionStarted) return finalUnsoldAuctionPlayers.map((entry) => players.find((player) => String(player.id) === String(entry.playerId))).filter(Boolean);
    return playerOrderIds.length === players.length ? playerOrderIds.map((id) => players.find((player) => player.id === id)).filter(Boolean) : players;
  }, [unsoldAuctionStarted, finalUnsoldAuctionPlayers, playerOrderIds, players]);
  // Keep auction state persistent when the Host refreshes.

  const currentPlayer = auctionPlayers[currentPlayerIndex];
  const auctionComplete = auctionStarted && currentPlayerIndex >= auctionPlayers.length;
  const unsoldAuctionComplete = unsoldAuctionStarted && auctionComplete;

  useEffect(() => {
    if (unsoldAuctionComplete) setActiveTab("teams");
  }, [unsoldAuctionComplete]);

  const currentSetPlayersRemaining = currentPlayer ? auctionPlayers.slice(currentPlayerIndex + 1).filter((player) => player.set_code === currentPlayer.set_code) : [];

  useEffect(() => {
    const interval = window.setInterval(() => setTimerNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, []);

  const timerRemaining = bidTimer.running && bidTimer.deadlineMs
    ? Math.max(0, Math.ceil((bidTimer.deadlineMs - timerNow) / 1000))
    : Math.max(0, Number(bidTimer.remainingSeconds || 0));

  useEffect(() => {
    if (auctionStarted && bidTimer.running && timerRemaining >= 1 && timerRemaining <= 3 && lastTickSecondRef.current !== timerRemaining) {
      lastTickSecondRef.current = timerRemaining;
      playBombTick();
    }
    if (timerRemaining > 3 || !bidTimer.running) lastTickSecondRef.current = null;
    if (auctionStarted && bidTimer.running && bidTimer.deadlineMs && timerNow >= bidTimer.deadlineMs) {
      setBidTimer((previous) => ({ ...previous, remainingSeconds: 0, deadlineMs: null, running: false }));
    }
  }, [timerNow, auctionStarted, bidTimer.running, bidTimer.deadlineMs, timerRemaining]);

  // Host controls timer duration and can pause/resume the live countdown.
  function updateTimerDuration(value) {
    const seconds = [5, 10, 15, 20].includes(Number(value)) ? Number(value) : 10;
    setBidTimer((previous) => ({
      ...previous,
      durationSeconds: seconds,
      remainingSeconds: seconds,
      deadlineMs: previous.running ? Date.now() + seconds * 1000 : null
    }));
  }

  function restartBidTimer() {
    const seconds = [5, 10, 15, 20].includes(Number(bidTimer.durationSeconds)) ? Number(bidTimer.durationSeconds) : 10;
    setBidTimer((previous) => ({ ...previous, remainingSeconds: seconds, deadlineMs: Date.now() + seconds * 1000, running: true, paused: false }));
  }

  async function resetAuction() {
    if (profile?.role !== "host") return;
    const confirmed = window.confirm("Start a new auction? This clears all purchases, unsold players, bids and auction progress, and restores the original purse and slot values for every team. Team ownership selections will be kept.");
    if (!confirmed) return;
    setAuthBusy(true);
    const { error: resetError } = await supabase.rpc("reset_auction_room");
    setAuthBusy(false);
    if (resetError) { setSyncMessage("Auction reset failed: " + resetError.message); window.alert("Auction reset failed. Apply the updated Supabase SQL first. " + resetError.message); return; }
    setProfile((previous) => previous ? { ...previous, franchise: null } : previous);
    resolvedPlayerIndex.current = -1;
    lastSyncedJson.current = "";
    setTeamSetup(INITIAL_TEAM_SETUP);
    setCurrentPlayerIndex(0);
    setCurrentBid(getOpeningBid(players[0]?.reserve_price_lakh || 0));
    setBidTeam("");
    setPurchases([]);
    setUnsoldPlayers([]);
    setUnsoldSelectionIds([]);
    setUnsoldSelections([]);
    setUnsoldAuctionStarted(false);
    setFinalUnsoldAuctionPlayers([]);
    setUnsoldSelectionMessage("");

    setLotResult(null);
    setPlayerOrderIds([]);
    setAuctionStarted(false);
    setBidTimer({ durationSeconds: 10, remainingSeconds: 10, deadlineMs: null, running: false, paused: false });
    setActiveTab("live");
    setSyncMessage("New auction reset; waiting for Host to start");
  }


  async function submitUnsoldSelection() {
    if (!["owner", "host"].includes(profile?.role) || (profile.role === "owner" && !profile.franchise) || unsoldSelectionBusy) return;
    setUnsoldSelectionBusy(true);
    setUnsoldSelectionMessage("");
    const { data, error } = await supabase.rpc("submit_unsold_selection", { p_player_ids: unsoldSelectionIds });
    setUnsoldSelectionBusy(false);
    if (error) {
      setUnsoldSelectionMessage("Submission failed: " + error.message + ". Apply supabase/unsold_auction.sql in Supabase SQL Editor.");
      return;
    }
    setUnsoldSelectionMessage("Selection submitted for " + (profile.franchise || "Host participant") + " (" + unsoldSelectionIds.length + " players).");
  }

  async function refreshUnsoldSelections() {
    if (profile?.role !== "host") return;
    const { data, error } = await supabase.rpc("get_unsold_selections");
    if (!error && Array.isArray(data)) setUnsoldSelections(data);
    else if (error) setUnsoldSelectionMessage("Host selection view unavailable: " + error.message + ". Apply supabase/unsold_auction.sql.");
  }

  useEffect(() => {
    if (profile?.role !== "host" || !auctionComplete || activeTab !== "unsold" || unsoldAuctionStarted) return;
    refreshUnsoldSelections();
    const interval = window.setInterval(refreshUnsoldSelections, 3000);
    return () => window.clearInterval(interval);
  }, [profile?.role, auctionComplete, activeTab, unsoldAuctionStarted]);

  async function startUnsoldAuctionRound() {
    if (profile?.role !== "host" || unsoldAuctionStarted || unsoldSelectionBusy) return;
    setUnsoldSelectionBusy(true);
    setUnsoldSelectionMessage("");
    const { data, error } = await supabase.rpc("create_unsold_auction_list");
    setUnsoldSelectionBusy(false);
    if (error) {
      setUnsoldSelectionMessage("Final list creation failed: " + error.message + ". Apply supabase/unsold_auction.sql in Supabase SQL Editor.");
      return;
    }
    const finalList = Array.isArray(data) ? data : [];
    if (!finalList.length && !window.confirm("No franchise selected any players. Start the unsold auction round with an empty player list?")) return;
    setFinalUnsoldAuctionPlayers(finalList);
    setPlayerOrderIds(finalList.map((entry) => entry.playerId));
    setCurrentPlayerIndex(0);
    setCurrentBid(getOpeningBid(players.find((player) => String(player.id) === String(finalList[0]?.playerId))?.reserve_price_lakh || 0));
    setBidTeam("");
    setLotResult(null);
    resolvedPlayerIndex.current = -1;
    setUnsoldAuctionStarted(true);
    setUnsoldSelectionMessage("Final list created: " + finalList.length + " unique players. Starting live bidding.");
    if (finalList.length) {
      const seconds = Math.max(1, Number(bidTimer.durationSeconds || 10));
      setBidTimer({ durationSeconds: seconds, remainingSeconds: seconds, deadlineMs: Date.now() + seconds * 1000, running: true, paused: false });
      setActiveTab("live");
    } else {
      setBidTimer((previous) => ({ ...previous, remainingSeconds: 0, deadlineMs: null, running: false, paused: false }));
      setActiveTab("unsold");
    }
  }

  function skipCurrentPlayer() {
    if (profile?.role !== "host" || !auctionStarted || !currentPlayer || lotResult) return;
    // Mark this index resolved so timer-expiry settlement cannot override the skip.
    resolvedPlayerIndex.current = currentPlayerIndex;
    setUnsoldPlayers((previous) => previous.some((player) => player.playerId === currentPlayer.id)
      ? previous
      : [...previous, { playerId: currentPlayer.id, playerName: currentPlayer.player_name, country: currentPlayer.country, reservePriceLakh: currentPlayer.reserve_price_lakh }]);
    setLotResult({ playerName: currentPlayer.player_name, status: "UNSOLD", playerIndex: currentPlayerIndex });
    setBidTimer((previous) => ({ ...previous, remainingSeconds: 0, deadlineMs: null, running: false, paused: false }));
  }

  function skipCurrentSet() {
    if (profile?.role !== "host" || !auctionStarted || !currentPlayer || lotResult) return;
    const setCode = currentPlayer.set_code; let setEndIndex = currentPlayerIndex;
    while (setEndIndex + 1 < auctionPlayers.length && auctionPlayers[setEndIndex + 1].set_code === setCode) setEndIndex += 1;
    const skipped = auctionPlayers.slice(currentPlayerIndex, setEndIndex + 1);
    setUnsoldPlayers((previous) => { const ids = new Set(previous.map((player) => player.playerId)); return [...previous, ...skipped.filter((player) => !ids.has(player.id)).map((player) => ({ playerId: player.id, playerName: player.player_name, country: player.country, reservePriceLakh: player.reserve_price_lakh }))]; });
    setLotResult(null); setBidTeam(""); setShowSetQueue(false); resolvedPlayerIndex.current = setEndIndex;
    const nextIndex = setEndIndex + 1;
    if (nextIndex < auctionPlayers.length) { setCurrentPlayerIndex(nextIndex); setCurrentBid(getOpeningBid(auctionPlayers[nextIndex].reserve_price_lakh)); const seconds = Math.max(1, Number(bidTimer.durationSeconds || 10)); setBidTimer({ durationSeconds: seconds, remainingSeconds: seconds, deadlineMs: Date.now() + seconds * 1000, running: true, paused: false }); }
    else { setCurrentPlayerIndex(auctionPlayers.length); setActiveTab("unsold"); setBidTimer((previous) => ({ ...previous, remainingSeconds: 0, deadlineMs: null, running: false, paused: false })); }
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
    const resultSoundKey = currentPlayer.id || currentPlayerIndex;
    if (lastResolvedSoundRef.current !== resultSoundKey) {
      lastResolvedSoundRef.current = resultSoundKey;
      if (hasBid) playSoldCelebration(); else playUnsoldHorn();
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
      } else { setCurrentPlayerIndex(auctionPlayers.length); setBidTimer((previous) => ({ ...previous, remainingSeconds: 0, deadlineMs: null, running: false, paused: false })); }
    }, 3000);
    return () => window.clearTimeout(timeout);
  }, [profile, auctionStarted, lotResult, currentPlayerIndex, auctionPlayers, bidTimer.durationSeconds]);

  async function handleAuth(mode) {
    setAuthBusy(true);
    setAuthMessage("");
    const name = displayName.trim();
    if (!name) { setAuthBusy(false); setAuthMessage("Enter the username you want displayed during the auction."); return; }
    const result = mode === "signin"
      ? await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword })
      : await supabase.auth.signUp({ email: authEmail.trim(), password: authPassword, options: { data: { display_name: name, name } } });
    if (result.error) { setAuthBusy(false); setAuthMessage(result.error.message); return; }
    if (result.data.user && result.data.session) {
      const { error: metadataError } = await supabase.auth.updateUser({ data: { display_name: name, name } });
      if (metadataError) { setAuthBusy(false); setAuthMessage("Signed in, but username could not be saved: " + metadataError.message); return; }
    }
    setAuthBusy(false);
    if (mode === "signup" && !result.data.session) setAuthMessage("Account created. Check your email to confirm the account before signing in.");
    else setAuthMessage(mode === "signin" ? "Signed in successfully as " + name + "." : "Account created successfully.");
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

  async function handleClaimTeam(selectedTeam = claimTeam) {
    setAuthBusy(true);
    setAuthMessage("");
    const { data, error } = await supabase.rpc("claim_franchise", { p_franchise: selectedTeam });
    setAuthBusy(false);
    if (error) setAuthMessage(error.message);
    else {
      setProfile(data);
      setClaimTeam(data?.franchise || "CSK");
      setActiveTab("live");
      setAuthMessage(selectedTeam ? ("Franchise claimed: " + selectedTeam) : "Team released. You are now spectating.");
      const { data: owners } = await supabase.rpc("get_franchise_owners");
      if (owners) setFranchiseOwners(owners);
    }
  }

  async function removeFranchiseOwner(userId, team) {
    if (profile?.role !== "host") return;
    const confirmed = window.confirm("Remove " + (franchiseOwners.find((entry) => entry.user_id === userId)?.owner_name || "this owner") + " from " + team + "? They will be able to select another available team.");
    if (!confirmed) return;
    setAuthBusy(true);
    const { error } = await supabase.rpc("remove_franchise_owner", { p_user_id: userId });
    setAuthBusy(false);
    if (error) { setAuthMessage("Could not remove owner: " + error.message); return; }
    setAuthMessage("Owner removed from " + team + ".");
    const { data } = await supabase.rpc("get_franchise_owners");
    if (data) setFranchiseOwners(data);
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
    return Number(setup.purse) >= Number(currentBid) / 100 && squadUsed < MAX_SQUAD_SIZE && (!isOverseas || overseasUsed < MAX_OVERSEAS_SLOTS);
  }

  function handleNextBid() {
    const team = profile.franchise;
    // The currently leading franchise cannot raise its own bid.
    if (bidTeam && bidTeam === team) {
      // Ignore repeat clicks from the current leading bidder without interrupting the user.
      return;
    }
    if (!canTeamBid(team)) {
      window.alert(team + " cannot bid for this player because its squad or overseas limit is full.");
      return;
    }
    playBidSound();
    setBidTeam(team);
    setCurrentBid((previousBid) => bidTeam ? getNextBid(previousBid) : previousBid);
    ownerBidRequestCount.current += 1;
    restartBidTimer();
  }



  if (loading) return <div className="app shell"><div className="loadingCard">Loading auction players…</div></div>;
  if (error) return <div className="app shell"><div className="errorCard"><h2>Error loading players</h2><p>{error}</p></div></div>;
  if (!currentPlayer && !auctionComplete) return <div className="app"><div className="shell"><header className="appHeader"><div className="brand">IPL <span>MOCK AUCTION</span> 2027</div><div className="sub">THE AUCTION ROOM <span className="headerDot">●</span> LIVE MANAGEMENT CONSOLE</div></header><section className="panel"><h2>Unable to load the current auction player</h2><p className="muted">The auction state may be stuck. The Host can reset the auction room and return to the beginning.</p>{session && profile?.role === "host" && <button className="danger resetAuctionButton" disabled={authBusy} onClick={resetAuction}>↻ RESET EVERYTHING & RETURN TO START</button>}</section></div></div>;

  return (
    <div className="app">
      <div className="shell">
        <header className="appHeader">
          <div className="brand">IPL <span>MOCK AUCTION</span> 2027</div>
          <div className="sub">THE AUCTION ROOM <span className="headerDot">●</span> LIVE MANAGEMENT CONSOLE</div>
          <div className="headerMeta"><span className="liveIndicator"></span> AUCTION CONTROL <span className="metaDivider">/</span> {players.length} PLAYERS DATABASE</div>
          {session && profile?.role === "host" && <div className="headerMeta"><button className="danger resetAuctionButton" disabled={authBusy} onClick={resetAuction}>↻ RESET EVERYTHING & RETURN TO START</button></div>}
        </header>


        {!session ? (
          <section className="panel authPanel">
            <p className="eyebrow">SECURE AUCTION ACCESS</p><h1>Sign in to the Auction Room</h1>
            <p className="muted">Use your email and password. New franchise owners can create an account here, or join as a guest with a display name.</p>
            <div className="authFields"><label>Auction username<input type="text" maxLength="32" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Name shown to other owners" autoComplete="nickname" /></label><label>Email<input type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></label><label>Password<input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="Password" autoComplete="current-password" /></label></div>
            <div className="auctionButtons"><button className="primary" disabled={authBusy || !authEmail || !authPassword || !displayName.trim()} onClick={() => handleAuth("signin")}>Sign In</button><button className="secondary" disabled={authBusy || !authEmail || !authPassword || !displayName.trim()} onClick={() => handleAuth("signup")}>Create Account</button></div>
            <div className="forgotPasswordRow"><button className="secondary forgotPasswordButton" disabled={authBusy || !authEmail.trim()} onClick={handlePasswordReset}>Forgot Password?</button></div>
            <div className="guestSignIn"><label>Guest display name<input type="text" maxLength="32" value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Enter the name you want others to see" /></label><button className="secondary" disabled={authBusy || !guestName.trim()} onClick={handleGuestSignIn}>Join as Guest</button></div>
            {authMessage && <p className="authMessage">{authMessage}</p>}
          </section>
        ) : auctionStarted ? (
          <section className="authBar"><span>Signed in as <strong>{session.user.user_metadata?.display_name || session.user.email || "Guest"}</strong> · Role: <strong>{profile?.role || "player"}</strong>{profile?.franchise ? " · Franchise: " + profile.franchise : ""}</span><button className="secondary" onClick={handleSignOut}>Sign Out</button>
            {profile && <div className="claimFranchise"><label>{profile.franchise ? "Switch franchise" : "Choose your franchise"}<select value={claimTeam} onChange={(e) => setClaimTeam(e.target.value)}>{TEAMS.map((team) => { const occupied = franchiseOwners.find((entry) => entry.franchise === team); return <option key={team} value={team} disabled={Boolean(occupied && occupied.franchise !== profile?.franchise)}>{team}{occupied ? " — Picked by " + occupied.owner_name : " — Available"}{team === profile.franchise ? " — Your team" : ""}</option>; })}</select></label><button className="primary" disabled={authBusy || claimTeam === profile.franchise} onClick={() => handleClaimTeam(claimTeam)}>{profile.franchise ? "Switch Team" : "Claim Franchise"}</button>{profile.franchise && <button className="danger" disabled={authBusy} onClick={() => handleClaimTeam(null)}>Deselect Team / Spectate</button>}</div>}
            {authMessage && <span className="authMessage">{authMessage}</span>}
          </section>
        ) : null}

        {session && profile?.role === "host" && franchiseOwners.some((entry) => entry.role === "owner" && entry.franchise) && <section className="panel hostOwnerTools"><div className="sectionHead"><div><p className="eyebrow">HOST CONTROLS</p><h2>Remove Owners from Teams</h2><p className="muted">Release a selected franchise owner so that team becomes available again.</p></div></div><div className="hostOwnerToolsList">{franchiseOwners.filter((entry) => entry.role === "owner" && entry.franchise).map((entry) => <div className="hostOwnerToolRow" key={entry.user_id}><strong>{entry.franchise}</strong><span>{entry.owner_name}</span><button className="danger" disabled={authBusy} onClick={() => removeFranchiseOwner(entry.user_id, entry.franchise)}>Remove Owner</button></div>)}</div></section>}

        {session && !auctionStarted && profile && (
          <section className="panel teamSelectionLanding">
            <div className="sectionHead"><div><p className="eyebrow">AUCTION LOBBY</p><h1>Select Your Franchise</h1><p className="muted">Choose an available team to participate as its owner. The Host may also spectate without claiming a team.</p></div><div className="pill">{franchiseOwners.length} / 10 CLAIMED</div></div>
            <div className="selectionTeamGrid">
              {TEAMS.map((team) => {
                const owner = franchiseOwners.find((entry) => entry.franchise === team);
                const available = !owner || owner.franchise === profile.franchise;
                const setup = teamSetup[team] || INITIAL_TEAM_SETUP[team];
                const selected = profile.franchise === team;
                const teamPurchases = purchases.filter((purchase) => purchase.team === team);
                const squadUsed = MAX_SQUAD_SIZE - Number(setup.squadSlots || 0) + teamPurchases.length;
                const overseasUsed = MAX_OVERSEAS_SLOTS - Number(setup.osSlots || 0) + teamPurchases.filter((purchase) => !String(purchase.country || "").toLowerCase().includes("india")).length;
                return <article key={team} className={selected ? "selectionTeamCard selected" : "selectionTeamCard"} style={{ "--team-color": TEAM_COLORS[team] }}>
                  <div className="selectionTeamIdentity"><span className="teamBadge selectionLogo">{team}</span><div><h3>{team}</h3><small>{owner ? (selected ? "Your franchise" : "Selected by " + owner.owner_name) : "Available to claim"}</small></div><span className={owner ? "ownerBoardStatus selected" : "ownerBoardStatus"}>{owner ? "CLAIMED" : "OPEN"}</span></div>
                  <div className="selectionTeamMetrics"><div><small>PURSE LEFT</small><strong>₹{Number(setup.purse).toFixed(2)} Cr</strong></div><div><small>SQUAD SLOTS</small><strong>{setup.squadSlots} / 25</strong></div><div><small>OVERSEAS SLOTS</small><strong>{setup.osSlots} / 8</strong></div></div>
                  {(available || selected) && <button className={selected ? "secondary" : "primary"} disabled={authBusy} onClick={() => { setClaimTeam(team); handleClaimTeam(selected ? null : team); }}>{selected ? "Deselect " + team : "Select " + team}</button>}
                  {profile.role === "host" && owner && owner.role !== "host" && <button className="danger ownerRemoveButton" disabled={authBusy} onClick={() => removeFranchiseOwner(owner.user_id, team)}>Remove Owner</button>}
                </article>;
              })}
            </div>
            <div className="selectionLobbyFooter">
              <p>{profile.role === "host" ? (profile.franchise ? "You can participate as your selected franchise, or switch to spectating by leaving your team unclaimed." : "You are the Host and can spectate, or claim an available franchise to bid.") : (profile.franchise ? "Your franchise is selected. Waiting for the Host to start the auction." : "Choose an available franchise to join the auction as an owner.")}</p>
              {profile.role === "host" && <button className="primary startAuctionButton" disabled={authBusy || !roomReady} onClick={() => { const grouped = []; for (const player of players) { const last = grouped[grouped.length - 1]; if (!last || last.set_code !== player.set_code) grouped.push({ set_code: player.set_code, players: [player] }); else last.players.push(player); } const shuffled = grouped.flatMap((group) => { const list = [...group.players]; for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; }); setPlayerOrderIds(shuffled.map((player) => player.id)); setCurrentPlayerIndex(0); setCurrentBid(getOpeningBid(shuffled[0]?.reserve_price_lakh || 0)); setBidTeam(""); setLotResult(null); resolvedPlayerIndex.current = -1; setAuctionStarted(true); restartBidTimer(); }}>▶ Start Auction</button>}
            </div>
          </section>
        )}

        {session && auctionStarted && (
          <section className="franchiseOwnerBoard">
            <div className="ownerBoardHead"><div><p className="eyebrow">FRANCHISE SELECTION</p><h2>Team Owners</h2></div><span>{franchiseOwners.length} / 10 selected</span></div>
            <div className="ownerBoardGrid">
              {TEAMS.map((team) => {
                const owner = franchiseOwners.find((entry) => entry.franchise === team);
                return <div key={team} className="ownerBoardItem" style={{ "--team-color": TEAM_COLORS[team] }}><span className="teamBadge">{team}</span><div><strong>{team}</strong><small>{owner ? "Picked by " + owner.owner_name : "Available"}</small></div><span className={owner ? "ownerBoardStatus selected" : "ownerBoardStatus"}>{owner ? "SELECTED" : "OPEN"}</span>{profile?.role === "host" && owner && owner.role !== "host" && <button className="danger ownerRemoveButton" disabled={authBusy} onClick={() => removeFranchiseOwner(owner.user_id, team)}>Remove</button>}</div>;
              })}
            </div>
          </section>
        )}

        {session && auctionStarted && (
        <nav className="mainNav">
          {unsoldAuctionComplete ? (
            <button className={activeTab === "teams" ? "active" : ""} onClick={() => setActiveTab("teams")}><span>03</span> Team Overview</button>
          ) : (
            <>
              <button className={activeTab === "live" ? "active" : ""} onClick={() => setActiveTab("live")}><span>02</span> Live Auction</button>
              <button className={activeTab === "teams" ? "active" : ""} onClick={() => setActiveTab("teams")}><span>03</span> Team Overview</button>
              <button className={activeTab === "unsold" ? "active" : ""} onClick={() => setActiveTab("unsold")}><span>04</span> Unsold Players</button>
              {unsoldAuctionComplete && <button className={activeTab === "season" ? "active" : ""} onClick={() => setActiveTab("season")}><span>05</span> Season Simulator</button>}
            </>
          )}
        </nav>)}

        {session && auctionStarted && activeTab === "live" && profile && (
          <main>
            {auctionComplete ? <section className="panel livePanel"><p className="eyebrow">MAIN AUCTION COMPLETE</p><h1>All {players.length} Players Have Been Auctioned</h1><p className="muted">The main auction has finished. Review the unsold list and proceed with the unsold auction round.</p><div className="auctionButtons"><button className="primary" onClick={() => setActiveTab("unsold")}>View Unsold Auction Round · {unsoldPlayers.length} Players</button><button className="secondary" onClick={() => setActiveTab("teams")}>Team Overview</button></div></section> : currentPlayer && (
            <section className="panel livePanel">
              <div className="sectionHead"><div><p className="eyebrow">LIVE PLAYER NOMINATION</p><h1>On the Auction Block</h1><p className="muted">Player {currentPlayerIndex + 1} of {players.length} · Set {currentPlayer.set_code}</p></div><div className="pill livePill"><span className="liveIndicator"></span> LIVE BIDDING</div></div>
              <div className="playerCard" style={{ "--team-color": TEAM_COLORS[bidTeam] }}><div className="playerPhoto">{(currentPlayer.player_name || "PL").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}</div><div className="playerInfo"><span className="playerTag">{currentPlayer.specialization || "PLAYER"} · {currentPlayer.country || "COUNTRY"}</span><h2>{currentPlayer.player_name}</h2><p>{currentPlayer.country} <span className="bulletSep">•</span> {currentPlayer.specialization} <span className="bulletSep">•</span> Age {currentPlayer.age || "—"}</p><div className="basePrice">BASE PRICE <strong>{formatBid(currentPlayer.reserve_price_lakh)}</strong></div></div></div>
              <div className="bidTimerPanel"><div className="bidTimerHeader"><span className="bidLabel">BIDDING TIMER</span><strong className={timerRemaining <= 10 ? "timerUrgent" : ""}>{String(Math.floor(timerRemaining / 60)).padStart(2, "0")}:{String(timerRemaining % 60).padStart(2, "0")}</strong><span className="timerState">{bidTimer.running ? (timerRemaining === 0 ? "TIME UP" : "RUNNING") : "PAUSED"}</span></div><div className="bidTimerControls">{profile.role === "host" && <><div className="timerPresetGroup" aria-label="Choose auction timer duration">{[5, 10, 15, 20].map((seconds) => <button key={seconds} type="button" className={Number(bidTimer.durationSeconds) === seconds ? "timerPreset active" : "timerPreset"} onClick={() => updateTimerDuration(seconds)} aria-pressed={Number(bidTimer.durationSeconds) === seconds}>{seconds}s</button>)}</div><button className="secondary" onClick={toggleAuctionPause} disabled={!auctionStarted || (!bidTimer.running && !bidTimer.paused)}>{bidTimer.paused ? "▶ Resume Auction" : "Ⅱ Pause Auction"}</button><button className="secondary" onClick={skipCurrentPlayer} disabled={Boolean(lotResult)}>⏭ Skip Player</button><button className="danger" onClick={skipCurrentSet} disabled={Boolean(lotResult)}>⏭ Skip Entire Set</button><button className="danger resetAuctionButton" onClick={resetAuction}>↻ New Auction / Reset</button></>}</div><div className="auctionFootnote">{profile.role === "host" ? "Timer runs for each player and resets after every valid bid. Expiry settles the lot automatically." : "Countdown refreshes with every valid bid."}</div></div>
              <div className="bidBox"><div className="bidLabel">{bidTeam ? "CURRENT BID" : "BASE PRICE / OPENING BID"}</div><div className="amount">{formatBid(currentBid)}</div>{bidTeam ? <><div className="bidBy">Leading franchise</div><div className="bidTeamSelect" style={{ "--team-color": TEAM_COLORS[bidTeam] }}><span className="teamBadge">{bidTeam}</span><span className="leadingFranchise">{bidTeam}</span></div></> : <div className="bidBy">No bids yet</div>}</div>
              {lotResult && <div className={lotResult.status === "SOLD" ? "lotResultBanner lotSold" : "lotResultBanner lotUnsold"}><strong>{lotResult.status === "SOLD" ? "SOLD!" : "UNSOLD"}</strong><span>{lotResult.playerName}{lotResult.status === "SOLD" ? " — " + lotResult.team + " wins at " + formatBid(lotResult.amountLakh) : " — no bids received"}</span><small>Next player in 3 seconds…</small></div>}
              <div className="auctionButtons">{Boolean(profile.franchise) && <button className="primary bidButton" onClick={handleNextBid} disabled={!canTeamBid(profile.franchise) || !bidTimer.running || Boolean(lotResult)}>＋ Place Bid · {profile.franchise}</button>}<button className="secondary" onClick={() => setShowSetQueue((previous) => !previous)}>{showSetQueue ? "Hide" : "Show"} Remaining Players in Set {currentPlayer.set_code} · {currentSetPlayersRemaining.length}</button></div>
              {showSetQueue && <section className="unsoldPlayersPanel setQueuePanel"><h3>Yet to Come · Set {currentPlayer.set_code}</h3>{currentSetPlayersRemaining.length === 0 ? <p className="unsoldEmpty">No more players remain in this set.</p> : <div className="unsoldPlayersList">{currentSetPlayersRemaining.map((player) => <div className="unsoldPlayerRow" key={player.id}><div><strong>{player.player_name}</strong><small>{player.country || "Country unavailable"} · {player.specialization || "Player"} · Base price {formatBid(player.reserve_price_lakh)}</small></div><span>UP NEXT</span></div>)}</div>}</section>}
              <div className="auctionFootnote">{syncMessage}</div>
            </section>)}
          </main>
        )}

        
        {session && auctionStarted && activeTab === "unsold" && auctionComplete && !unsoldAuctionStarted && (
          <main>
            <section className="panel unsoldSelectionPanel">
              <div className="sectionHead"><div><p className="eyebrow">UNSOLD AUCTION ROUND</p><h1>Team Player Selection</h1><p className="muted">Each franchise may select up to 10 players from the unsold list. Participation is optional; teams can submit zero players.</p></div><div className="pill">{unsoldPlayers.length} AVAILABLE</div></div>
              {(["owner", "host"].includes(profile?.role)) && (
                <div className="unsoldOwnerSelection">
                  <h3>{profile.franchise || "HOST PARTICIPANT"} · Choose up to 10 players</h3>
                  <div className="unsoldPlayersList">
                    {unsoldPlayers.map((player) => {
                      const id = String(player.playerId);
                      const checked = unsoldSelectionIds.includes(id);
                      return <label className="unsoldPlayerRow unsoldSelectRow" key={id}>
                        <div><strong>{player.playerName}</strong><small>{player.country || "Country unavailable"} · Base price {formatBid(player.reservePriceLakh)}</small></div>
                        <input type="checkbox" checked={checked} disabled={!checked && unsoldSelectionIds.length >= 10 || unsoldSelectionBusy} onChange={(event) => setUnsoldSelectionIds((previous) => event.target.checked ? [...previous, id] : previous.filter((item) => item !== id))}/>
                      </label>;
                    })}
                  </div>
                  <p className="muted">{unsoldSelectionIds.length}/10 selected. You may leave the selection empty to skip this round.</p>
                  <button className="primary" disabled={unsoldSelectionBusy} onClick={submitUnsoldSelection}>{unsoldSelectionBusy ? "Submitting…" : "Submit " + unsoldSelectionIds.length + " Selections"}</button>
                </div>
              )}
              {profile?.role === "host" && (
                <div className="unsoldHostSelection">
                  <h3>Franchise submissions · {unsoldSelections.length}</h3>
                  {unsoldSelections.length ? <div className="unsoldPlayersList">{unsoldSelections.map((entry) => <div className="unsoldPlayerRow" key={entry.franchise}><div><strong>{entry.franchise}</strong><small>{Array.isArray(entry.selected_player_ids) ? entry.selected_player_ids.length : 0} players submitted</small></div><span>SUBMITTED</span></div>)}</div> : <p className="unsoldEmpty">No submissions yet. Owners may submit their selections or opt out.</p>}
                  <button className="primary" disabled={unsoldSelectionBusy} onClick={startUnsoldAuctionRound}>▶ Start Unsold Auction</button>
                </div>
              )}
              {unsoldSelectionMessage && <p className="auctionFootnote">{unsoldSelectionMessage}</p>}
            </section>
          </main>
        )}
        {session && auctionStarted && activeTab === "unsold" && auctionComplete && unsoldAuctionStarted && (
          <main><section className="panel"><div className="sectionHead"><div><p className="eyebrow">FINAL UNSOLD AUCTION LIST</p><h1>Unsold Auction Players</h1><p className="muted">Host created list with duplicate player IDs removed.</p></div><div className="pill">{finalUnsoldAuctionPlayers.length} PLAYERS</div></div>
          {finalUnsoldAuctionPlayers.length ? <div className="unsoldPlayersList">{finalUnsoldAuctionPlayers.map((player) => <div className="unsoldPlayerRow" key={player.playerId}><div><strong>{player.playerName}</strong><small>{player.country || "Country unavailable"} · Base price {formatBid(player.reservePriceLakh)}</small></div><span>READY</span></div>)}</div> : <p className="unsoldEmpty">No players were selected for this round.</p>}
          </section></main>
        )}
{session && auctionStarted && activeTab === "unsold" && (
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


        {session && auctionStarted && activeTab === "season" && unsoldAuctionComplete && (
          <main>
            <section className="panel">
              <div className="sectionHead"><div><p className="eyebrow">POST-AUCTION PHASE</p><h1>IPL Season Simulator</h1><p className="muted">Build two preferred playing XIs for every franchise. Each XI permits at most four overseas players and an Impact Player outside the starting XI.</p></div><div className="pill">10 FRANCHISES</div></div>
              {!seasonUnlocked && profile?.role !== "host" && <p className="muted">The Host will open season setup after squads are confirmed.</p>}
              {profile?.role === "host" && !seasonUnlocked && <button className="primary" onClick={() => setSeasonUnlocked(true)}>Open Playing XI Setup</button>}
              {seasonUnlocked && <div className="seasonSetupGrid">
                {TEAMS.map((team) => {
                  const squad=[...purchases.filter((p)=>p.team===team).map((p)=>({id:p.playerId,name:p.playerName,country:p.country,role:p.specialization,rating:p.rating}))];
                  const config=seasonLineups[team] || { battingFirst:{xi:[],impactPlayerId:""}, bowlingFirst:{xi:[],impactPlayerId:""} };
                  const updateXI=(phase,ids)=>setSeasonLineups(prev=>({...prev,[team]:{...(prev[team]||config),[phase]:{...(prev[team]?.[phase]||config[phase]),xi:squad.filter(p=>ids.includes(String(p.id)))}}}));
                  const updateImpact=(phase,id)=>setSeasonLineups(prev=>({...prev,[team]:{...(prev[team]||config),[phase]:{...(prev[team]?.[phase]||config[phase]),impactPlayerId:id}}}));
                  const renderPhase=(phase,label)=> <div className="seasonPhase"><h3>{label}</h3><p className="muted">Choose 11 starters and one optional Impact Player.</p><div className="seasonPlayerChoices">{squad.map(p=><label key={p.id}><input type="checkbox" checked={(config[phase].xi||[]).some(x=>String(x.id)===String(p.id))} onChange={e=>{const ids=(config[phase].xi||[]).map(x=>String(x.id));updateXI(phase,e.target.checked?[...ids,String(p.id)]:ids.filter(id=>id!==String(p.id)));}}/><span>{p.name} · {p.country||"Country unavailable"}</span></label>)}</div><select value={config[phase].impactPlayerId||""} onChange={e=>updateImpact(phase,e.target.value)}><option value="">No Impact Player selected</option>{squad.filter(p=>!(config[phase].xi||[]).some(x=>String(x.id)===String(p.id))).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><small>{(config[phase].xi||[]).length}/11 selected · {(config[phase].xi||[]).filter(p=>!String(p.country||"").toLowerCase().includes("india")).length}/4 overseas</small></div>;
                  return <article className="teamCard seasonTeamCard" key={team}><div className="teamCardHead"><span className="teamBadge">{team}</span><h3>{team}</h3></div>{renderPhase("battingFirst","Batting First XI")}{renderPhase("bowlingFirst","Bowling First XI")}</article>;
                })}
              </div>}
              {profile?.role === "host" && seasonUnlocked && <button className="primary" onClick={async()=>{const payload={};for(const team of TEAMS){const purchasesForTeam=purchases.filter(p=>p.team===team).map(p=>({id:p.playerId,name:p.playerName,country:p.country,role:p.specialization,rating:p.rating}));payload[team]={squad:purchasesForTeam,lineup:seasonLineups[team]};}const validation=TEAMS.flatMap(team=>{const x=seasonLineups[team];if(!x)return [team+": submit both XIs"];return ["battingFirst","bowlingFirst"].flatMap(phase=>{const xi=x[phase]?.xi||[];const errs=[];if(xi.length!==11)errs.push(phase+" must have 11 players");if(xi.filter(p=>!String(p.country||"").toLowerCase().includes("india")).length>4)errs.push(phase+" has more than 4 overseas");return errs.map(e=>team+": "+e);});});if(validation.length){window.alert(validation.join("\n"));return;}const {simulateSeason}=await import("./seasonSimulator");const lineups=Object.fromEntries(TEAMS.map(t=>[t,{battingFirst:seasonLineups[t].battingFirst,bowlingFirst:seasonLineups[t].bowlingFirst}]));const squads=Object.fromEntries(TEAMS.map(t=>[t,payload[t].squad]));setSeasonResult(simulateSeason({squads,lineups,seed:Date.now(),season:"IPL Mega Auction Season"}));setActiveTab("results");}}>Lock All XIs & Simulate Season</button>}
            </section>
          </main>
        )}
        {session && auctionStarted && activeTab === "results" && seasonResult && (
          <main><section className="panel"><p className="eyebrow">SEASON COMPLETE</p><h1>{seasonResult.champion} are Champions!</h1><p className="muted">Seed {seasonResult.seed} · {seasonResult.matches.length} league matches simulated.</p><h2>Points Table</h2><div className="teamGrid">{seasonResult.table.map((team,i)=><article className="teamCard" key={team.id}><h3>{i+1}. {team.id}</h3><div className="teamMetrics"><div className="teamMetric"><span>POINTS</span><strong>{team.points}</strong></div><div className="teamMetric"><span>WON</span><strong>{team.won}</strong></div><div className="teamMetric"><span>NRR</span><strong>{team.nrr.toFixed(3)}</strong></div></div></article>)}</div><h2>Playoffs</h2><p>Qualifier 1: {seasonResult.playoffs.q1.teams.join(" vs ")} · Winner {seasonResult.playoffs.q1.winner}</p><p>Eliminator: {seasonResult.playoffs.eliminator.teams.join(" vs ")} · Winner {seasonResult.playoffs.eliminator.winner}</p><p>Qualifier 2: {seasonResult.playoffs.qualifier2.teams.join(" vs ")} · Winner {seasonResult.playoffs.qualifier2.winner}</p><p>Final: {seasonResult.playoffs.final.teams.join(" vs ")} · Champion {seasonResult.champion}</p></section></main>
        )}
        {session && auctionStarted && activeTab === "teams" && (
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
                      {(() => {
                        const initialSquad = [];
                        const combinedSquad = [
                          ...initialSquad,
                          ...teamPurchases.map((purchase) => ({
                            playerName: purchase.playerName,
                            valueLakh: purchase.amountLakh,
                            country: purchase.country,
                            playerId: purchase.playerId,
                            isAuctionBuy: true
                          }))
                        ];
                        return <details className="teamPurchasesDropdown">
                          <summary><span>Team Squad</span><span className="purchaseCount">{combinedSquad.length}</span><span className="summaryChevron">⌄</span></summary>
                          <div className="teamPurchasesList">
                            {combinedSquad.length === 0
                              ? <div className="emptyPurchases"><span className="emptyPurchaseIcon">＋</span><p>Squad not added yet</p><small>Squad players and auction buys will appear here</small></div>
                              : combinedSquad.map((player, index) => {
                                const isIndian = String(player.country || "").toLowerCase().includes("india");
                                return <div className="teamPurchaseRow" key={player.playerId || player.playerName + "-" + index}>
                                  <div className="purchasePlayerInfo">
                                    <strong>{player.playerName}</strong>
                                    <span className={isIndian ? "playerNationality indian" : "playerNationality overseas"}>{isIndian ? "INDIAN" : "OVERSEAS"}</span>
                                    {player.isAuctionBuy && <span className="auctionBuyTag">AUCTION BUY</span>}
                                  </div>
                                  <div className="purchasePrice"><small>{player.isAuctionBuy ? "WINNING BID" : "SQUAD VALUE"}</small><strong>{formatBid(player.valueLakh)}</strong></div>
                                </div>;
                              })}
                          </div>
                        </details>;
                      })()}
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
