import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const franchises = ['CSK','MI','RCB','KKR','DC','PBKS','RR','SRH','GT','LSG'];
const initial = franchises.map(team => ({team, purse: '', slots: '', overseas: ''}));

function App() {
  const [tab, setTab] = useState('setup');
  const [teams, setTeams] = useState(initial);
  const [locked, setLocked] = useState(false);
  const [player, setPlayer] = useState({name:'Player nomination', role:'All-rounder', base:'2.00'});
  const [currentBid, setCurrentBid] = useState(2);
  const [bidTeam, setBidTeam] = useState('CSK');
  const [timer, setTimer] = useState(20);
  const update = (i, field, value) => setTeams(old => old.map((t, idx) => idx === i ? {...t, [field]: value} : t));
  const complete = teams.every(t => t.purse !== '' && t.slots !== '' && t.overseas !== '');
  return <div className="shell">
    <header><div className="brand">IPL <span>MOCK AUCTION</span></div><div className="sub">PRIVATE FRANCHISE AUCTION • 10 TEAMS</div></header>
    <nav>{[['setup','Pre-Auction Setup'],['live','Live Auction'],['teams','Franchise Overview']].map(([id,label])=><button className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}</nav>
    {tab==='setup' && <section className="panel">
      <div className="sectionHead"><div><p className="eyebrow">ADMIN CONSOLE</p><h1>Franchise configuration</h1><p className="muted">Enter the finalized purse and vacant roster slots after trades conclude.</p></div><span className={locked?'pill locked':'pill'}>{locked?'CONFIG LOCKED':'EDITABLE'}</span></div>
      <div className="notice">All values below are example-empty inputs. This starter app does not use original IPL purse or squad settings.</div>
      <div className="tableWrap"><table><thead><tr><th>Franchise</th><th>Remaining purse (₹ Cr)</th><th>Slots left</th><th>Overseas slots left</th></tr></thead><tbody>
      {teams.map((t,i)=><tr key={t.team}><td><strong>{t.team}</strong></td>
      {['purse','slots','overseas'].map(field=><td><input disabled={locked} type="number" min="0" step={field==='purse'?'0.05':'1'} value={t[field]} placeholder={field==='purse'?'₹ Cr':'0'} onChange={e=>update(i,field,e.target.value)}/></td>)}</tr>)}
      </tbody></table></div>
      <div className="actions"><span className="muted">{teams.filter(t=>t.purse!==''&&t.slots!==''&&t.overseas!=='').length}/10 franchises configured</span><button className="primary" disabled={!complete||locked} onClick={()=>setLocked(true)}>Lock pre-auction settings</button>{locked&&<button onClick={()=>setLocked(false)}>Unlock settings</button>}</div>
    </section>}
    {tab==='live' && <section className="panel livePanel">
      <p className="eyebrow">AUCTIONEER VIEW • DEMO UI</p><h1>Live bidding room</h1>
      <div className="playerCard"><div className="playerPhoto">IPL</div><div><p className="eyebrow">PLAYER ON THE BLOCK</p><h2>{player.name}</h2><p className="muted">{player.role} · Base price ₹{Number(player.base).toFixed(2)} Cr</p></div></div>
      <div className="bidBox"><p className="eyebrow">CURRENT BID</p><div className="amount">₹{currentBid.toFixed(2)} <small>Cr</small></div><div className="bidBy">Leading: <b>{bidTeam}</b></div><div className="timer">Countdown: {timer}s</div></div>
      <div className="notice">Interactive screen preview only. Real multi-device bidding, synchronized countdown, owner authentication and automatic settlement require Supabase configuration and deployment.</div>
    </section>}
    {tab==='teams' && <section className="panel"><p className="eyebrow">FRANCHISE STATUS</p><h1>Team purse & slots</h1><div className="teamGrid">{teams.map(t=><div className="teamCard"><h3>{t.team}</h3><div className="metric">₹{t.purse||'—'} <small>Cr</small></div><p>{t.slots||'—'} slots remaining</p><p>{t.overseas||'—'} overseas slots</p></div>)}</div></section>}
    <footer>Mock Auction Console <span>Starter prototype • not yet connected to live backend</span></footer>
  </div>;
}
createRoot(document.getElementById('root')).render(<App />);
