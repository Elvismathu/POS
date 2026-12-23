"""FastAPI room service + Flet web client. Run a single Uvicorn worker."""
from __future__ import annotations
import asyncio, hashlib, os, secrets, time
from pathlib import Path
from dataclasses import dataclass, field
import chess
from fastapi import HTTPException, Header, WebSocket, WebSocketDisconnect
import flet.fastapi as flet_api
from pydantic import BaseModel, Field
from app.game import ChessGame
from app.settings import VERSION

app = flet_api.FastAPI(title="PyChess Studio API",version=VERSION)
@dataclass
class Room:
    code: str
    white: str
    names: dict = field(default_factory=dict)
    black: str | None = None
    game: ChessGame = field(default_factory=ChessGame)
    version: int = 0
    updated: float = field(default_factory=time.monotonic)
    clients: set = field(default_factory=set)
    public: bool = False

rooms: dict[str,Room] = {}
TTL=6*3600

class Player(BaseModel):
    name: str = Field(default="Guest",min_length=1,max_length=24)
    public: bool = False
class Action(BaseModel):
    version: int = Field(ge=0)
    uci: str = Field(default="",max_length=5)
def digest(t): return hashlib.sha256(t.encode()).hexdigest()
def secret(): return secrets.token_urlsafe(32)
def clean():
    for code,r in list(rooms.items()):
        if time.monotonic()-r.updated>TTL and not r.clients: rooms.pop(code,None)
def lookup(code):
    clean()
    r=rooms.get(code.upper())
    if not r: raise HTTPException(404,"Room not found or expired")
    return r
def seat(r,t):
    d=digest(t) if t else ""
    if secrets.compare_digest(d,r.white): return "w"
    if r.black and secrets.compare_digest(d,r.black): return "b"
    raise HTTPException(403,"Invalid room credential")
def auth(r,authorization):
    if not authorization or not authorization.startswith("Bearer "): raise HTTPException(401,"Room credential required")
    return seat(r,authorization[7:])
def view(r,side):
    return {"code":r.code,"side":side,"names":r.names.copy(),"ready":r.black is not None,
            "version":r.version,"moves":[m.uci() for m in r.game.board.move_stack],
            "fen":r.game.board.fen(),"result":r.game.result(),"status":r.game.status()}
def create(player):
    clean()
    if len(rooms)>=200: raise HTTPException(503,"Room capacity reached")
    code=secrets.token_hex(4).upper()
    while code in rooms: code=secrets.token_hex(4).upper()
    t=secret()
    r=Room(code,digest(t),{"w":player.name,"b":"Waiting"},public=player.public)
    rooms[code]=r
    return {**view(r,"w"),"token":t}
def join(r,player):
    if r.black or r.game.result(): raise HTTPException(409,"Room is full or finished")
    t=secret(); r.black=digest(t); r.names["b"]=player.name
    r.version+=1; r.updated=time.monotonic()
    return {**view(r,"b"),"token":t}
async def notify(r):
    # Send independent notifications without blocking the action on slow clients.
    for ws in tuple(r.clients):
        try: await asyncio.wait_for(ws.send_json({"type":"changed","version":r.version}),.5)
        except Exception: r.clients.discard(ws)
@app.get("/health")
async def health(): return {"status":"ok","version":VERSION}
@app.post("/api/rooms")
async def create_room(player:Player): return create(player)
@app.post("/api/matchmaking")
async def matchmaking(player:Player):
    clean()
    for r in rooms.values():
        if r.public and not r.black and not r.game.result():
            result=join(r,player); await notify(r); return result
    return create(player.model_copy(update={"public":True}))
@app.post("/api/rooms/{code}/join")
async def join_room(code:str,player:Player):
    r=lookup(code); result=join(r,player); await notify(r); return result
@app.get("/api/rooms/{code}")
async def get_room(code:str, authorization:str|None=Header(default=None)):
    r=lookup(code); return view(r,auth(r,authorization))
@app.post("/api/rooms/{code}/{action}")
async def room_action(code:str,action:str,payload:Action,authorization:str|None=Header(default=None)):
    r=lookup(code); side=auth(r,authorization)
    if payload.version!=r.version: raise HTTPException(409,"Position changed; refresh and retry")
    if r.game.result(): raise HTTPException(409,"Game already ended")
    if not r.black: raise HTTPException(409,"Waiting for opponent")
    try:
        if action=="resign": r.game.resign(side=="w")
        elif action=="move":
            if r.game.board.turn!=(side=="w"): raise HTTPException(409,"Not your turn")
            r.game.push_uci(payload.uci)
        elif action=="claim":
            if r.game.board.turn!=(side=="w"): raise HTTPException(409,"Not your turn")
            r.game.claim_draw()
        else: raise HTTPException(404,"Unknown action")
    except ValueError as e: raise HTTPException(400,str(e))
    r.updated=time.monotonic(); r.version+=1
    data=view(r,side); await notify(r); return data

@app.websocket("/api/ws/rooms/{code}")
async def room_socket(ws:WebSocket,code:str):
    await ws.accept()
    r=None
    try:
        r=lookup(code)
        first=await asyncio.wait_for(ws.receive_json(),5)
        side=seat(r,first.get("token",""))
        if len(r.clients)>=8:
            await ws.close(4429); return
        r.clients.add(ws)
        await ws.send_json({"type":"state",**view(r,side)})
        while True:
            data=await ws.receive_json()
            if data.get("type")=="ping": await ws.send_json({"type":"pong"})
            elif data.get("type")=="state": await ws.send_json({"type":"state",**view(r,side)})
    except (HTTPException, asyncio.TimeoutError, ValueError, TypeError):
        await ws.close(4403)
    except WebSocketDisconnect: pass
    finally:
        if r: r.clients.discard(ws)

# Mount after the API endpoints so /api and /health stay accessible.
from app.ui import main
async def web_main(page):
    # Browser UI runs on this server. Restrict API endpoint to loopback to
    # prevent arbitrary server-side requests through a client-supplied URL.
    await main(page, fixed_api=f"http://127.0.0.1:{os.getenv('PORT','8000')}")
app.mount("/",flet_api.app(web_main,assets_dir=str(Path(__file__).resolve().parents[1]/"assets"),
                           app_name="PyChess Studio",app_short_name="PyChess"))
