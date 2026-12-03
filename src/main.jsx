
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { supabase } from './supabase';
import { getOpeningBid, getNextBid, getBidIncrement } from './bidding';

const franchises = ['CSK','MI','RCB','KKR','DC','PBKS','RR','SRH','GT','LSG'];
const initial = franchises.map(team => ({team, purse: '', slots: '', overseas: ''}));

function App() {
  const [tab, setTab] = useState('setup');
  const [teams, setTeams] = useState(initial);
  const [locked, setLocked] = useState(false);

  const [players, setPlayers] = useState([]);
  const [playersLoading, setPlayersLoading] = useState(true);
  const [playersError, setPlayersError] = useState('');

  const [playerIndex, setPlayerIndex] = useState(0);
  const [currentBid, setCurrentBid] = useState(0);
  const [bidTeam, setBidTeam] = useState('—');
  const [timer, setTimer] = useState(20);

  const update = (i, field, value) =>
    setTeams(old => old.map((t, idx) => idx === i ? {...t, [field]: value} : t));

  const complete = teams.every(t =>
    t.purse !== '' && t.slots !== '' && t.overseas !== ''
  );

  // Load the official auction player list from Supabase.
  useEffect(() => {
    async function loadPlayers() {
      setPlayersLoading(true);
      setPlayersError('');

      const { data, error } = await supabase
        .from('players')
        .select('*')
        .order('list_serial', { ascending: true });

      if (error) {
        setPlayersError(error.message);
      } else {
        setPlayers(data || []);
      }

      setPlayersLoading(false);
    }

    loadPlayers();
  }, []);

  const player = players[playerIndex] || null;
  const basePriceLakh = player ? Number(player.reserve_price_lakh) : 0;

  // The opening bid is the player's reserve/base price.
  useEffect(() => {
    if (player) {
      setCurrentBid(getOpeningBid(Number(player.reserve_price_lakh)));
      setBidTeam('—');
      setTimer(20);
    }
  }, [player]);

  const nextBidLakh = player ? getNextBid(currentBid) : 0;
  const incrementLakh = player ? getBidIncrement(currentBid) : 0;

  const formatCr = lakh => `₹${(Number(lakh) / 100).toFixed(2)} Cr`;
  const formatLakh = lakh => `₹${Number(lakh).toFixed(0)} L`;

  const nextPlayer = () => {
    if (playerIndex < players.length - 1) {
      setPlayerIndex(index => index + 1);
    }
  };

  return <div className="shell">
    <header>
      <div className="brand">IPL <span>MOCK AUCTION</span></div>
      <div className="sub">PRIVATE FRANCHISE AUCTION • 10 TEAMS</div>
    </header>

    <nav>
      {[
        ['setup','Pre-Auction Setup'],
        ['live','Live Auction'],
        ['teams','Franchise Overview']
      ].map(([id,label]) =>
        <button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>
          {label}
        </button>
      )}
    </nav>

    {tab==='setup' && <section className="panel">
      <div className="sectionHead">
        <div>
          <p className="eyebrow">ADMIN CONSOLE</p>
          <h1>Franchise configuration</h1>
          <p className="muted">Enter the finalized purse and vacant roster slots after trades conclude.</p>
        </div>
        <span className={locked?'pill locked':'pill'}>
          {locked?'CONFIG LOCKED':'EDITABLE'}
        </span>
      </div>

      <div className="notice">
        All values are custom settings for your mock auction.
      </div>

      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              <th>Franchise</th>
              <th>Remaining purse (₹ Cr)</th>
              <th>Slots left</th>
              <th>Overseas slots left</th>
            </tr>
          </thead>
          <tbody>
            {teams.map((t,i)=><tr key={t.team}>
              <td><strong>{t.team}</strong></td>
              {['purse','slots','overseas'].map(field=>
                <td key={field}>
                  <input
                    disabled={locked}
                    type="number"
                    min="0"
                    step={field==='purse'?'0.05':'1'}
                    value={t[field]}
                    placeholder={field==='purse'?'₹ Cr':'0'}
                    onChange={e=>update(i,field,e.target.value)}
                  />
                </td>
              )}
            </tr>)}
          </tbody>
        </table>
      </div>

      <div className="actions">
        <span className="muted">
          {teams.filter(t=>t.purse!==''&&t.slots!==''&&t.overseas!=='').length}/10 franchises configured
        </span>
        <button className="primary" disabled={!complete||locked} onClick={()=>setLocked(true)}>
          Lock pre-auction settings
        </button>
        {locked&&<button onClick={()=>setLocked(false)}>Unlock settings</button>}
      </div>
    </section>}

    {tab==='live' && <section className="panel livePanel">
      <p className="eyebrow">AUCTIONEER VIEW</p>
      <h1>Live bidding room</h1>

      {playersLoading && <div className="notice">Loading auction players from Supabase...</div>}

      {playersError && <div className="notice">
        Could not load players: {playersError}
      </div>}

      {!playersLoading && !playersError && players.length===0 &&
        <div className="notice">No players found in the database.</div>
      }

      {player && !playersLoading && !playersError && <>
        <div className="playerCard">
          <div className="playerPhoto">IPL</div>
          <div>
            <p className="eyebrow">PLAYER ON THE BLOCK</p>
            <h2>{player.player_name}</h2>
            <p className="muted">
              {player.set_code} · {player.country} · {player.specialism}
            </p>
            <p className="muted">
              {player.capped_status} · Age {player.age}
            </p>
            <p className="muted">
              Base price: {formatCr(basePriceLakh)} ({formatLakh(basePriceLakh)})
            </p>
          </div>
        </div>

        <div className="bidBox">
          <p className="eyebrow">CURRENT BID</p>
          <div className="amount">{formatCr(currentBid)} <small>Cr</small></div>
          <div className="bidBy">Leading: <b>{bidTeam}</b></div>
          <div className="timer">Countdown: {timer}s</div>
          <div className="notice">
            Next valid bid: {formatCr(nextBidLakh)} ·
            Increment: {formatLakh(incrementLakh)}
          </div>
        </div>

        <div className="notice">
          Player {player.list_serial} of {players.length}.
          This is currently a connected player-list preview.
          Live multi-device bidding will be implemented next.
        </div>

        <div className="actions">
          <button disabled={playerIndex===0} onClick={()=>setPlayerIndex(i=>i-1)}>
            Previous player
          </button>
          <button className="primary" disabled={playerIndex===players.length-1} onClick={nextPlayer}>
            Next player (preview)
          </button>
        </div>
      </>}
    </section>}

    {tab==='teams' && <section className="panel">
      <p className="eyebrow">FRANCHISE STATUS</p>
      <h1>Team purse & slots</h1>
      <div className="teamGrid">
        {teams.map(t=><div className="teamCard" key={t.team}>
          <h3>{t.team}</h3>
          <div className="metric">₹{t.purse||'—'} <small>Cr</small></div>
          <p>{t.slots||'—'} slots remaining</p>
          <p>{t.overseas||'—'} overseas slots</p>
        </div>)}
      </div>
    </section>}

    <footer>
      Mock Auction Console
      <span>Player list connected • Live auction backend pending</span>
    </footer>
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
