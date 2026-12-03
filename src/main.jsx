import React, { useEffect, useState, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { supabase } from "./supabase";
import { getNextBid, formatBid, getOpeningBid } from "./bidding";
import "./style.css";

const TEAMS = ["CSK", "MI", "RCB", "KKR", "DC", "SRH", "RR", "PBKS", "GT", "LSG"];
const TEAM_COLORS = {
  CSK: "#f5c400", MI: "#2784ff", RCB: "#ef4444", KKR: "#a855f7",
  DC: "#3b82f6", SRH: "#f97316", RR: "#ec4899", PBKS: "#e11d48",
  GT: "#14b8a6", LSG: "#06b6d4"
};
const emptyTeamSetup = Object.fromEntries(
  TEAMS.map((team) => [team, { purse: "", squadSlots: "", osSlots: "" }])
);

function App() {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [currentBid, setCurrentBid] = useState(0);
  const [bidTeam, setBidTeam] = useState("CSK");
  const [activeTab, setActiveTab] = useState("setup");
  const [teamSetup, setTeamSetup] = useState(emptyTeamSetup);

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

  const currentPlayer = players[currentPlayerIndex];

  function updateTeamField(team, field, value) {
    setTeamSetup((previous) => ({ ...previous, [team]: { ...previous[team], [field]: value } }));
  }

  function handleNextBid() {
    setCurrentBid((previousBid) => getNextBid(previousBid));
  }

  function handleNextPlayer() {
    if (currentPlayerIndex < players.length - 1) {
      const nextIndex = currentPlayerIndex + 1;
      setCurrentPlayerIndex(nextIndex);
      setCurrentBid(getOpeningBid(players[nextIndex].reserve_price_lakh));
      setBidTeam("CSK");
    }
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

        <nav className="mainNav">
          <button className={activeTab === "setup" ? "active" : ""} onClick={() => setActiveTab("setup")}><span>01</span> Auction Setup</button>
          <button className={activeTab === "live" ? "active" : ""} onClick={() => setActiveTab("live")}><span>02</span> Live Auction</button>
          <button className={activeTab === "teams" ? "active" : ""} onClick={() => setActiveTab("teams")}><span>03</span> Team Overview</button>
        </nav>

        {activeTab === "setup" && (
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
                        <td><input aria-label={team + " vacant squad slots"} type="number" min="0" step="1" placeholder="0" value={teamSetup[team].squadSlots} onChange={(e) => updateTeamField(team, "squadSlots", e.target.value)} /></td>
                        <td><input aria-label={team + " overseas slots"} type="number" min="0" step="1" placeholder="0" value={teamSetup[team].osSlots} onChange={(e) => updateTeamField(team, "osSlots", e.target.value)} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="tableFooter"><span><span className="footerDot"></span> Values are currently saved in this browser session</span><span>Changes reflected in Team Overview</span></div>
            </section>
          </main>
        )}

        {activeTab === "live" && (
          <main>
            <section className="panel livePanel">
              <div className="sectionHead"><div><p className="eyebrow">LIVE PLAYER NOMINATION</p><h1>On the Auction Block</h1><p className="muted">Player {currentPlayerIndex + 1} of {players.length} · Set {currentPlayer.set_code}</p></div><div className="pill livePill"><span className="liveIndicator"></span> LIVE BIDDING</div></div>
              <div className="playerCard" style={{ "--team-color": TEAM_COLORS[bidTeam] }}>
                <div className="playerPhoto">{(currentPlayer.player_name || "PL").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}</div>
                <div className="playerInfo"><span className="playerTag">{currentPlayer.specialization || "PLAYER"} · {currentPlayer.country || "COUNTRY"}</span><h2>{currentPlayer.player_name}</h2><p>{currentPlayer.country} <span className="bulletSep">•</span> {currentPlayer.specialization} <span className="bulletSep">•</span> Age {currentPlayer.age || "—"}</p><div className="basePrice">BASE PRICE <strong>{formatBid(currentPlayer.reserve_price_lakh)}</strong></div></div>
              </div>
              <div className="bidBox"><div className="bidLabel">CURRENT BID</div><div className="amount">{formatBid(currentBid)}</div><div className="bidBy">Leading franchise</div><div className="bidTeamSelect" style={{ "--team-color": TEAM_COLORS[bidTeam] }}><span className="teamBadge">{bidTeam}</span><select value={bidTeam} onChange={(event) => setBidTeam(event.target.value)}>{TEAMS.map((team) => <option key={team} value={team}>{team}</option>)}</select></div></div>
              <div className="auctionButtons"><button className="primary bidButton" onClick={handleNextBid}>＋ Place Next Bid</button><button className="secondary" onClick={handleNextPlayer}>Next Player <span>→</span></button></div>
              <div className="auctionFootnote">Bid controls are currently local-only. Shared bidding and squad updates will be connected in the next stage.</div>
            </section>
          </main>
        )}

        {activeTab === "teams" && (
          <main>
            <section className="panel">
              <div className="sectionHead"><div><p className="eyebrow">FRANCHISE DASHBOARD</p><h1>Team Overview</h1><p className="muted">Purse and roster capacity for all ten franchises.</p></div><div className="pill">10 FRANCHISES</div></div>
              <div className="teamGrid">
                {TEAMS.map((team) => (
                  <article key={team} className="teamCard" style={{ "--team-color": TEAM_COLORS[team] }}>
                    <div className="teamCardHead"><span className="teamBadge">{team}</span><div><h3>{team}</h3><span className="teamCaption">FRANCHISE</span></div><span className="teamStatus">SETUP</span></div>
                    <div className="teamMetrics">
                      <div><span>PURSE REMAINING</span><strong>{teamSetup[team].purse === "" ? "—" : `₹${teamSetup[team].purse}`}<small>{teamSetup[team].purse === "" ? "" : " Cr"}</small></strong></div>
                      <div><span>SQUAD SLOTS</span><strong>{teamSetup[team].squadSlots || "—"}</strong></div>
                      <div><span>OS SLOTS</span><strong>{teamSetup[team].osSlots || "—"}</strong></div>
                    </div>
                    <div className="teamSquadLine"><span>Squad acquired</span><strong>0 players</strong></div>
                  </article>
                ))}
              </div>
            </section>
          </main>
        )}
        <footer><span>IPL MOCK AUCTION 2027</span><span>AUCTION CONTROL CONSOLE <b>•</b> BUILD 0.2</span></footer>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
