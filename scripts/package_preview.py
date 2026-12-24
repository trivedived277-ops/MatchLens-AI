"""Inline compiled assets, preserving a restrictive script policy for the standalone HTML."""
from pathlib import Path
import re, hashlib, base64
from html import unescape, escape
root=Path(__file__).resolve().parents[1]
dist=root/"dist"
html=(dist/"index.html").read_text(encoding="utf-8")
hashes=[]
def script(m):
    js=(dist/m.group(1).removeprefix("./")).read_text(encoding="utf-8").replace("</script","<\\/script")
    hashes.append(base64.b64encode(hashlib.sha256(js.encode("utf-8")).digest()).decode())
    return '<script type="module">'+js+'</script>'
def style(m):
    return '<style>'+(dist/m.group(1).removeprefix("./")).read_text(encoding="utf-8")+'</style>'
html,n=re.subn(r'<script type="module"[^>]*src="([^"]+)"[^>]*></script>',script,html)
html,k=re.subn(r'<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>',style,html)
assert n==1 and k==1,(n,k)
def policy(m):
    raw=unescape(m.group(2))
    assert "script-src 'self'" in raw
    updated=raw.replace("script-src 'self'","script-src 'self' 'sha256-"+hashes[0]+"'")
    return m.group(1)+escape(updated,quote=True)+m.group(3)
html,p=re.subn(r'(<meta http-equiv="Content-Security-Policy" content=")([^"]*)(">)',policy,html)
assert p==1
(root/"MatchLens-AI-preview.html").write_text(html,encoding="utf-8")
print("Standalone HTML:",len(html.encode("utf-8")),"bytes; script CSP verified",hashes[0])
