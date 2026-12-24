export const COMMIT = '4b73468fc5b0f1950f9f66fada70ad3a4f9327cb';
export const DATA = `https://raw.githubusercontent.com/hudl/open-data/${COMMIT}/data/`;
export const fmt = (n, digits=1) => Number.isFinite(n) ? n.toFixed(digits) : '—';
export const validLocation = p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && p[0]>=0 && p[0]<=120 && p[1]>=0 && p[1]<=80;
export const nameOf = e => e?.player?.name || 'Unknown';
export const shortName = name => name.split(' ').slice(-1)[0];
export const isMatchEvent = e => e.period >= 1 && e.period < 5;
export const isNonPenalty = e => e.shot?.type?.name !== 'Penalty';
export function features(e){
  const [x,y]=e.location, dx=Math.max(.01,120-x);
  return [Math.hypot(dx,40-y), Math.abs(Math.atan2(44-y,dx)-Math.atan2(36-y,dx)), Number(e.shot?.body_part?.name==='Head'),Number(e.shot?.type?.name==='Open Play')];
}
export function predict(e,m){
  if(!validLocation(e.location)||!isNonPenalty(e)) return null;
  const f=features(e);
  const z=m.intercept+f.reduce((a,v,i)=>a+(v-m.mean[i])/m.scale[i]*m.coef[i],0);
  return 1/(1+Math.exp(-z));
}
export function analyze(events,team,model){
  const list=events.filter(e=>e.team?.id===team && isMatchEvent(e));
  const shots=list.filter(e=>e.type?.name==='Shot'&&validLocation(e.location)).map(e=>({...e, xg:predict(e,model),goal:e.shot?.outcome?.name==='Goal'}));
  const passes=list.filter(e=>e.type?.name==='Pass'&&validLocation(e.location)&&validLocation(e.pass?.end_location));
  const complete=passes.filter(e=>!e.pass.outcome);
  const totalXg=shots.reduce((n,s)=>n+(s.xg??0),0);
  const providerXg=shots.filter(isNonPenalty).reduce((n,s)=>n+(s.shot?.statsbomb_xg??0),0);
  const attackingThird=complete.filter(e=>e.pass.end_location[0]>=80).length;
  const progressive=complete.filter(e=>e.pass.end_location[0]-e.location[0]>=10).length;
  const wide=complete.filter(e=>e.pass.end_location[1]<20||e.pass.end_location[1]>60).length;
  const long=passes.filter(e=>Math.hypot(e.pass.end_location[0]-e.location[0],e.pass.end_location[1]-e.location[1])>=30).length;
  const players=Array.from(new Map(list.flatMap(e=>[...(e.player?.id?[e.player]:[]),...(e.simulated&&e.tactics?.lineup?e.tactics.lineup.map(p=>p.player):[])]).map(p=>[p.id,p])).values()).sort((a,b)=>a.name.localeCompare(b.name));
  const formations=list.filter(e=>(['Starting XI','Tactical Shift'].includes(e.type?.name)||(e.simulated&&e.type?.name==='Squad Update'))&&e.tactics?.formation).map(e=>({minute:e.minute,second:e.second??0,formation:String(e.tactics.formation),lineup:e.tactics.lineup??[],type:e.type.name}));
  return {list,shots,passes,complete,players,formations,totalXg,providerXg,attackingThird,progressive,wide,long,completion:passes.length?100*complete.length/passes.length:0,
    goals:shots.filter(s=>s.goal).length,onTarget:shots.filter(s=>['Goal','Saved','Saved to Post'].includes(s.shot?.outcome?.name)).length};
}
export function network(complete){
  const nodes=new Map(),edges=new Map();
  function add(p,loc){if(!p?.id||!validLocation(loc))return;const n=nodes.get(p.id)||{id:p.id,name:p.name,x:0,y:0,count:0};n.x+=loc[0];n.y+=loc[1];n.count++;nodes.set(p.id,n);}
  for(const e of complete){const a=e.player,b=e.pass?.recipient;if(!a?.id||!b?.id)continue;add(a,e.location);add(b,e.pass.end_location);const key=[a.id,b.id].sort((x,y)=>x-y).join(':');const edge=edges.get(key)||{a:a.id,b:b.id,count:0};edge.count++;edges.set(key,edge);}
  return {nodes:[...nodes.values()].map(n=>({...n,x:n.x/n.count,y:n.y/n.count})),edges:[...edges.values()].sort((a,b)=>b.count-a.count)};
}
export function heatmap(events,player,cols=12,rows=8){
  const counts=Array(cols*rows).fill(0);let total=0;
  for(const e of events){if(e.player?.id!==player||!['Pass','Carry','Shot','Dribble','Ball Receipt*'].includes(e.type?.name)||!validLocation(e.location))continue;const x=Math.min(cols-1,Math.floor(e.location[0]/120*cols)),y=Math.min(rows-1,Math.floor(e.location[1]/80*rows));counts[y*cols+x]++;total++;}
  return {counts,cols,rows,total,max:Math.max(1,...counts)};
}
export function formationNature(value){
  const rows=String(value).split('').map(Number),label=rows.join('-');
  const descriptions={'4-3-3':'Four defenders, three midfielders and three forwards. Provides wide attacking outlets.','4-2-3-1':'Four defenders with a double midfield pivot and three players behind a striker.','3-4-3':'Three central defenders, a four-player midfield line and three attackers. Wide midfield roles often supply width.','3-5-2':'Three defenders, five midfielders and two strikers. A numerically strong central midfield structure.','4-4-2':'Two banks of four behind two forwards. A balanced, symmetrical base shape.','5-3-2':'Five-player defensive line, three midfielders and two forwards. A deeper-looking base structure.','4-1-4-1':'A single holding midfielder between a four-player defense and four-player midfield line.'};
  return {label,rows,description:descriptions[label]||`Nominal outfield lines: ${label}. Actual attacking/defending behavior must be inferred from observed events.`};
}
export function formationPositions(formation) {
  if(!formation)return [];
  // StatsBomb positional roles, not actual tracking positions. Attack to the right.
  const pos={1:[8,40],2:[28,68],3:[27,55],4:[27,40],5:[27,25],6:[28,12],7:[46,70],8:[46,10],9:[47,54],10:[47,40],11:[47,26],12:[63,68],13:[63,56],14:[63,40],15:[63,24],16:[63,12],17:[82,68],18:[82,53],19:[82,40],20:[82,27],21:[82,12],22:[101,55],23:[101,40],24:[101,25],25:[94,40]};
  return formation.lineup.filter(p=>pos[p.position?.id]).map(p=>({id:p.player.id,name:p.player.name,number:p.jersey_number,role:p.position.name,x:pos[p.position.id][0],y:pos[p.position.id][1]}));
}
export function cumulative(shots,horizon=90){
  let total=0;const arr=[{minute:0,value:0}];
  for(const s of shots.slice().sort((a,b)=>a.minute-b.minute||a.second-b.second)){if(s.xg===null)continue;const minute=s.minute+(s.second??0)/60;arr.push({minute,value:total});total+=s.xg;arr.push({minute,value:total});}
  arr.push({minute:horizon,value:total});return arr;
}
