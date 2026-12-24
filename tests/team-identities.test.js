import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=new URL('../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root));
const manifest=JSON.parse(read('src/data/team-identities.json'));
const leagues=JSON.parse(read('src/data/clubs.json')).leagues;
const realClubs=new Set(leagues.flatMap(l=>l.teams));
test('57 licensed assets map to exact supported club / national identities; other clubs retain fallback',()=>{
 const clubs=Object.entries(manifest).filter(([,x])=>x.kind==='club identity artwork');
 const flags=Object.entries(manifest).filter(([,x])=>x.kind.startsWith('national flag'));
 assert.equal(realClubs.size,114);assert.equal(clubs.length,33);assert.equal(flags.length,24);
 for(const [name,x] of clubs){
  assert.ok(realClubs.has(name));assert.ok(x.source.startsWith('https://commons.wikimedia.org/'));
  assert.ok(['Public domain','CC BY-SA 4.0','CC BY-SA 3.0','CC BY 4.0'].includes(x.license));
  assert.ok(x.author&&x.licenseUrl);
  const b=read('src/assets/team-identities/'+x.file);assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 }
 for(const [,x] of flags){assert.equal(x.license,'MIT');assert.ok(x.source.startsWith('https://github.com/lipis/flag-icons/'));assert.match(read('src/assets/team-identities/'+x.file).toString(),/<svg/);}
 assert.ok(!manifest['FC Barcelona']);assert.ok(manifest['AC Milan']);
 assert.match(read('src/assets/team-identities/FLAG-ICONS-LICENSE.txt').toString(),/MIT License/);
});
test('favicon references precisely the source sheet, original image bytes are retained',()=>{
 const html=read('index.html').toString();
 const b64=html.match(/href="data:image\/svg\+xml;base64,([^"]+)"/)[1];
 const svg=Buffer.from(b64,'base64').toString();
 assert.match(svg,/viewBox="985 820 222 214"/);
 const jpg=Buffer.from(svg.match(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/)[1],'base64');
 assert.deepEqual(jpg,read('src/assets/matchlens-brand-sheet.jpg'));
});
