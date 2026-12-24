import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_SETTINGS,FORMATIONS,simulateMatch,eventsAtMinute,scenarioSeries,normalizeSettings,squadAtMinute,canSubstitute} from '../src/simulator.js';
import {analyze,network,formationPositions,heatmap,validLocation,predict} from '../src/analytics.js';
const model=JSON.parse(readFileSync(new URL('../src/data/xg-model.json',import.meta.url),'utf8'));
const fresh=()=>structuredClone(DEFAULT_SETTINGS);
test('same seed and tactics reproduce entire match, new seed changes events',()=>{
 const a=simulateMatch(fresh(),model),b=simulateMatch(fresh(),model);
 assert.deepEqual(a,b);
 assert.notDeepEqual(a.events,simulateMatch({...fresh(),seed:'different'},model).events);
});
test('all supported formations have eleven unique nominal positions, no invisible roles',()=>{
 for(const f of Object.keys(FORMATIONS)){
  const settings=fresh();settings.home.formation=f;const r=simulateMatch(settings,model);
  const start=r.events.find(e=>e.team.id===90001&&e.type.name==='Starting XI');
  assert.equal(start.tactics.lineup.length,11);
  assert.equal(formationPositions(start.tactics).length,11);
  assert.equal(new Set(start.tactics.lineup.map(p=>p.position.id)).size,11);
 }
});
test('simulation produces valid locations, unique events and exact score from synthetic goals',()=>{
 const r=simulateMatch(fresh(),model);
 assert.equal(new Set(r.events.map(e=>e.id)).size,r.events.length);
 for(const e of r.events){assert.equal(e.simulated,true);assert.ok(e.minute>=0&&e.minute<90);if(e.location)assert.ok(validLocation(e.location));if(e.pass)assert.ok(validLocation(e.pass.end_location));if(e.shot)assert.equal(e.simulated_probability,predict(e,model));}
 const a=[90001,90002].map(id=>analyze(r.events,id,model));
 assert.equal(a[0].goals,r.match.home_score);assert.equal(a[1].goals,r.match.away_score);
 assert.ok(a.every(t=>t.shots.length>0&&t.passes.length>0&&network(t.complete).nodes.length>0&&t.players.length>=11&&t.players.length<=16));
 assert.ok(a.some(t=>t.players.some(p=>heatmap(t.list,p.id).total>0)));
});
test('halftime formation switch is visible only from minute 45 and replay does not leak future goals',()=>{
 const s=fresh();s.home.halftime='352';const r=simulateMatch(s,model);
 const early=analyze(eventsAtMinute(r,44),90001,model),late=analyze(eventsAtMinute(r,45),90001,model);
 assert.deepEqual(early.formations.map(f=>f.formation),['433']);
 assert.deepEqual(late.formations.map(f=>f.formation),['433','352']);
 assert.equal(analyze(eventsAtMinute(r,0),90001,model).goals,0);
 assert.equal(analyze(eventsAtMinute(r,90),90001,model).goals,r.match.home_score);
});
test('custom 11 player roster works; invalid roster and duplicate team names rejected',()=>{
 const s=fresh();s.home.roster=Array.from({length:11},(_,i)=>'Player '+(i+1)).join(', ');
 const r=simulateMatch(s,model);const lineup=r.events[0].tactics.lineup;
 assert.equal(lineup[10].player.name,'Player 11');assert.equal(lineup.length,11);
 s.home.roster='Only one';assert.throws(()=>normalizeSettings(s),/11 player names/);
 s.home.roster='';s.home.name=s.away.name;assert.throws(()=>normalizeSettings(s),/distinct team names/);
});
test('45-minute match contains first-period events only',()=>{
 const s=fresh();s.duration=45;s.home.halftime='352';const r=simulateMatch(s,model);
 assert.equal(r.settings.duration,45);assert.ok(r.events.every(e=>e.minute<45&&e.period===1));assert.equal(r.events.filter(e=>e.type.name==='Tactical Shift').length,0);
});
test('50-run what-if series is reproducible and frequencies sum to runs',()=>{
 const a=scenarioSeries(fresh(),model,50);assert.deepEqual(a,scenarioSeries(fresh(),model,50));assert.equal(a.home+a.draw+a.away,50);assert.ok(a.averageGoals.every(Number.isFinite));assert.ok(a.averageXg.every(Number.isFinite));
});
test('chosen tempo and width change generated behavior over paired seeds',()=>{
 let slow=0,fast=0,narrow=0,wide=0,narrowTotal=0,wideTotal=0;
 for(let n=0;n<12;n++){const s=fresh();s.seed='paired-'+n;s.home.tempo=0;s.away.tempo=0;s.home.width=0;let lo=analyze(simulateMatch(s,model).events,90001,model);slow+=lo.passes.length;narrow+=lo.wide;narrowTotal+=lo.complete.length;
 s.home.tempo=100;s.away.tempo=100;s.home.width=100;let hi=analyze(simulateMatch(s,model).events,90001,model);fast+=hi.passes.length;wide+=hi.wide;wideTotal+=hi.complete.length}
 assert.ok(fast>slow);assert.ok(wide/wideTotal>narrow/narrowTotal);
});

const manual=()=>{const s=fresh();s.home.autoSubs=false;s.away.autoSubs=false;return s};
const sub=(minute,pairs,side='home')=>({minute,side,pairs:pairs.map(([out,inn])=>({out,in:inn}))});
test('five substitutes, three non-halftime windows, batch and halftime exception; no return',()=>{
 const s=manual();s.subPlans=[sub(20,[[2,13],[3,14]]),sub(45,[[7,15]]),sub(60,[[8,16]]),sub(70,[[9,17]]),sub(80,[[10,18]])];
 const r=simulateMatch(s,model),state=squadAtMinute(r,90,'home');
 assert.equal(state.used,5);assert.equal(state.windows,3);
 assert.deepEqual(r.events.filter(e=>e.team.id===90001&&e.type.name==='Substitution').map(e=>e.minute),[20,20,45,60,70]);
 assert.equal(r.events.filter(e=>e.type.name==='Substitution Rejected').length,1);
 assert.equal(state.squad[1].status,'off');assert.equal(state.squad[12].status,'on');
 assert.ok(canSubstitute(squadAtMinute(r,60,'home'),70,90,[{out:7,in:15}]));
});
test('fourth non-halftime window rejected even with an unused fifth substitute',()=>{
 const s=manual();s.subPlans=[sub(20,[[2,13]]),sub(30,[[3,14]]),sub(40,[[7,15]]),sub(60,[[8,16]]),sub(45,[[9,17]])];
 const r=simulateMatch(s,model),end=squadAtMinute(r,90,'home');
 assert.equal(end.windows,3);assert.equal(end.used,4);assert.match(r.events.find(e=>e.type.name==='Substitution Rejected').reason,/windows/);
});
test('manual change preserves all earlier events, changes subsequent active players and improves slot condition',()=>{
 const s=manual(),baseline=simulateMatch(s,model);s.subPlans=[sub(60,[[7,15]])];const r=simulateMatch(s,model);
 assert.deepEqual(r.events.filter(e=>e.minute<60),baseline.events.filter(e=>e.minute<60));
 const before=squadAtMinute(r,59,'home'),after=squadAtMinute(r,60,'home');
 assert.ok(before.squad[6].energy<95);assert.equal(after.squad[14].energy,100);assert.equal(after.squad[6].minutes,60);
 const old=before.squad[6].player.id,entrant=after.squad[14].player.id;
 const play=r.events.filter(e=>e.minute>=60&&['Pass','Carry','Shot'].includes(e.type.name));
 assert.ok(play.every(e=>e.player?.id!==old&&e.pass?.recipient?.id!==old));assert.ok(play.some(e=>e.player?.id===entrant||e.pass?.recipient?.id===entrant));
 assert.notDeepEqual(r.events.filter(e=>e.minute>=60),baseline.events.filter(e=>e.minute>=60));
 assert.equal(squadAtMinute(r,90,'home').squad[14].minutes,30);
});
test('automatic coach selects fresh players and respects windows, both sides; snapshots and every event have valid active participants',()=>{
 for(let seed=0;seed<20;seed++){
  const r=simulateMatch({...fresh(),seed:'auto-'+seed},model);
  for(const side of ['home','away']){const final=squadAtMinute(r,90,side);assert.ok(final.used>0&&final.used<=5&&final.windows<=3);assert.equal(final.slots.length,11);assert.equal(new Set(final.slots).size,11);assert.equal(final.squad.reduce((n,p)=>n+p.minutes,0),990);assert.ok(final.squad.every(p=>p.energy>=18&&p.energy<=100));}
  for(const e of r.events.filter(e=>['Pass','Carry','Shot'].includes(e.type.name))){const state=squadAtMinute(r,e.minute,e.team.id===90001?'home':'away');const ids=state.slots.map(n=>state.squad[n-1].player.id);assert.ok(ids.includes(e.player.id));if(e.pass)assert.ok(ids.includes(e.pass.recipient.id));}
 }
});
test('keeper-only role match, repeated participants and invalid bench names rejected',()=>{
 const s=manual();const r=simulateMatch(s,model),state=squadAtMinute(r,10,'home');
 assert.match(canSubstitute(state,11,90,[{out:1,in:13}]),/Goalkeeper/);
 assert.match(canSubstitute(state,11,90,[{out:3,in:12}]),/Goalkeeper/);
 assert.match(canSubstitute(state,11,90,[{out:2,in:13},{out:3,in:13}]),/distinct/);
 assert.equal(canSubstitute(state,11,90,[{out:1,in:12}]),null);
 s.home.bench='only one';assert.throws(()=>normalizeSettings(s),/7 substitute names/);
 s.home.bench=Array.from({length:7},(_,i)=>'Sub '+i).join(',');const custom=simulateMatch(s,model);assert.equal(custom.squads[0][0].squad[11].player.name,'Sub 0');
});
test('halftime formation shift preserves substitutions made in first half and current board reflects replacements',()=>{
 const s=manual();s.home.halftime='352';s.subPlans=[sub(20,[[2,13]])];const r=simulateMatch(s,model),a=analyze(eventsAtMinute(r,45),90001,model);
 assert.equal(a.formations.at(-1).formation,'352');assert.ok(a.formations.at(-1).lineup.some(p=>p.jersey_number===13));assert.ok(!a.formations.at(-1).lineup.some(p=>p.jersey_number===2));
});
test('minor knocks are synthetic and automatic coach can replace affected players',()=>{
 let knocks=0,replacements=0;for(let seed=0;seed<35;seed++){const r=simulateMatch({...fresh(),seed:'knock-'+seed},model);for(const e of r.events){if(e.type.name==='Injury / knock'){knocks++;assert.equal(e.simulated,true);}if(e.substitution?.reason==='Injury / knock')replacements++;}}
 assert.ok(knocks>0&&replacements>0);
});
