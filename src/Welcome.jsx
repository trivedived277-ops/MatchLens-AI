import React,{useMemo} from 'react';
import BrandArtwork from './BrandArtwork.jsx';
import providerLogo from './assets/statsbomb-logo.png';
import {simulateMatch,DEFAULT_SETTINGS} from './simulator.js';
import {clubSource as clubData} from './clubs.js';
import {analyze,network,fmt,formationPositions,COMMIT} from './analytics.js';

export const BRAND_NAME='MatchLens AI';
export function Brand({onClick,compact=false,variant='secondary'}){
 const identity=<BrandArtwork variant={compact?'submark':variant} className={compact?'ml-mark ml-submark':'ml-mark ml-secondary'} decorative/>;
 return onClick?<button type="button" onClick={onClick} className={'ml-brand '+(compact?'compact':'')} aria-label="MatchLens AI home">{identity}</button>:<div className={'ml-brand '+(compact?'compact':'')}>{identity}</div>;
}
function Icon({type}){
 const paths={explore:<><path d="M4 18V6h16v12H4Z"/><path d="M12 6v12M4 10h3v4H4m16-4h-3v4h3"/><circle cx="12" cy="12" r="2.5"/></>,sim:<><path d="M4 19V5m0 14h16"/><path d="m7 14 4-5 4 3 5-7"/><circle cx="20" cy="5" r="1"/></>,model:<><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="6"/><path d="m9 12 2 2 4-4"/></>};
 return <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]}</svg>
}
function HeroVisual({model}){
 const demo=useMemo(()=>simulateMatch(DEFAULT_SETTINGS,model),[model]);
 const a=useMemo(()=>analyze(demo.events,demo.match.home_team.home_team_id,model),[demo,model]);
 const n=network(a.complete), nodes=new Map(n.nodes.map(v=>[v.id,v]));
 const shape=a.formations[0];
 return <div className="hero-visual" aria-label="Illustrative, synthetic MatchLens dashboard preview">
  <div className="hero-visual-top"><div><span className="hero-label"><i/> SYNTHETIC MATCH PREVIEW</span><h2>Tactical command centre</h2></div><span className="hero-faint">FULL TIME</span></div>
  <div className="hero-score"><div><b>{demo.settings.home.name}</b><small>4-3-3</small></div><strong>{demo.match.home_score}<span>:</span>{demo.match.away_score}</strong><div><b>{demo.settings.away.name}</b><small>4-2-3-1</small></div></div>
  <div className="hero-pitch">
   <svg viewBox="-2 -2 124 84" role="img" aria-label="Example nominal player formation with synthetic pass connections">
    <rect x="0" y="0" width="120" height="80" rx="2" fill="#172b22"/>
    {Array.from({length:10},(_,i)=><rect x={i*12} key={i} y="0" width="12" height="80" fill={i%2?'#1e3529':'#1a2d23'}/>)}
    <g fill="none" stroke="#748e7d" strokeWidth=".4"><rect x=".5" y=".5" width="119" height="79" rx="1"/><line x1="60" x2="60" y1=".5" y2="79.5"/><circle cx="60" cy="40" r="9.15"/><rect x=".5" y="18" width="18" height="44"/><rect x="101.5" y="18" width="18" height="44"/><rect x=".5" y="30" width="6" height="20"/><rect x="113.5" y="30" width="6" height="20"/></g>
    {n.edges.slice(0,12).map(e=>{const p=nodes.get(e.a),q=nodes.get(e.b);return <line key={e.a+':'+e.b} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#C5A059" strokeWidth={.4+e.count*.07} opacity=".5"/>})}
    {formationPositions(shape).map(p=><g key={p.id}><circle cx={p.x} cy={p.y} r="2.7" fill="#C5A059" stroke="#F4F2ED" strokeWidth=".3"/><text x={p.x} y={p.y+.9} fontSize="1.9" fontWeight="700" textAnchor="middle" fill="#0b0d10">{p.number}</text></g>)}
    {a.shots.slice(0,7).map(s=><circle key={s.id} cx={s.location[0]} cy={s.location[1]} r={.8+2.5*Math.sqrt(s.xg)} fill="#b9ead0" fillOpacity=".25" stroke="#b9ead0" strokeWidth=".3"/>)}
   </svg>
   <div className="hero-pitch-caption"><span>Formation & event overlay</span><span>Attack direction →</span></div>
  </div>
  <div className="hero-mini-kpis"><div><small>EXPECTED GOALS</small><strong>{fmt(a.totalXg,2)}</strong></div><div><small>PASS ACCURACY</small><strong>{fmt(a.completion,0)}%</strong></div><div><small>SHOTS</small><strong>{a.shots.length}</strong></div></div>
  <div className="hero-visual-bottom"><span>Illustrative simulation · not a real game</span><span>MatchLens xG model</span></div>
 </div>;
}
export default function Welcome({onNavigate,model}){
 const sample=model.sample, roc=model.evaluation.model.roc_auc;
 return <div className="welcome">
 <a className="skip-link" href="#welcome-main">Skip to main content</a>
 <header className="welcome-nav"><Brand onClick={()=>onNavigate('home')}/><nav aria-label="Main navigation"><a href="#platform" onClick={e=>{e.preventDefault();document.getElementById('platform')?.scrollIntoView({behavior:'smooth'})}}>Platform</a><a href="#centre" onClick={e=>{e.preventDefault();onNavigate('centre')}}>Match Centre</a><a href="#methodology" onClick={e=>{e.preventDefault();onNavigate('methodology')}}>Methodology</a><button className="welcome-cta small" onClick={()=>onNavigate('explore')}>Open Match Room <span>↗</span></button></nav></header>
 <main id="welcome-main" className="welcome-main" tabIndex={-1}>
 <section className="welcome-hero"><div className="hero-copy"><BrandArtwork variant="primary" className="ml-primary"/><div className="hero-pill"><i/> RESEARCH-DRIVEN FOOTBALL ANALYTICS</div>
  <h1>Read the game.<br/><em>See the unseen.</em></h1>
  <p className="hero-subtitle">MatchLens AI brings football intelligence into focus. Explore real match events, reconstruct tactical shapes and test your own match scenarios with an independently trained expected-goals model.</p>
  <div className="hero-ctas"><button className="welcome-cta" onClick={()=>onNavigate('explore')}>Explore real matches <span>↗</span></button><button className="welcome-secondary" onClick={()=>onNavigate('simulation')}>Open simulation lab <span>▷</span></button></div>
  <div className="hero-proof"><span>Real event data</span><span>Reproducible research</span><span>No account required</span></div></div>
  <HeroVisual model={model}/>
 </section>
 <section className="proof-strip" aria-label="Verified project metrics">
 <div><small>REAL MATCHES</small><b>{sample.matches}</b><span>UEFA Euro 2024</span></div>
 <div><small>MODEL SHOTS</small><b>{sample.shots.toLocaleString('en-US')}</b><span>Valid non-penalty sample</span></div>
 <div><small>HELD-OUT ROC-AUC</small><b>{fmt(roc,3)}</b><span>Discrimination, not accuracy</span></div>
 <div><small>CLUBS</small><b>{clubData.leagues.reduce((n,l)=>n+l.teams.length,0)}</b><span>Six leagues · 2026/27</span></div>
 </section>
 <section className="platform" id="platform"><div className="section-heading"><div><p className="eyebrow">THE PLATFORM</p><h2>Your match room.<br/>Four ways to investigate.</h2></div><p>For curious analysts, student researchers and football enthusiasts who want to understand how the game unfolds beyond the final score.</p></div>
 <div className="platform-grid">{[['explore','01','Match intelligence','Navigate real match events. Compare expected goals, shot quality, passing connectivity, formations and on-ball player activity.','Explore matches'],['simulation','02','Tactical sandbox','Create your own teams, choose formations and tactical tendencies, manage a named substitute bench, replay synthetic matches and compare 50 what-if trials.','Build a simulation'],['clubs','03','Club Match Lab','Choose named clubs from six European leagues. Build your own cross-league or domestic hypothetical matchup with neutral editable tactics.','Choose clubs'],['centre','04','Match Centre','Browse refreshable, attributed 2026/27 league fixtures and recorded results. See clear coverage limits for additional competitions and live feeds.','Follow matches']].map(([route,num,title,description,cta],i)=><article className="platform-card" key={route}><div className="card-cap"><div className="platform-icon"><Icon type={['explore','sim','model','explore'][i]}/></div><span>{num} / 04</span></div><h3>{title}</h3><p>{description}</p><button className="card-link" onClick={()=>onNavigate(route)}>{cta}<span>↗</span></button></article>)}</div></section>
 <section className="honesty-banner"><div><p className="eyebrow">BUILT FOR UNDERSTANDING</p><h2>Transparent by design.</h2><p>Historical match data is sourced from StatsBomb Open Data. Custom matches contain synthetic events and illustrative tactics, not forecasts of real teams. New competition training is added only when verified event data is available.</p></div><button className="welcome-secondary" onClick={()=>onNavigate('methodology')}>Read methodology <span>↗</span></button></section>
 </main>
 <footer className="welcome-footer"><div><Brand onClick={()=>onNavigate('home')} compact/><p>Independent non-commercial research showcase.</p></div><div className="footer-credit"><img src={providerLogo} alt="StatsBomb logo"/><div><strong>Data: StatsBomb Open Data</strong><small>Not endorsed by StatsBomb. <a href={'https://github.com/hudl/open-data/blob/'+COMMIT+'/LICENSE.pdf'} target="_blank" rel="noreferrer">Data terms ↗</a></small></div></div><span className="footer-release">Research edition · v0.5</span></footer>
 </div>;
}
