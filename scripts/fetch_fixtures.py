"""Build an openly licensed fallback snapshot; browser refreshes from upstream."""
import json
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import urlopen, Request
from concurrent.futures import ThreadPoolExecutor
from fetch_clubs import LEAGUES, COMMIT, SEASON
def read_league(entry):
 code,name,country,slug,_=entry
 url=f"https://raw.githubusercontent.com/openfootball/football.json/{COMMIT}/{SEASON}/{slug}.json"
 with urlopen(Request(url,headers={"User-Agent":"MatchLens open football fixtures"}),timeout=30) as r: parsed=json.load(r)
 matches=[]
 for m in parsed.get("matches",[]):
  if not all(k in m for k in ("date","team1","team2")):continue
  score=m.get("score");ft=score.get("ft") if isinstance(score,dict) else score if isinstance(score,list) else None
  matches.append({"date":m["date"],"round":m.get("round",""),"team1":m["team1"],"team2":m["team2"],"score":{"ft":ft} if isinstance(ft,list) and len(ft)==2 else {}})
 return code,matches
with ThreadPoolExecutor(max_workers=6) as pool: result=dict(pool.map(read_league,LEAGUES))
out={"source":"https://github.com/openfootball/football.json","season":"2026/27","commit":COMMIT,"fetchedAt":datetime.now(timezone.utc).isoformat(),"matches":result}
Path(__file__).resolve().parents[1].joinpath("src/data/fixture-snapshot.json").write_text(json.dumps(out,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf8")
print({k:len(v) for k,v in result.items()})
