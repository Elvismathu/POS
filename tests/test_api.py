from fastapi.testclient import TestClient
from backend.main import app,rooms
from app.settings import VERSION

def test_health_and_web():
    with TestClient(app) as c:
        assert c.get("/health").json()=={"status":"ok","version":VERSION}
        r=c.get("/")
        assert r.status_code==200 and "text/html" in r.headers["content-type"]
        assert c.get("/pieces/white_king.png").status_code==200
        assert c.get("/pieces_studio/white_king.png").status_code==200

def test_private_room_and_legal_move():
    with TestClient(app) as c:
        w=c.post("/api/rooms",json={"name":"Alice"}).json()
        code=w["code"]; path="/api/rooms/"+code
        a={"Authorization":"Bearer "+w["token"]}
        assert c.get(path).status_code==401
        assert c.get(path,headers={"Authorization":"Bearer fake"}).status_code==403
        assert c.post(path+"/move",headers=a,json={"version":0,"uci":"e2e4"}).status_code==409
        b=c.post(path+"/join",json={"name":"Bob"}).json()
        bh={"Authorization":"Bearer "+b["token"]}
        assert b["side"]=="b"
        assert c.post(path+"/join",json={"name":"Third"}).status_code==409
        assert c.post(path+"/move",headers=bh,json={"version":1,"uci":"e7e5"}).status_code==409
        assert c.post(path+"/move",headers=a,json={"version":1,"uci":"e2e5"}).status_code==400
        r=c.post(path+"/move",headers=a,json={"version":1,"uci":"e2e4"})
        assert r.status_code==200 and r.json()["moves"]==["e2e4"]
        assert c.post(path+"/move",headers=bh,json={"version":1,"uci":"e7e5"}).status_code==409
        assert c.get(path,headers=bh).json()["version"]==2
        assert c.post(path+"/resign",headers=bh,json={"version":2}).json()["result"]=="1-0"
        assert c.post(path+"/move",headers=a,json={"version":3,"uci":"a2a3"}).status_code==409
        assert "token" not in c.get(path,headers=a).json()

def test_matchmaking():
    with TestClient(app) as c:
        w=c.post("/api/matchmaking",json={"name":"One"}).json()
        b=c.post("/api/matchmaking",json={"name":"Two"}).json()
        assert w["code"]==b["code"] and b["ready"]

def test_websocket_auth_and_notification():
    with TestClient(app) as c:
        w=c.post("/api/rooms",json={"name":"A"}).json()
        code=w["code"]
        with c.websocket_connect("/api/ws/rooms/"+code) as ws:
            ws.send_json({"token":w["token"]})
            assert ws.receive_json()["side"]=="w"
            c.post("/api/rooms/"+code+"/join",json={"name":"B"})
            assert ws.receive_json()["type"]=="changed"

def test_openapi_and_release_version():
    with TestClient(app) as client:
        response=client.get("/openapi.json")
        assert response.status_code==200
        schema=response.json()
        assert schema["info"]["version"]==VERSION
        assert "/api/rooms" in schema["paths"]
        assert "/health" in schema["paths"]
        assert client.get("/docs").status_code==200
