import clubData from './data/clubs.json' with {type:'json'};
export const CLUB_LEAGUES=clubData.leagues;
export const CLUB_TOTAL=CLUB_LEAGUES.reduce((n,l)=>n+l.teams.length,0);
export const clubSource=clubData;
export function validateClub(leagueId,team){
 const league=CLUB_LEAGUES.find(l=>l.id===leagueId);
 if(!league||!league.teams.includes(team))throw new Error('Select a club from the selected league.');
 return {leagueId:league.id,league:league.name,team};
}
export function clubSelection(homeLeague,home,awayLeague,away){
 const h=validateClub(homeLeague,home),a=validateClub(awayLeague,away);
 if(h.team===a.team)throw new Error('Choose two different clubs.');
 return {home:h,away:a,season:clubData.season,source:clubData.source,commit:clubData.commit};
}
