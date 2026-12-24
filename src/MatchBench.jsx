import React,{useEffect,useState} from 'react';
import {squadAtMinute,canSubstitute} from './simulator.js';

const timeLabel=m=>`${m}′${m===45?' HT':''}`;
export default function MatchBench({result,minute,playing,onSubstitute}){
 const [side,setSide]=useState('home'),[out,setOut]=useState(''),[incoming,setIncoming]=useState(''),[pairs,setPairs]=useState([]),[issue,setIssue]=useState('');
 const state=squadAtMinute(result,minute,side),team=result.settings[side];
 const active=state.slots.map(n=>state.squad[n-1]);
 const bench=state.squad.filter(p=>p.status==='bench');
 const next=Math.floor(minute)+1;
 const disabled=playing||next>=result.settings.duration;
 const reset=()=>{setPairs([]);setOut('');setIncoming('');setIssue('')};
 useEffect(reset,[side,minute,result]);
 function queue(){
  const candidate=[...pairs,{out:Number(out),in:Number(incoming)}],error=canSubstitute(state,next,result.settings.duration,candidate);
  if(error){setIssue(error);return}setPairs(candidate);setOut('');setIncoming('');setIssue('');
 }
 function apply(){
  try{onSubstitute(side,next,pairs);reset()}catch(err){setIssue(err.message)}
 }
 const timeline=result.events.filter(e=>e.minute+(e.second||0)/60<=minute&&['Substitution','Substitution Rejected','Injury / knock'].includes(e.type.name));
 return <section className="match-bench" aria-label="Match-day bench and substitutions">
  <div className="panel-head"><div><h2>Touchline & squad management</h2><p>Substitute during a simulated stoppage; fatigue affects the engine.</p></div><div className="side-control" role="group" aria-label="Manage team"><button className={side==='home'?'active':''} onClick={()=>setSide('home')}>Home bench</button><button className={side==='away'?'active':''} onClick={()=>setSide('away')}>Away bench</button></div></div>
  <div className="bench-counters"><div><span>TEAM</span><b>{team.name}</b></div><div><span>SUBSTITUTIONS</span><b>{state.used}/5</b></div><div><span>IN-PLAY WINDOWS</span><b>{state.windows}/3</b></div><div><span>AVG CONDITION</span><b>{Math.round(active.reduce((n,p)=>n+p.energy,0)/active.length)}%</b></div></div>
  <div className="bench-grid"><div><h3>On the pitch <small>11 players</small></h3><div className="squad-list">{active.map(p=><div className="squad-row" key={p.number}><span className="squad-number">{p.number}</span><span>{p.player.name}<small>{p.group} · {p.minutes} min{p.knock?' · KNOCK':''}</small></span><div className="energy-meter"><b>{p.energy}%</b><div className="bar"><i style={{width:`${p.energy}%`,background:p.energy<55?'#e6b76a':'#85f3b2'}}/></div></div></div>)}</div></div>
  <div><h3>Named bench <small>{bench.length} available</small></h3><div className="squad-list">{state.squad.slice(11).map(p=><div className="squad-row" key={p.number}><span className="squad-number">{p.number}</span><span>{p.player.name}<small>{p.group}</small></span><span className="squad-status">{p.status==='bench'?'Available':p.status==='on'?'On pitch':'Subbed off'}</span></div>)}</div>
  <h3>Exited players</h3><div className="squad-list">{state.squad.filter(p=>p.status==='off').length?state.squad.filter(p=>p.status==='off').map(p=><div className="squad-row" key={p.number}><span className="squad-number">{p.number}</span><span>{p.player.name}<small>{p.minutes} min played</small></span><span className="squad-status">Off · no return</span></div>):<p className="subnote">No players taken off yet.</p>}</div></div></div>
  <div className="bench-intervention"><div className="panel-head"><div><h3>Make a substitution</h3><p>{disabled?(playing?'Pause the match to make changes.':'Full time. Rewind to create an alternative continuation.'):`At the next modeled stoppage: ${timeLabel(next)}`}</p></div><span className="badge sim-badge">{team.autoSubs?'AUTO COACH ON':'MANUAL COACH'}</span></div>
  <div className="sim-form-row"><label className="field">PLAYER OFF<select aria-label="Player off" disabled={disabled} value={out} onChange={e=>setOut(e.target.value)}><option value="">Select active player</option>{active.filter(p=>!pairs.some(q=>q.out===p.number)).map(p=><option key={p.number} value={p.number}>{p.player.name} · {p.energy}%{p.knock?' · knock':''}</option>)}</select></label><label className="field">PLAYER ON<select aria-label="Player on" disabled={disabled} value={incoming} onChange={e=>setIncoming(e.target.value)}><option value="">Select unused substitute</option>{bench.filter(p=>!pairs.some(q=>q.in===p.number)).map(p=><option key={p.number} value={p.number}>{p.player.name} · {p.group}</option>)}</select></label></div>
  <div className="sim-actions"><button className="sim-secondary" disabled={disabled||!out||!incoming||pairs.length>=5-state.used} onClick={queue}>Queue change</button><button className="sim-primary" disabled={disabled||!pairs.length} onClick={apply}>Confirm substitutions ({pairs.length})</button></div>
  {pairs.map((p,i)=><div key={p.out} className="queued-sub"><span>↓ {state.squad[p.out-1].player.name} → ↑ {state.squad[p.in-1].player.name}</span><button className="sim-secondary" onClick={()=>setPairs(prev=>prev.filter((_,j)=>j!==i))}>Remove</button></div>)}
  {issue&&<p className="sim-error" role="alert">{issue}</p>}<p className="subnote">Batch changes share one window; halftime is free of window count. Rewinding and confirming creates a different future while preserving prior events. No returned substitutes. Minor knocks affect condition; serious injury protocols/extra time not modeled. <a href="https://theifab.com/laws/latest/the-players/" target="_blank" rel="noreferrer">IFAB Law 3 ↗</a></p></div>
  <h3>Touchline log</h3><div className="bench-log">{timeline.length?timeline.slice().reverse().map(e=><div key={e.id}><b>{e.minute}′</b><span>{e.team.name} · {e.substitution?`↓ ${e.player.name} / ↑ ${e.substitution.replacement.name} · ${e.substitution.reason}`:e.reason||`${e.player.name} · minor knock`}</span></div>):<p className="subnote">No substitution or injury events yet.</p>}</div>
 </section>
}
