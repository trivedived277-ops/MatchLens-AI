import React,{useState} from 'react';
import {clubSource as clubData} from './clubs.js';
import TeamIdentity from './TeamIdentity.jsx';
const total=clubData.leagues.reduce((n,l)=>n+l.teams.length,0);
export default function ClubLab({onChoose}){
 const [homeLeague,setHomeLeague]=useState('ITA'),[awayLeague,setAwayLeague]=useState('ESP'),[home,setHome]=useState('AC Milan'),[away,setAway]=useState('FC Barcelona'),[issue,setIssue]=useState('');
 const chooseLeague=(side,id)=>{const league=clubData.leagues.find(l=>l.id===id);if(!league)return;if(side==='home'){setHomeLeague(id);setHome(league.teams[0])}else{setAwayLeague(id);setAway(league.teams[0])}};
 return <div className="club-lab"><section className="sim-intro"><p className="eyebrow">CLUB MATCH LAB · {clubData.season}</p><h2>Choose your dream fixture.</h2><p>{total} named clubs across the Premier League, La Liga, Bundesliga, Serie A, Ligue 1 and Primeira Liga. Compare across leagues or simulate a domestic matchup. Club identities are real; tactical inputs, squads and results are hypothetical.</p></section>
 <div className="club-leagues">{clubData.leagues.map(l=><div key={l.id}><b>{l.name}</b><span>{l.teams.length} clubs</span><small>{l.country}</small></div>)}</div>
 <form onSubmit={e=>{e.preventDefault();try{onChoose(homeLeague,home,awayLeague,away);setIssue('')}catch(err){setIssue(err.message)}}}>
 <div className="grid club-grid">{[['home',homeLeague,home,setHome],['away',awayLeague,away,setAway]].map(([side,id,team,setTeam])=><section className="panel club-card" key={side}>
 <TeamIdentity name={team} kind="club" className="club-identity"/><p className="eyebrow">{side.toUpperCase()} CLUB</p><h2>{team}</h2><label className="field">LEAGUE<select value={id} onChange={e=>chooseLeague(side,e.target.value)}>{clubData.leagues.map(l=><option value={l.id} key={l.id}>{l.name}</option>)}</select></label>
 <label className="field">CLUB<select value={team} onChange={e=>setTeam(e.target.value)}>{clubData.leagues.find(l=>l.id===id).teams.map(t=><option key={t} value={t}>{t}</option>)}</select></label></section>)}</div>
 {issue&&<p role="alert" className="sim-error">{issue}</p>}<div className="panel club-ready"><div><b>Configure tactics before kick-off</b><p className="subnote">Neutral default squad ratings (75). No claim of current club strength or real squad lineup.</p></div><button type="submit" className="sim-primary">Configure matchup ↗</button></div></form>
 <p className="subnote">Club identity list: <a href={clubData.source+'/tree/'+clubData.commit+'/2026-27'} target="_blank" rel="noreferrer">OpenFootball {clubData.season} public-domain fixtures</a>. Verified freely licensed team artwork is shown when available; other clubs use non-official monograms. Source credits below.</p></div>
}
