"""Fetch only public-domain club names from six OpenFootball 2026/27 fixture lists.
No results/ratings/rosters are incorporated into the simulator.
"""
from urllib.request import urlopen, Request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
COMMIT="d2e7f3a19cc33c927bc094a6206e6251475cfa20"
SEASON="2026-27"
LEAGUES=[("ENG","Premier League","England","en.1",20),("ESP","La Liga","Spain","es.1",20),
("GER","Bundesliga","Germany","de.1",18),("ITA","Serie A","Italy","it.1",20),
("FRA","Ligue 1","France","fr.1",18),("POR","Primeira Liga","Portugal","pt.1",18)]
def clubs(entry):
 code,name,country,slug,count=entry
 path=f"{SEASON}/{slug}.json"
 url=f"https://raw.githubusercontent.com/openfootball/football.json/{COMMIT}/{path}"
 with urlopen(Request(url,headers={"User-Agent":"MatchLens educational club selection"}),timeout=30) as r: data=json.load(r)
 teams=sorted({m[k] for m in data["matches"] for k in ("team1","team2")})
 if len(teams)!=count: raise ValueError(f"{name}: expected {count} teams, found {len(teams)}")
 return {"id":code,"name":name,"country":country,"source_path":path,"teams":teams}
def main():
 with ThreadPoolExecutor(max_workers=6) as pool: leagues=list(pool.map(clubs,LEAGUES))
 d={"season":"2026/27","commit":COMMIT,"source":"https://github.com/openfootball/football.json","license":"Public Domain (see repository README)","leagues":leagues}
 path=Path(__file__).resolve().parents[1]/"src/data/clubs.json"
 path.write_text(json.dumps(d,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
 print(sum(len(l["teams"]) for l in leagues),"clubs across",len(leagues),"leagues.")
if __name__=="__main__":main()
