import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import {
  getNextBid,
  formatBid,
  getOpeningBid,
} from "./bidding";
import "./style.css";

export default function App() {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [currentBid, setCurrentBid] = useState(0);
  const [bidTeam, setBidTeam] = useState("CSK");
  const [activeTab, setActiveTab] = useState("live");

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

        if (data && data.length > 0) {
          setCurrentBid(getOpeningBid(data[0].reserve_price_lakh));
        }
      }

      setLoading(false);
    }

    loadPlayers();
  }, []);

  const currentPlayer = players[currentPlayerIndex];

  function handleNextBid() {
    setCurrentBid((previousBid) => getNextBid(previousBid));
  }

  function handleNextPlayer() {
    if (currentPlayerIndex < players.length - 1) {
      const nextIndex = currentPlayerIndex + 1;
      setCurrentPlayerIndex(nextIndex);
      setCurrentBid(getOpeningBid(players[nextIndex].reserve_price_lakh));
    }
  }

  if (loading) {
    return <div className="app">Loading auction players...</div>;
  }

  if (error) {
    return (
      <div className="app">
        <h2>Error loading players</h2>
        <p>{error}</p>
      </div>
    );
  }

  if (!currentPlayer) {
    return <div className="app">No players found in Supabase.</div>;
  }

  return (
    <div className="app">
      <header>
        <h1>IPL MOCK AUCTION 2027</h1>
        <p>Live Auction Room</p>
      </header>

      <nav>
        <button onClick={() => setActiveTab("setup")}>Setup</button>
        <button onClick={() => setActiveTab("live")}>Live Auction</button>
        <button onClick={() => setActiveTab("teams")}>Teams</button>
      </nav>

      {activeTab === "live" && (
        <main>
          <section className="player-card">
            <p>
              Player {currentPlayerIndex + 1} of {players.length}
            </p>

            <h2>{currentPlayer.player_name}</h2>

            <p>
              {currentPlayer.country} | {currentPlayer.specialization}
            </p>

            <p>
              Set: {currentPlayer.set_code} | Age: {currentPlayer.age}
            </p>

            <h3>
              Base Price: {formatBid(currentPlayer.reserve_price_lakh)}
            </h3>

            <h1>Current Bid: {formatBid(currentBid)}</h1>

            <label>Leading Franchise</label>

            <select
              value={bidTeam}
              onChange={(event) => setBidTeam(event.target.value)}
            >
              {[
                "CSK",
                "MI",
                "RCB",
                "KKR",
                "DC",
                "SRH",
                "RR",
                "PBKS",
                "GT",
                "LSG",
              ].map((team) => (
                <option key={team} value={team}>
                  {team}
                </option>
              ))}
            </select>

            <div className="auction-buttons">
              <button onClick={handleNextBid}>Place Next Bid</button>
              <button onClick={handleNextPlayer}>Next Player</button>
            </div>
          </section>
        </main>
      )}

      {activeTab === "setup" && (
        <section>
          <h2>Auction Setup</h2>
          <p>Total Players Loaded: {players.length}</p>
        </section>
      )}

      {activeTab === "teams" && (
        <section>
          <h2>Franchises</h2>
          {[
            "CSK",
            "MI",
            "RCB",
            "KKR",
            "DC",
            "SRH",
            "RR",
            "PBKS",
            "GT",
            "LSG",
          ].map((team) => (
            <p key={team}>{team}</p>
          ))}
        </section>
      )}
    </div>
  );
}
