import React from 'react';
import manifest from './data/team-identities.json';
import flagLicense from './assets/team-identities/FLAG-ICONS-LICENSE.txt?raw';
const artwork=import.meta.glob('./assets/team-identities/*.{png,svg}',{query:'?inline',import:'default',eager:true});
const initials=name=>String(name||'?').trim().split(/\s+/).filter(Boolean).map(s=>s[0]).join('').slice(0,3).toUpperCase()||'?';
export function identityFor(name,kind='club'){
 const entry=manifest[name];
 if(kind==='custom'||!entry||kind==='club'&&entry.kind!=='club identity artwork'||kind==='national'&&!entry.kind.startsWith('national flag'))return null;
 return {...entry,url:artwork['./assets/team-identities/'+entry.file]};
}
export default function TeamIdentity({name,kind='club',className=''}){
 const id=identityFor(name,kind),label=id?(kind==='national'?name+' national flag (not federation crest)':name+' identified artwork'):(name+' non-official monogram');
 return <span className={'team-identity '+className+(id?.url?' has-art':' no-art')+(kind==='national'&&id?.url?' national-flag':'')} role="img" aria-label={label} title={label} data-team-identity={id?.url?(kind==='national'?'flag':'artwork'):'monogram'}>
 {id?.url?<img src={id.url} alt="" loading="lazy"/>:initials(name)}
 </span>
}
export function IdentityCredits(){
 const clubs=Object.entries(manifest).filter(([,v])=>v.kind==='club identity artwork'),flags=Object.entries(manifest).filter(([,v])=>v.kind.startsWith('national flag'));
 return <details className="identity-credits"><summary>Team artwork & image credits ({clubs.length} club identities · {flags.length} flags)</summary>
 <p>Club marks identify their respective teams only; this independent project has no club or federation endorsement. Only file-specific Commons public-domain or Creative Commons artwork is included. Some are simplified logos. Other clubs and synthetic teams use non-official monograms. National flags are not federation crests.</p>
 <ul>{clubs.map(([name,v])=><li key={name}><b>{name}</b>: <a href={v.source} target="_blank" rel="noreferrer">source file</a> · {v.author} · <a href={v.licenseUrl} target="_blank" rel="noreferrer">{v.license}</a>. Unmodified Wikimedia thumbnail.</li>)}</ul>
 <p>Flags: <a href="https://github.com/lipis/flag-icons" target="_blank" rel="noreferrer">flag-icons</a>, MIT, Panayiotis Lipiridis and contributors.</p><details><summary>MIT license notice</summary><pre className="license-notice">{flagLicense}</pre></details>
 </details>
}
