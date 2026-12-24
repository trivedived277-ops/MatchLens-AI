import clubData from './data/clubs.json' with {type:'json'};
export const LEAGUES=clubData.leagues;
export const CUPS=[{id:'CL',name:'UEFA Champions League'},{id:'EL',name:'UEFA Europa League'},{id:'ECL',name:'UEFA Conference League'},{id:'SC',name:'UEFA Super Cup'}];
export const SOURCE='https://github.com/openfootball/football.json';
export const domesticUrl=(id)=>{const l=LEAGUES.find(l=>l.id===id);if(!l)throw Error('Unknown league');return `https://raw.githubusercontent.com/openfootball/football.json/master/${l.source_path}`};
export function normalizeFixtures(rows){
 if(!Array.isArray(rows)||rows.length>1000)throw Error('Invalid fixture source');
 const unique=new Map();
 for(const r of rows){
  if(typeof r?.team1!=='string'||typeof r?.team2!=='string'||!/^\d{4}-\d\d-\d\d$/.test(r.date||''))continue;
  const key=[r.date,r.team1,r.team2].join('|'),raw=Array.isArray(r.score)?r.score:r.score?.ft;
  const score=Array.isArray(raw)&&raw.length===2&&raw.every(v=>Number.isInteger(v)&&v>=0)?raw:null;
  const m={id:key,date:r.date,home:r.team1,away:r.team2,round:r.round||'',score};
  if(!unique.has(key)||score)unique.set(key,m);
 }
 return [...unique.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export function fixtureStatus(m,today){
 if(m.score)return 'Result';
 return m.date>=today?'Scheduled / unreported':'Score unavailable';
}
export function matchLists(matches,today,club=''){
 const filtered=club?matches.filter(m=>m.home===club||m.away===club):matches;
 return {recent:filtered.filter(m=>m.score&&m.date<=today).sort((a,b)=>b.date.localeCompare(a.date)),upcoming:filtered.filter(m=>!m.score&&m.date>=today),missing:filtered.filter(m=>!m.score&&m.date<today)};
}
export function leagueTable(rows,today){
 const clubs=new Map();
 function get(name){if(!clubs.has(name))clubs.set(name,{name,played:0,w:0,d:0,l:0,gf:0,ga:0,points:0});return clubs.get(name)}
 for(const m of rows){const h=get(m.home),a=get(m.away);if(!m.score||m.date>today)continue;const [x,y]=m.score;h.played++;a.played++;h.gf+=x;h.ga+=y;a.gf+=y;a.ga+=x;if(x>y){h.w++;h.points+=3;a.l++}else if(y>x){a.w++;a.points+=3;h.l++}else{h.d++;a.d++;h.points++;a.points++}}
 return [...clubs.values()].sort((a,b)=>b.points-a.points||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.name.localeCompare(b.name));
}
export function normalizeLiveRows(rows){
 if(!Array.isArray(rows)||rows.length>1000)throw Error('Invalid provider response');
 return rows.filter(r=>typeof r?.home==='string'&&typeof r?.away==='string'&&typeof r?.status==='string').map(r=>({
  id:String(r.id),home:r.home,away:r.away,competition:r.competition||'Unknown competition',status:r.status,
  kickoff:r.kickoff||null,score:Array.isArray(r.score)&&r.score.length===2&&r.score.every(v=>Number.isInteger(v)&&v>=0)?r.score:null
 }));
}
export const isLive=m=>['IN_PLAY','PAUSED','LIVE'].includes(m.status);
