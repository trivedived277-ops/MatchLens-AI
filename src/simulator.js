/**
 * MatchLens sandbox. Stochastic, illustrative football events, never real match data.
 * User-selected tactics feed documented heuristics; the existing trained xG model
 * estimates conversion conditional on a generated shot. No synthetic training.
 */
import {predict,formationPositions,validLocation} from './analytics.js';
import {clubSelection} from './clubs.js';

export const FORMATIONS = {
 '433':[1,2,3,5,6,13,14,15,17,23,21],
 '4231':[1,2,3,5,6,9,11,17,19,21,23],
 '442':[1,2,3,5,6,12,13,15,16,22,24],
 '352':[1,3,4,5,7,13,14,15,8,22,24],
 '343':[1,3,4,5,7,13,15,8,17,23,21],
 '532':[1,2,3,4,5,6,13,14,15,22,24],
 '4141':[1,2,3,5,6,10,12,13,15,16,23],
};
const ROLE = {1:'Goalkeeper',2:'Right Back',3:'Right Centre Back',4:'Centre Back',5:'Left Centre Back',6:'Left Back',7:'Right Wing Back',8:'Left Wing Back',9:'Right Defensive Midfield',10:'Defensive Midfield',11:'Left Defensive Midfield',12:'Right Midfield',13:'Right Central Midfield',14:'Central Midfield',15:'Left Central Midfield',16:'Left Midfield',17:'Right Wing',18:'Right Attacking Midfield',19:'Attacking Midfield',20:'Left Attacking Midfield',21:'Left Wing',22:'Right Centre Forward',23:'Centre Forward',24:'Left Centre Forward'};
const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
const finite = (v,fallback=50) => Number.isFinite(Number(v)) ? Number(v) : fallback;
export const DEFAULT_SETTINGS = {
 seed:'VED-2026',duration:90,
 home:{name:'Rossoneri XI',formation:'433',halftime:'same',strength:75,tempo:60,press:65,width:70,risk:60,roster:'',bench:'',autoSubs:true},
 away:{name:'Blaugrana XI',formation:'4231',halftime:'same',strength:75,tempo:60,press:50,width:55,risk:50,roster:'',bench:'',autoSubs:true}
};
export function normalizeSettings(input){
 const team=(raw,side)=>{
  const fallback=DEFAULT_SETTINGS[side], t={...fallback,...raw};
  const label=String(t.name).trim().slice(0,60)||fallback.name;
  const roster=String(t.roster??'').split(/[,\n]/).map(s=>s.trim().slice(0,40)).filter(Boolean);
  const bench=String(t.bench??'').split(/[,\n]/).map(s=>s.trim().slice(0,40)).filter(Boolean);
  if(bench.length&&bench.length!==7)throw new Error(label+': enter exactly 7 substitute names (GK, DEF, DEF, MID, MID, FWD, FWD).');
  const all=roster.concat(bench);
  if(new Set(all.map(n=>n.toLowerCase())).size!==all.length)throw new Error(label+': starting and bench names must be distinct.');
  if(roster.length&&roster.length!==11)throw new Error(label+': enter exactly 11 player names (comma/newline separated).');
  if(new Set(roster.map(v=>v.toLowerCase())).size!==roster.length)throw new Error(label+': player names must be distinct.');
  return {name:label,formation:FORMATIONS[t.formation]?t.formation:fallback.formation,halftime:FORMATIONS[t.halftime]?t.halftime:'same',
   strength:clamp(finite(t.strength,75),20,99),tempo:clamp(finite(t.tempo),0,100),press:clamp(finite(t.press),0,100),
   width:clamp(finite(t.width),0,100),risk:clamp(finite(t.risk),0,100),roster,bench,autoSubs:t.autoSubs!==false};
 };
 const home=team(input?.home,'home'),away=team(input?.away,'away');
 if(home.name.toLowerCase()===away.name.toLowerCase())throw new Error('Use distinct team names.');
 const club=input?.clubSelection?clubSelection(input.clubSelection.home.leagueId,home.name,input.clubSelection.away.leagueId,away.name):null;
 const duration=[45,90].includes(Number(input?.duration))?Number(input.duration):90;
 const subPlans=Array.isArray(input?.subPlans)?input.subPlans.slice(0,20).map(w=>({side:w.side,minute:Number(w.minute),pairs:Array.isArray(w.pairs)?w.pairs.slice(0,5).map(p=>({out:Number(p.out),in:Number(p.in)})):[]})):[];
 for(const w of subPlans)if(!['home','away'].includes(w.side)||!Number.isInteger(w.minute)||w.minute<1||w.minute>=duration||!w.pairs.length||w.pairs.some(p=>!Number.isInteger(p.out)||!Number.isInteger(p.in)||p.out<1||p.out>18||p.in<12||p.in>18))throw new Error('Invalid substitution plan.');
 return {seed:String(input?.seed??'VED-2026').slice(0,80)||'VED-2026',duration,home,away,subPlans,...(club?{clubSelection:club}:{})};
}
export function randomSource(seed){
 let s=2166136261>>>0;
 for(const c of String(seed)){s ^= c.codePointAt(0); s=Math.imul(s,16777619)>>>0;}
 return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
export const BENCH_ROLES=['GK','DEF','DEF','MID','MID','FWD','FWD'];
const group=role=>role===1?'GK':role<=8?'DEF':role<=16?'MID':'FWD';
function makeSquad(team,id){
 const formation=FORMATIONS[team.formation];
 return {formation:team.formation,slots:Array.from({length:11},(_,i)=>i+1),used:0,windows:0,lastWindow:-1,
  squad:Array.from({length:18},(_,i)=>({number:i+1,player:{id:id*100+i+1,name:(i<11?team.roster[i]:team.bench[i-11])||team.name+' '+String(i+1).padStart(2,'0')},group:i<11?group(formation[i]):BENCH_ROLES[i-11],energy:100,knock:false,status:i<11?'on':'bench',minutes:0}))};
}
const byNumber=(state,num)=>state.squad[num-1];
function positioned(state){
 const lineup=FORMATIONS[state.formation].map((role,i)=>{const p=byNumber(state,state.slots[i]);return {player:p.player,position:{id:role,name:ROLE[role]},jersey_number:p.number};});
 return {lineup,formation:state.formation,players:formationPositions({lineup}).map(p=>({...p,player:byNumber(state,p.number).player,energy:byNumber(state,p.number).energy,knock:byNumber(state,p.number).knock}))};
}
// Each minute boundary models a stoppage. Half-time is outside the three in-play windows.
export function canSubstitute(state,minute,duration,pairs){
 if(!Number.isInteger(minute)||minute<1||minute>=duration)return 'Choose an in-match stoppage before full time.';
 if(!pairs.length||pairs.length>5-state.used)return 'Maximum five substitutions per team.';
 if(minute!==45&&state.lastWindow!==minute&&state.windows>=3)return 'All three in-play substitution windows used.';
 const outs=new Set(),ins=new Set();
 for(const p of pairs){
  const outgoing=state.squad.find(x=>x.number===p.out),incoming=state.squad.find(x=>x.number===p.in);
  if(outgoing?.status!=='on'||incoming?.status!=='bench'||outs.has(p.out)||ins.has(p.in))return 'Select distinct active players and unused bench players.';
  const idx=state.slots.indexOf(p.out),role=FORMATIONS[state.formation][idx];
  if((role===1)!==(incoming.group==='GK'))return 'Goalkeeper must replace a goalkeeper; outfield players replace outfield players.';
  outs.add(p.out);ins.add(p.in);
 }
 return null;
}
const snapshot=state=>({formation:state.formation,slots:[...state.slots],used:state.used,windows:state.windows,lastWindow:state.lastWindow,squad:state.squad.map(p=>({...p,energy:Math.round(p.energy)}))});
export function squadAtMinute(result,minute,side){return result.squads[Math.min(result.settings.duration,Math.max(0,Math.floor(minute)))][side==='away'?1:0];}
function autoPairs(state,minute,duration,losing){
 if(state.used>=5||(minute!==45&&state.windows>=3))return [];
 const active=state.slots.map(n=>byNumber(state,n));
 const hurts=active.filter(p=>p.knock);
 const scheduled=duration===90?[60,72,82].includes(minute):[25,35].includes(minute);
 if(!hurts.length&&!scheduled)return [];
 const sorted=[...active].filter(p=>p.knock||p.group!=='GK').sort((a,b)=>Number(b.knock)-Number(a.knock)||a.energy-b.energy);
 const bench=state.squad.filter(p=>p.status==='bench'),pairs=[];
 const limit=Math.min(5-state.used,scheduled?(losing?2:minute===82?2:1):Math.max(1,hurts.length));
 for(const p of sorted){
  if(pairs.length>=limit)break;
  if(!p.knock&&!scheduled)continue;
  const slot=state.slots.indexOf(p.number),role=group(FORMATIONS[state.formation][slot]);
  const q=bench.find(b=>b.group===role&&!pairs.some(pair=>pair.in===b.number))||bench.find(b=>(b.group==='GK')===(role==='GK')&&!pairs.some(pair=>pair.in===b.number));
  if(q)pairs.push({out:p.number,in:q.number});
 }
 return pairs;
}
const point=(x,y)=>[+clamp(x,0.1,119.8).toFixed(2),+clamp(y,0.1,79.9).toFixed(2)];
const weighted=(rng,array,weight)=>{
 const w=array.map(weight);const total=w.reduce((s,n)=>s+n,0);let choice=rng()*total;
 for(let i=0;i<array.length;i++){choice-=w[i];if(choice<=0)return array[i];}
 return array.at(-1);
};
export function simulateMatch(input,model){
 const settings=normalizeSettings(input), rng=randomSource(settings.seed), teams=[settings.home,settings.away];
 const ids=[90001,90002], states=teams.map((t,i)=>makeSquad(t,ids[i]));
 let formations=states.map(positioned);const squads=[];
 const events=[];let seq=0,possession=0;
 const goals=[0,0];
 function emit(i,minute,second,kind,fields={}){
  events.push({id:'SIM-'+(++seq),index:seq,period:minute<45?1:2,minute,second,
   team:{id:ids[i],name:teams[i].name},type:{name:kind},possession,simulated:true,...fields});
 }
 for(let i=0;i<2;i++)emit(i,0,0,'Starting XI',{tactics:{formation:Number(formations[i].formation),lineup:formations[i].lineup}});
 const half=settings.duration/2;
 for(let minute=0;minute<settings.duration;minute++){
  if(minute===Math.floor(half)&&settings.duration===90){
   for(let i=0;i<2;i++)if(teams[i].halftime!=='same'&&teams[i].halftime!==formations[i].formation){
    states[i].formation=teams[i].halftime;formations[i]=positioned(states[i]);
    emit(i,minute,0,'Tactical Shift',{tactics:{formation:Number(formations[i].formation),lineup:formations[i].lineup}});
   }
  }
  for(let i=0;i<2;i++){
   const state=states[i], side=i===0?'home':'away';
   // Halftime rest is modest; decisions are recorded before the next passage of play.
   if(minute===45)for(const p of state.squad)if(p.status==='on')p.energy=Math.min(100,p.energy+8);
   const plan=settings.subPlans.filter(w=>w.side===side&&w.minute===minute).flatMap(w=>w.pairs);
   const pairs=plan.length?plan:teams[i].autoSubs?autoPairs(state,minute,settings.duration,goals[i]<goals[1-i]):[];
   if(pairs.length){
    const issue=canSubstitute(state,minute,settings.duration,pairs);
    if(issue){if(plan.length)emit(i,minute,0,'Substitution Rejected',{reason:issue});}
    else {
     if(minute!==45&&state.lastWindow!==minute)state.windows++;
     state.lastWindow=minute;
     for(const pair of pairs){const outgoing=byNumber(state,pair.out),incoming=byNumber(state,pair.in);const reason=plan.length?'Manual':outgoing.knock?'Injury / knock':'Fatigue / tactical';
      state.slots[state.slots.indexOf(pair.out)]=pair.in;outgoing.status='off';incoming.status='on';state.used++;
      emit(i,minute,0,'Substitution',{player:outgoing.player,substitution:{replacement:incoming.player,reason,out_number:pair.out,in_number:pair.in}});
     }
     const updated=positioned(state);emit(i,minute,0,'Squad Update',{tactics:{formation:Number(updated.formation),lineup:updated.lineup}});
    }
   }
   formations[i]=positioned(state);
  }
  squads.push(states.map(snapshot));
  // Late score state changes risk; actual active squad's condition affects performance.
  const effective=teams.map((t,i)=>{const state=states[i],active=state.slots.map(n=>byNumber(state,n));
   const condition=active.reduce((sum,p)=>sum+p.energy-(p.knock?20:0),0)/11;
   const chasing=minute>=60&&goals[i]<goals[1-i],protecting=minute>=70&&goals[i]>goals[1-i];
   return {...t,strength:clamp(t.strength-(100-condition)*.35,15,99),risk:clamp(t.risk+(chasing?12:protecting?-9:0),0,100),press:clamp(t.press+(chasing?8:protecting?-5:0),0,100)};
  });
  // More tempo gives more short possession chains; stronger/higher-pressing teams
  // are a little more likely to recover the ball. No claim of physical calibration.
  const avgTempo=(teams[0].tempo+teams[1].tempo)/200;
  const chains=1+(rng()<.30+.67*avgTempo?1:0)+(rng()<avgTempo*.16?1:0);
  for(let chain=0;chain<chains;chain++){
   possession++;
   const w=effective.map((t,i)=>Math.max(1,t.strength+0.18*t.press+(i===0?2:0)));
   const i=rng()<w[0]/(w[0]+w[1])?0:1, t=effective[i], opponent=effective[1-i], state=formations[i];
   const p=state.players;
   let sec=Math.floor((chain/chains)*58),actor=weighted(rng,p,n=>(n.x<64?3:1)*(.5+n.energy/200)*(n.knock?.5:1));
   let loc=point(actor.x+(rng()-.5)*22,40+(actor.y-40)*(.65+t.width/100*.6)+(rng()-.5)*18);
   const count=3+Math.floor(rng()*5)-(t.risk>75?1:0);
   let lastComplete=true;
   for(let pass=0;pass<count;pass++){
    const desired=clamp(loc[0]+(rng()-.35)*28+t.risk*.12,8,107);
    const recipient=weighted(rng,p.filter(q=>q.id!==actor.id),q=>(.4+Math.max(0,2-Math.abs(q.x-desired)/28))*(.6+q.energy/250)*(q.knock?.6:1));
    const candidateX=clamp(loc[0]+(recipient.x-loc[0])*.45+(rng()-.32)*18+t.risk*.035,3,113);
    const candidateY=40+(recipient.y-40)*(.5+t.width/100*.95)+(rng()-.5)*(13+t.width*.12);
    const end=point(candidateX,candidateY);
    const distance=Math.hypot(end[0]-loc[0],end[1]-loc[1]);
    const success=clamp(.947+(t.strength-70)*.0023-(opponent.press/100)*.07-(t.risk/100)*.045-distance*.0019-(100-actor.energy)*.0012-(actor.knock?.07:0),.45,.97);
    lastComplete=rng()<success;
    sec=Math.min(58,sec+1+Math.floor(rng()*2));
    emit(i,minute,sec,'Pass',{player:actor.player,location:loc,pass:{recipient:recipient.player,end_location:end,length:+distance.toFixed(2),...(!lastComplete?{outcome:{name:'Incomplete'}}:{})}});
    if(!lastComplete)break;
    actor=recipient;loc=end;
    if(rng()<.25){const carry=point(loc[0]+rng()*8,loc[1]+(rng()-.5)*8);emit(i,minute,sec,'Carry',{player:actor.player,location:loc,carry:{end_location:carry}});loc=carry;}
   }
   // A completed sequence can turn into an attempt. Risk affects number of chances,
   // strength and the opponent's press affect shot creation; xG uses true shot geometry.
   const shapeAdjustment=(Number(state.formation.at(-1))-2)*.018-(Number(formations[1-i].formation[0])-4)*.014;
   const shootChance=clamp(.19+t.risk*.0023+(t.strength-opponent.strength)*.0014+(loc[0]>72?.095:0)-opponent.press*.00055+shapeAdjustment,.08,.52);
   if(lastComplete&&rng()<shootChance){
    actor=weighted(rng,p.filter(q=>q.x>60),q=>q.x/20*(.55+q.energy/220)*(q.knock?.6:1));
    const centrality=(1-t.width/100)*.22;
    const insideBox=rng()<clamp(.76+(t.strength-opponent.strength)*.002-t.risk*.0006,.55,.86);
    const shotX=clamp((insideBox?101+rng()*15:82+rng()*19)+(t.strength-opponent.strength)*.075,77,117);
    const shotY=40+(rng()-.5)*(insideBox?32+t.width*.08:47)*(1-centrality);
    const shot={type:{name:rng()<.12?'Other Set Piece':'Open Play'},body_part:{name:rng()<.15?'Head':rng()<.5?'Right Foot':'Left Foot'}};
    const location=point(shotX,shotY), probability=predict({location,shot},model);
    const goal=rng()<probability;
    shot.outcome={name:goal?'Goal':weighted(rng,['Saved','Blocked','Off Target','Post'],n=>({Saved:4,Blocked:2.3,'Off Target':3,Post:.35}[n]))};
    if(goal)goals[i]++;
    emit(i,minute,Math.min(59,sec+1),'Shot',{player:actor.player,location,shot,simulated_probability:probability});
   }
  }
  // Load accumulates per player, higher pressing/tempo and attacking runs cost energy.
  for(let i=0;i<2;i++){
   const state=states[i],t=effective[i];
   for(const number of state.slots){const p=byNumber(state,number),slot=state.slots.indexOf(number),role=group(FORMATIONS[state.formation][slot]);
    p.minutes++;p.energy=clamp(p.energy-(role==='GK'?.14:.25+t.tempo*.002+t.press*.002+(role==='FWD'?.08:0))-(p.knock?.18:0),18,100);
   }
   // A synthetic minor knock can impair performance; automatic coach can use a normal sub.
   if(minute>=12&&minute<settings.duration-2&&rng()<.0045+(100-Math.min(...state.slots.map(n=>byNumber(state,n).energy)))*.00007){
    const candidates=state.slots.map(n=>byNumber(state,n)).filter(p=>!p.knock&&p.group!=='GK');
    if(candidates.length){const p=weighted(rng,candidates,p=>1+(100-p.energy)/30);p.knock=true;emit(i,minute,59,'Injury / knock',{player:p.player,injury:{severity:'Minor knock (simulated)'}});}
   }
  }
 }
 events.sort((a,b)=>a.minute-b.minute||a.second-b.second||a.index-b.index);
 squads.push(states.map(snapshot));
 return {settings,events,squads,match:{match_id:'SIM-'+settings.seed,home_team:{home_team_id:ids[0],home_team_name:teams[0].name},away_team:{away_team_id:ids[1],away_team_name:teams[1].name},
 home_score:goals[0],away_score:goals[1],competition_stage:{name:'CUSTOM MATCH'},match_date:'SIMULATED',simulated:true}};
}
export function eventsAtMinute(result,minute){return result.events.filter(e=>e.minute+(e.second||0)/60<=minute);}
export function scenarioSeries(input,model,runs=50){
 const settings=normalizeSettings(input);const n=clamp(Math.floor(finite(runs,50)),1,200);
 let home=0,draw=0,away=0,goals=[0,0],xg=[0,0],rejected=0;
 for(let i=0;i<n;i++){
  const result=simulateMatch({...input,seed:settings.seed+'-trial-'+i},model),m=result.match;
  rejected+=Number(result.events.some(e=>e.type.name==='Substitution Rejected'));goals[0]+=m.home_score;goals[1]+=m.away_score;
  if(m.home_score>m.away_score)home++;else if(m.home_score<m.away_score)away++;else draw++;
  for(const e of result.events)if(e.type.name==='Shot'&&validLocation(e.location))xg[e.team.id===90001?0:1]+=e.simulated_probability;
 }
 return {runs:n,home,draw,away,rejected,averageGoals:goals.map(v=>v/n),averageXg:xg.map(v=>v/n)};
}
