// Deterministic IPL season simulator built on auctioned franchise squads.
// Match outcomes are probabilistic and seeded so a complete season can be replayed.
export const FRANCHISES = ["CSK","MI","RCB","KKR","DC","SRH","RR","PBKS","GT","LSG"];
export const LEAGUE_POINTS = 2;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const playerRating = (p) => clamp(Number(p.rating ?? p.overall_rating ?? p.overall ?? p.player_rating ?? 65), 35, 99);
const roleOf = (p) => String(p.role ?? p.specialization ?? "").toLowerCase();
const isOverseas = (p) => !String(p.country ?? "").toLowerCase().includes("india");

export function hashSeed(value) {
  let h = 2166136261;
  for (const char of String(value)) { h ^= char.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function createRandom(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function validatePlayingXI(team, xi, impactPlayerId = null, impactRole = "batting") {
  const squad = Array.isArray(team?.squad) ? team.squad : [];
  const ids = xi.map((p) => String(p.id));
  const errors = [];
  if (xi.length !== 11) errors.push("Select exactly 11 players.");
  if (new Set(ids).size !== ids.length) errors.push("A player cannot appear twice in the XI.");
  if (xi.some((p) => !squad.some((s) => String(s.id) === String(p.id)))) errors.push("Every XI player must belong to this franchise.");
  if (xi.filter(isOverseas).length > 4) errors.push("A playing XI can contain no more than four overseas players.");
  if (impactPlayerId != null) {
    const impact = squad.find((p) => String(p.id) === String(impactPlayerId));
    if (!impact) errors.push("Impact Player must belong to this franchise.");
    if (ids.includes(String(impactPlayerId))) errors.push("Impact Player must be outside the starting XI.");
  }
  return { valid: errors.length === 0, errors, impactRole };
}
export function suggestedXI(squad = []) {
  const sorted = [...squad].sort((a,b) => playerRating(b) - playerRating(a));
  const chosen = [];
  let overseas = 0;
  for (const p of sorted) {
    if (chosen.length === 11) break;
    if (isOverseas(p) && overseas === 4) continue;
    chosen.push(p);
    if (isOverseas(p)) overseas++;
  }
  return chosen;
}
function squadPower(team, inningsType, opponent) {
  const xi = team.lineup?.[inningsType]?.xi ?? suggestedXI(team.squad ?? []);
  const impactId = team.lineup?.[inningsType]?.impactPlayerId;
  const players = [...xi];
  const impact = (team.squad ?? []).find((p) => String(p.id) === String(impactId));
  if (impact) players.push(impact);
  const rated = players.map((p) => ({ p, r: playerRating(p), role: roleOf(p) }));
  const batting = rated.filter(x => /bat|keeper|wicket|all.?round/.test(x.role)).reduce((s,x)=>s+x.r,0);
  const bowling = rated.filter(x => /bowl|pace|fast|spin|all.?round/.test(x.role)).reduce((s,x)=>s+x.r,0);
  const fielding = rated.reduce((s,x)=>s + x.r * 0.22,0);
  const depth = Math.min(12, players.length);
  const opponentStrength = opponent ? (opponent.squad ?? []).map(playerRating).reduce((a,b)=>a+b,0) / Math.max(1,(opponent.squad ?? []).length) : 65;
  return { batting: batting / 11 + depth * 0.45, bowling: bowling / 11 + depth * 0.45, fielding: fielding / 11, opponentStrength };
}
function simulateInnings(battingTeam, bowlingTeam, venue, rng) {
  const b = squadPower(battingTeam, "battingFirst", bowlingTeam);
  const w = squadPower(bowlingTeam, "bowlingFirst", battingTeam);
  const pitch = String(venue?.pitch ?? "").toLowerCase();
  const battingFactor = /flat|batting/.test(pitch) ? 1.08 : /spin/.test(pitch) ? 0.98 : /seam|pace/.test(pitch) ? 0.96 : 1;
  const bowlingFactor = /spin/.test(pitch) ? 1.06 : /seam|pace/.test(pitch) ? 1.05 : 1;
  const teamBase = 142 + (b.batting - 65) * 1.45 - (w.bowling - 65) * 1.05;
  const total = clamp(Math.round(teamBase * battingFactor + (rng()-0.5)*68 + (rng()-0.5)*24), 82, 245);
  const wickets = clamp(Math.round(4.6 + (w.bowling - b.batting) / 12 + rng()*4.2), 1, 10);
  const overs = wickets === 10 && rng() < 0.12 ? clamp(15 + rng()*4, 15, 19.5) : 20;
  return { runs: total, wickets, overs: Number(overs.toFixed(1)) };
}
export function makeFixtures(teams = FRANCHISES) {
  const fixtures = [];
  for (let i=0;i<teams.length;i++) for (let j=i+1;j<teams.length;j++) {
    fixtures.push({ id: `${teams[i]}-${teams[j]}-1`, home:teams[i], away:teams[j], leg:1 });
    fixtures.push({ id: `${teams[j]}-${teams[i]}-2`, home:teams[j], away:teams[i], leg:2 });
  }
  return fixtures;
}
function teamFromSetup(id, squads, lineups) {
  return { id, squad:squads[id] ?? [], lineup:lineups[id] ?? null, points:0, played:0, won:0, lost:0, tied:0, noResult:0, runsFor:0, runsAgainst:0, oversFor:0, oversAgainst:0, nrr:0 };
}
function playMatch(fixture, teams, rng, index) {
  const home=teams[fixture.home], away=teams[fixture.away];
  const venue={pitch: ["balanced","flat batting","slow spin","seam friendly"][Math.floor(rng()*4)]};
  const tossWinner = rng() < 0.5 ? home.id : away.id;
  const homeBatFirst = tossWinner === home.id ? rng()<0.5 : rng()>=0.5;
  const firstBat = homeBatFirst ? home : away, firstBowl=homeBatFirst ? away : home;
  const first=simulateInnings(firstBat,firstBowl,venue,rng);
  const chase=simulateInnings(firstBowl,firstBat,venue,rng);
  let winner=null, margin="";
  if (chase.runs > first.runs) { winner=firstBowl.id; margin=`${10-chase.wickets} wickets`; }
  else if (chase.runs < first.runs) { winner=firstBat.id; margin=`${first.runs-chase.runs} runs`; }
  else { winner = rng()<0.5 ? home.id : away.id; margin="super over"; }
  const result = {
    id:fixture.id, matchNumber:index+1, home:home.id, away:away.id, venue,
    innings:[{team:firstBat.id,...first},{team:firstBowl.id,...chase}],
    winner, margin, tossWinner, status:"completed"
  };
  for (const teamId of [home.id,away.id]) teams[teamId].played++;
  teams[winner].won++; teams[winner].points+=LEAGUE_POINTS;
  teams[winner===home.id?away.id:home.id].lost++;
  for (const inn of result.innings) {
    const t=teams[inn.team], opp=teams[inn.team===home.id?away.id:home.id];
    t.runsFor += inn.runs; t.oversFor += inn.overs;
    opp.runsAgainst += inn.runs; opp.oversAgainst += inn.overs;
  }
  return result;
}
function rankTeams(teams) {
  return Object.values(teams).map(t=>({...t,nrr:t.oversFor && t.oversAgainst ? t.runsFor/t.oversFor-t.runsAgainst/t.oversAgainst : 0}))
    .sort((a,b)=>b.points-a.points || b.nrr-a.nrr || b.won-a.won);
}
function playOff(label,a,b,teams,rng) {
  const ma=teams[a], mb=teams[b];
  const pa=squadPower(ma,"battingFirst",mb), pb=squadPower(mb,"battingFirst",ma);
  const pA=1/(1+Math.exp(-((pa.batting+pa.bowling)-(pb.batting+pb.bowling))/22));
  const winner=rng()<pA?a:b;
  return { name:label, teams:[a,b], winner, loser:winner===a?b:a };
}
export function simulateSeason({ squads, lineups, seed = Date.now(), season = "IPL Season" }) {
  const rng=createRandom(seed);
  const teams=Object.fromEntries(FRANCHISES.map(id=>[id,teamFromSetup(id,squads,lineups)]));
  const fixtures=makeFixtures();
  const matches=fixtures.map((f,i)=>playMatch(f,teams,rng,i));
  const table=rankTeams(teams);
  const [q1,q2,eliminator]=[playOff("Qualifier 1",table[0].id,table[1].id,teams,rng),playOff("Eliminator",table[2].id,table[3].id,teams,rng)];
  const qualifier2=playOff("Qualifier 2",q1.loser,eliminator.winner,teams,rng);
  const final=playOff("Final",q1.winner,qualifier2.winner,teams,rng);
  const champion=final.winner;
  return { season, seed:Number(seed)>>>0, table, matches, playoffs:{q1,eliminator,qualifier2,final}, champion, generatedAt:new Date().toISOString() };
}
