"""Download explicitly mapped Wikimedia club identity assets and MIT national flags.
No scraping of proprietary crest libraries. Check file-specific metadata before use.
Re-run only when intentionally refreshing the vetted source manifest.
"""
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.parse import urlencode,urlparse
from concurrent.futures import ThreadPoolExecutor
from html import unescape
import re,json,base64
root=Path(__file__).resolve().parents[1]
asset=root/'src/assets/team-identities'
asset.mkdir(parents=True,exist_ok=True)
HEADERS={'User-Agent':'MatchLensAI/0.5 non-commercial football research, source attribution'}
FLAGS_COMMIT='0b7f5e045459dcbe10dcfa81cd8d4a03d47f3499'
# Independently verify license fields on the primary file page/API; skip doubtful or
# non-free assets. Not all Commons files are current official full crests.
CANDIDATES={
'AC Milan':'Logo of AC Milan.svg',
'AC Monza':'Logo of AC Monza.png',
'ACF Fiorentina':'ACF Fiorentina - logo (Italy, 2022).svg',
'AS Roma':'AS ROMA Text Logo 2020 - 2021 .svg',
'Atalanta BC':'Atalanta BC.png',
'Bologna FC 1909':'Bologna F.C. 1909 logo.svg',
'Como 1907':'Calcio Como - logo (Italy, 2019-).svg',
'FC Internazionale Milano':'FC Internazionale Milano 2021.svg',
'Juventus FC':'Juventus FC - logo black (Italy, 2020).svg',
'Parma Calcio 1913':'Logo Parma Calcio 1913 (adozione 2016).svg',
'SS Lazio':'S.S. Lazio logo.svg',
'SSC Napoli':'SSC Napoli 2024 (deep blue navy).svg',
'Udinese Calcio':'Udinese Calcio 2010.svg',
'1. FC Köln':'1. FC Koeln Logo 2014–.svg',
'1. FSV Mainz 05':'Logo Mainz 05.svg',
'Borussia Dortmund':'Borussia Dortmund logo.svg',
'Borussia Mönchengladbach':'Borussia Mönchengladbach logo.svg',
'FC Bayern München':'FC Bayern München logo (2024).svg',
'FC Schalke 04':'FC Schalke 04 Logo.svg',
'Hamburger SV':'Hamburger SV logo.svg',
'SC Paderborn 07':'SC Paderborn 07 Logo new.svg',
'SV 07 Elversberg':'SV Elversberg Logo 2021.svg',
'SV Werder Bremen':'SV-Werder-Bremen-Logo.svg',
'TSG 1899 Hoffenheim':'TSG Logo-Standard 4c.png',
'VfB Stuttgart':'VfB Stuttgart 1893 Logo.svg',
'Angers SCO':"Angers Sporting Club de l'Ouest logo.svg",
'ES Troyes AC':'ES Troyes AC.svg',
'OGC Nice':'OGC Nice (simplified logo).svg',
'Olympique de Marseille':'Olympique de Marseille 2026 logo.svg',
'Académico de Viseu FC':'A.C. Viseu.svg',
'CF Estrela da Amadora':'Símbolo Estrela da Amadora.svg',
'RC Celta de Vigo':'Escudo RC Celta de Vigo.svg',
'Liverpool FC':'Logo Liverpool FC (2024).png',
}
FLAGS={'Albania':'al','Austria':'at','Belgium':'be','Croatia':'hr','Czech Republic':'cz',
'Denmark':'dk','England':'gb-eng','France':'fr','Georgia':'ge','Germany':'de','Hungary':'hu','Italy':'it',
'Netherlands':'nl','Poland':'pl','Portugal':'pt','Romania':'ro','Scotland':'gb-sct','Serbia':'rs','Slovakia':'sk',
'Slovenia':'si','Spain':'es','Switzerland':'ch','Turkey':'tr','Ukraine':'ua'}
def fetch(u,limit=3000000):
 with urlopen(Request(u,headers=HEADERS),timeout=15) as r:
  b=r.read(limit+1)
  if len(b)>limit:raise ValueError('Oversize asset')
  return b
def metadata(names):
 params={'action':'query','format':'json','prop':'imageinfo','iiprop':'url|extmetadata','titles':'|'.join('File:'+x for x in names),'iiurlwidth':128,'redirects':1}
 u='https://commons.wikimedia.org/w/api.php?'+urlencode(params)
 d=json.loads(fetch(u));return d['query']
def clean(html_text):
 return re.sub(r'\s+',' ',unescape(re.sub(r'<[^>]+>',' ',html_text))).strip()[:500]
def downloaded(line):
 name,filename,info=line;ext=info.get('extmetadata',{})
 get=lambda k:clean(ext.get(k,{}).get('value',''))
 license=get('LicenseShortName');restriction=get('Restrictions').lower()
 if license not in ['Public domain','CC BY-SA 4.0','CC BY-SA 3.0','CC BY 4.0'] or any(x in restriction for x in ['noncommercial','non-commercial','no derivatives','personality rights','permission']):
  return name,None,'Unverified license '+license+' / '+restriction
 url=info.get('thumburl','')
 if urlparse(url).hostname not in ['thumb.wikimedia.org','upload.wikimedia.org']:
  return name,None,'unexpected thumbnail source'
 try:
  b=fetch(url,250000)
  if not b.startswith(b'\x89PNG\r\n\x1a\n'):return name,None,'not PNG'
  local='club-'+str(list(CANDIDATES).index(name)+1).zfill(2)+'.png'
  (asset/local).write_bytes(b)
  return name,{'file':local,'source':info['descriptionurl'],'author':get('Artist') or 'See original file page','license':license,'licenseUrl':get('LicenseUrl') or info['descriptionurl'],'description':get('ImageDescription'),'kind':'club identity artwork','notes':'Unmodified Wikimedia thumbnail. Trademark rights remain with respective owners.'},'OK'
 except Exception as e:return name,None,str(e)
def flag_one(pair):
 name,code=pair
 url=f'https://raw.githubusercontent.com/lipis/flag-icons/{FLAGS_COMMIT}/flags/4x3/{code}.svg'
 try:
  b=fetch(url,500000)
  if b'<svg' not in b or re.search(rb'<script|onload=|javascript:|<foreignObject',b,re.I):return name,None,'Invalid SVG'
  filename=f'flag-{code}.svg';(asset/filename).write_bytes(b)
  return name,{'file':filename,'source':f'https://github.com/lipis/flag-icons/blob/{FLAGS_COMMIT}/flags/4x3/{code}.svg','author':'Panayiotis Lipiridis and contributors','license':'MIT','licenseUrl':f'https://github.com/lipis/flag-icons/blob/{FLAGS_COMMIT}/LICENSE','kind':'national flag, not federation crest'},'OK'
 except Exception as e:return name,None,str(e)
def run():
  manifests={}
  # Exact filenames only; do not infer logo from fuzzy search.
  infos={}
  keys=list(CANDIDATES.items())
  for j in range(0,len(keys),12):
   try:
    batch=metadata([v for k,v in keys[j:j+12]])
    for page in batch.get('pages',{}).values():
     if page.get('imageinfo'):infos[page['title'].replace('_',' ')]=page['imageinfo'][0]
   except Exception as e:print('metadata batch failed',e,flush=True)
  jobs=[]
  for name,filename in keys:
   info=infos.get('File:'+filename)
   if info:jobs.append((name,filename,info))
   else:print(name,'no exact primary file',flush=True)
  with ThreadPoolExecutor(max_workers=4) as pool:
   for name,item,status in pool.map(downloaded,jobs):
    print(name,status,flush=True)
    if item:manifests[name]=item
   for name,item,status in pool.map(flag_one,FLAGS.items()):
    print(name,status,flush=True)
    if item:manifests[name]=item
  license=fetch(f'https://raw.githubusercontent.com/lipis/flag-icons/{FLAGS_COMMIT}/LICENSE',10000)
  (asset/'FLAG-ICONS-LICENSE.txt').write_bytes(license)
  (root/'src/data/team-identities.json').write_text(json.dumps(manifests,ensure_ascii=False,indent=2)+'\n')
  print('Verified downloads:',len(manifests))
if __name__=='__main__':run()
