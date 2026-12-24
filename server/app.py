"""Optional same-origin backend for the licensed Football-Data.org score provider.
No token is ever sent to the browser. Tracking or detailed events are not claimed.
"""
from datetime import datetime, timezone
import json
import os
import threading
import time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from fastapi import FastAPI, HTTPException, Request as HTTPRequest
from fastapi.staticfiles import StaticFiles

app=FastAPI(title="MatchLens AI", docs_url=None, redoc_url=None, openapi_url=None)
TOKEN_URL="https://api.football-data.org/v4/matches"
SOURCES={"PL","PD","BL1","SA","FL1","PPL","CL","EL","UEL","ECL","UECL","SC","USC"}
NAMES={"premier league","primera division","primera división","la liga","bundesliga","serie a","ligue 1","primeira liga",
       "uefa champions league","uefa europa league","uefa conference league","uefa europa conference league","uefa super cup"}
STATUS={"SCHEDULED","TIMED","IN_PLAY","PAUSED","LIVE","FINISHED","POSTPONED","SUSPENDED","CANCELLED","AWARDED"}
LOCK=threading.Lock()
CACHE={"expires":0,"response":None}
TTL=120  # At most 1 upstream request per 120 seconds per running process.
SECURITY_HEADERS={"X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY",
 "Referrer-Policy":"no-referrer","Permissions-Policy":"camera=(), microphone=(), geolocation=()",
 "Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://raw.githubusercontent.com; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}

@app.middleware("http")
async def headers(request: HTTPRequest, call_next):
    response=await call_next(request)
    for k,v in SECURITY_HEADERS.items(): response.headers[k]=v
    if request.url.path.startswith("/api/"):response.headers["Cache-Control"]="no-store"
    return response

def normalize(payload):
    matches=payload.get("matches")
    if not isinstance(matches,list):raise ValueError("Unexpected provider response")
    out=[]
    for m in matches:
        if not isinstance(m,dict):continue
        c=m.get("competition") or {}
        name=str(c.get("name",""))
        if c.get("code") not in SOURCES and name.lower() not in NAMES:continue
        h=(m.get("homeTeam") or {}).get("name")
        a=(m.get("awayTeam") or {}).get("name")
        if not isinstance(h,str) or not isinstance(a,str):continue
        status=m.get("status")
        if status not in STATUS:status="UNKNOWN"
        ft=(m.get("score") or {}).get("fullTime") or {}
        score=[ft.get("home"),ft.get("away")]
        if not all(type(x) is int and 0<=x<=100 for x in score):score=None
        out.append({"id":str(m.get("id",""))[:80],"competition":name[:100],"home":h[:100],"away":a[:100],
                    "status":status,"kickoff":m.get("utcDate") if isinstance(m.get("utcDate"),str) else None,"score":score})
    return out[:300]

def fetch_provider(token):
    request=Request(TOKEN_URL,headers={"Accept":"application/json","X-Auth-Token":token,"User-Agent":"MatchLens-AI"})
    try:
        with urlopen(request,timeout=12) as response:
            data=response.read(2_000_001)
        if len(data)>2_000_000:raise ValueError("Response too large")
        return normalize(json.loads(data))
    except HTTPError as exc:
        # Never expose the upstream request, headers, token, or response body.
        if exc.code in (401,403):raise HTTPException(503,"Provider token or plan does not permit this endpoint") from None
        if exc.code==429:raise HTTPException(503,"Provider rate limit reached") from None
        raise HTTPException(503,"Provider temporarily unavailable") from None
    except (URLError,OSError,ValueError):
        raise HTTPException(503,"Provider data unavailable") from None

@app.get("/api/health")
def health():
    return {"status":"ok","liveEnabled":os.getenv("MATCHLENS_ENABLE_LIVE")=="true" and bool(os.getenv("FOOTBALL_DATA_API_TOKEN"))}

@app.get("/api/live")
def live():
    token=os.getenv("FOOTBALL_DATA_API_TOKEN","").strip()
    if os.getenv("MATCHLENS_ENABLE_LIVE","false")!="true" or not token:
        raise HTTPException(503,"Live provider is not configured")
    with LOCK:
        now=time.monotonic()
        if CACHE["response"] is not None and now<CACHE["expires"]:
            return CACHE["response"]
        if now<CACHE["expires"]:
            raise HTTPException(503,"Provider temporarily unavailable; retry later")
        # Cache negative responses too, to prevent repeated attempts against a rate limit.
        CACHE["expires"]=now+TTL
        CACHE["response"]=None
        rows=fetch_provider(token)
        result={"matches":rows,"fetchedAt":datetime.now(timezone.utc).isoformat(),
                "source":"football-data.org","scope":"Provider-authorized competitions; delays/coverage vary",
                "trackingAvailable":False,"passEventsAvailable":False}
        CACHE["response"]=result
        return result

DIST=Path(__file__).resolve().parents[1]/"dist"
if DIST.is_dir():
    app.mount("/",StaticFiles(directory=DIST,html=True),name="website")
