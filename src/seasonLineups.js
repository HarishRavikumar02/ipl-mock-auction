// Helpers for the pre-season playing XI and Impact Player setup.
import { validatePlayingXI, suggestedXI } from "./seasonSimulator";

export function buildTeamSeasonSetup(teamId, squad, submitted = {}) {
  const batting = submitted.battingFirst ?? {};
  const bowling = submitted.bowlingFirst ?? {};
  return {
    team: teamId,
    battingFirst: { xi: batting.xi ?? suggestedXI(squad), impactPlayerId: batting.impactPlayerId ?? null },
    bowlingFirst: { xi: bowling.xi ?? suggestedXI(squad), impactPlayerId: bowling.impactPlayerId ?? null },
  };
}
export function validateTeamSeasonSetup(teamId, squad, setup) {
  const errors = [];
  for (const innings of ["battingFirst","bowlingFirst"]) {
    const config = setup?.[innings] ?? {};
    const result = validatePlayingXI({id:teamId,squad}, config.xi ?? [], config.impactPlayerId);
    errors.push(...result.errors.map((error)=>`${innings}: ${error}`));
  }
  return { valid: errors.length===0, errors };
}
export function isSeasonSetupComplete(squads, setups) {
  return Object.keys(squads).length === 10 && Object.keys(setups).length === 10 &&
    Object.entries(squads).every(([team,squad]) => validateTeamSeasonSetup(team,squad,setups[team]).valid);
}
