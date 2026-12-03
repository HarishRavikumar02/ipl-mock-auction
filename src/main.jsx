import React, { useEffect, useState, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { supabase } from "./supabase";
import { getNextBid, formatBid, getOpeningBid } from "./bidding";
import "./style.css";

const TEAMS = ["CSK", "MI", "RCB", "KKR", "DC", "SRH", "RR", "PBKS", "GT", "LSG"];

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
      const { data, error } = await supabase
        .from("players")
        .select("*")
        .order("list_serial", { ascending: true });

      if (error) {
        setError(error.message);
      } else {
        setPlayers(data || []);
        if (data?.length) setCurrentBid(getOpeningBid(data[0].reserve_price_lakh));
      }
      setLoading(false);
    }
    loadPlayers();
  }, []);

  const currentPlayer = players[currentPlayerIndex];

  function updateTeamField(team, field, value) {
    setTeamSetup((previous) => ({
      ...previous,
      [team]: { ...previous[team], [field]: value },
    }));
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

  if (loading) return <div className="app">Loading auction players...</div>;
  if (error) return <div className="app"><h2>Error loading players</h2><p>{error}</p></div>;
  if (!currentPlayer) return <div className="app">No players found in Supabase.</div>;

  return (
    <div className="app">
      <header>
        <h1>IPL MOCK AUCTION 2027</h1>
        <p>Live Auction Room</p>
      </header>

      <nav>
        <button onClick={() => setActiveTab("setup")}>Setup</button>
        <button onClick={() => setActiveTab("live")}>Live Auction</button>
        <button onClick={() => setActiveTab("teams")}>Team Overview</button>
      </nav>

      {activeTab === "setup" && (
        <main>
          <section className="player-card">
            <h2>Auction Setup</h2>
            <p>Total Players Loaded: {players.length}</p>
            <p>Enter each franchise's purse remaining, total vacant squad slots, and overseas (OS) slots.</p>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "620px" }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left", padding: "10px" }}>Franchise</th>
                    <th style={{ textAlign: "left", padding: "10px" }}>Purse Remaining (₹ Cr)</th>
                    <th style={{ textAlign: "left", padding: "10px" }}>Vacant Squad Slots</th>
                    <th style={{ textAlign: "left", padding: "10px" }}>OS Slots</th>
                  </tr>
                </thead>
                <tbody>
                  {TEAMS.map((team) => (
                    <tr key={team}>
                      <td style={{ padding: "8px" }}>{team}</td>
                      <td style={{ padding: "8px" }}>
                        <input type="number" min="0" step="0.01" placeholder="e.g. 25.50"
                          value={teamSetup[team].purse}
                          onChange={(e) => updateTeamField(team, "purse", e.target.value)} />
                      </td>
                      <td style={{ padding: "8px" }}>
                        <input type="number" min="0" step="1" placeholder="Slots"
                          value={teamSetup[team].squadSlots}
                          onChange={(e) => updateTeamField(team, "squadSlots", e.target.value)} />
                      </td>
                      <td style={{ padding: "8px" }}>
                        <input type="number" min="0" step="1" placeholder="OS slots"
                          value={teamSetup[team].osSlots}
                          onChange={(e) => updateTeamField(team, "osSlots", e.target.value)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>These entries are currently held in this browser session. Shared persistence will be added as part of the multi-user auction setup.</p>
          </section>
        </main>
      )}

      {activeTab === "live" && (
        <main>
          <section className="player-card">
            <p>Player {currentPlayerIndex + 1} of {players.length}</p>
            <h2>{currentPlayer.player_name}</h2>
            <p>{currentPlayer.country} | {currentPlayer.specialization}</p>
            <p>Set: {currentPlayer.set_code} | Age: {currentPlayer.age}</p>
            <h3>Base Price: {formatBid(currentPlayer.reserve_price_lakh)}</h3>
            <h1>Current Bid: {formatBid(currentBid)}</h1>
            <label>Leading Franchise</label>
            <select value={bidTeam} onChange={(event) => setBidTeam(event.target.value)}>
              {TEAMS.map((team) => <option key={team} value={team}>{team}</option>)}
            </select>
            <div className="auction-buttons">
              <button onClick={handleNextBid}>Place Next Bid</button>
              <button onClick={handleNextPlayer}>Next Player</button>
            </div>
          </section>
        </main>
      )}

      {activeTab === "teams" && (
        <main>
          <section className="player-card">
            <h2>Team Overview</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "12px" }}>
              {TEAMS.map((team) => (
                <div key={team} style={{ border: "1px solid #334155", borderRadius: "10px", padding: "14px" }}>
                  <h3>{team}</h3>
                  <p>Purse: {teamSetup[team].purse === "" ? "Not entered" : `₹${teamSetup[team].purse} Cr`}</p>
                  <p>Vacant slots: {teamSetup[team].squadSlots || "Not entered"}</p>
                  <p>OS slots: {teamSetup[team].osSlots || "Not entered"}</p>
                  <p>Squad: No players purchased yet</p>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode><App /></StrictMode>
);
