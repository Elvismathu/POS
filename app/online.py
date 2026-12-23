"""Client for room API. No frontend framework or JavaScript needed."""
from urllib.parse import urlparse
import httpx

def validate_url(url):
    u=urlparse(url.strip())
    if u.username or u.password or u.query or u.fragment or not u.hostname:
        raise ValueError("Enter the server base URL")
    if u.scheme!="https" and not (u.scheme=="http" and u.hostname in {"127.0.0.1","localhost","::1"}):
        raise ValueError("Use HTTPS for hosted servers (HTTP is allowed on loopback)")
    if u.path not in ("","/"): raise ValueError("Use the server base URL, without a path")
    return url.strip().rstrip("/")

class RoomClient:
    def __init__(self,url):
        self.url=validate_url(url)
        self.code=None
        self.token=None
        self.version=-1
    async def _request(self,method,path,body=None):
        headers={"Authorization":"Bearer "+self.token} if self.token else {}
        async with httpx.AsyncClient(timeout=8,follow_redirects=False,trust_env=False) as c:
            r=await c.request(method,self.url+path,json=body,headers=headers)
        if not r.is_success:
            try: msg=r.json().get("detail","Server error")
            except ValueError: msg="Server error ("+str(r.status_code)+")"
            raise ValueError(str(msg))
        return r.json()
    async def connect(self,name,code=None,match=False):
        path="/api/matchmaking" if match else ("/api/rooms/"+code.upper()+"/join" if code else "/api/rooms")
        d=await self._request("POST",path,{"name":name})
        self.code,self.token,self.version=d["code"],d["token"],d["version"]
        return d
    async def state(self):
        return await self._request("GET","/api/rooms/"+self.code)
    async def action(self,action,uci=""):
        return await self._request("POST","/api/rooms/"+self.code+"/"+action,{"version":self.version,"uci":uci})
