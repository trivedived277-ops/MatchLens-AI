import fs from 'node:fs';
import {analyze,network,formationPositions,heatmap} from '../src/analytics.js';
const m=JSON.parse(fs.readFileSync(new URL('../src/data/xg-model.json',import.meta.url)));
const matches=JSON.parse(fs.readFileSync(new URL('../.cache/matches/55/282.json',import.meta.url)));
let shots=0,formations=0,networks=0;
for(const match of matches){
 const ev=JSON.parse(fs.readFileSync(new URL(`../.cache/events/${match.match_id}.json`,import.meta.url)));
 for(const team of [match.home_team.home_team_id,match.away_team.away_team_id]){
  const a=analyze(ev,team,m);
  shots+=a.shots.filter(s=>s.xg!==null).length;
  formations+=a.formations.length;
  if(network(a.complete).edges.length)networks++;
  if(a.players.length)heatmap(a.list,a.players[0].id);
  for(const f of a.formations)formationPositions(f);
  if(!Number.isFinite(a.totalXg))throw Error('Invalid xG');
 }
}
const euroShots=m.sources?.find(s=>s.dataset==='UEFA Euro 2024')?.shots??m.sample.shots;
if(shots!==euroShots)throw Error('Browser and training data disagree: '+shots);
console.log(JSON.stringify({matches:matches.length,teamAnalyses:matches.length*2,nonPenaltyShots:shots,formationEvents:formations,networks},null,2));
