"""Exercise the actual Flet websocket protocol, not a mocked control tree."""
import json
from fastapi.testclient import TestClient
from backend.main import app

def register(w,width="1060",height="820"):
    w.send_json({"action":"registerWebClient","payload":{"pageName":"","pageRoute":"/",
        "pageWidth":width,"pageHeight":height,"windowWidth":width,"windowHeight":height,
        "windowTop":"0","windowLeft":"0","isPWA":"false","isWeb":"true","isDebug":"false",
        "platform":"linux","platformBrightness":"dark","media":"{}","sessionId":""}})
    assert w.receive_json()["action"]=="registerWebClient"
    initial=w.receive_json(); props=w.receive_json()
    assert "Show menus" in json.dumps(initial)
    assert "New game" not in json.dumps(initial)
    assert "windowFullScreen" not in json.dumps(initial)
    assert "white_king.png" in json.dumps(props)
    return props

def test_web_ui_gameplay_protocol():
    with TestClient(app) as c:
        with c.websocket_connect("/ws") as w:
            props=register(w)
            ids={}
            for event in props["payload"]:
                for p in event.get("payload",{}).get("props",[]):
                    if "tooltip" in p:
                        ids[json.loads(p["tooltip"]).split(" ·")[0]]=p["i"]
            def click(sq):
                w.send_json({"action":"pageEventFromWeb","payload":{"eventTarget":ids[sq],"eventName":"click","eventData":""}})
            click("e2")
            selected=False
            for _ in range(8):
                message=w.receive_json()
                if "#E6C54F" in json.dumps(message):
                    selected=True;break
            assert selected
            click("e4")
            moved=False
            for _ in range(12):
                message=w.receive_json()
                if "Computer thinking" in json.dumps(message):
                    moved=True;break
            assert moved

def test_mobile_layout_initializes():
    with TestClient(app) as c:
        with c.websocket_connect("/ws") as w:
            register(w,"390","844")


def test_web_focus_menu_round_trip():
    with TestClient(app) as c:
        with c.websocket_connect("/ws") as w:
            w.send_json({"action":"registerWebClient","payload":{"pageName":"","pageRoute":"/",
                "pageWidth":"1440","pageHeight":"900","windowWidth":"1440","windowHeight":"900",
                "windowTop":"0","windowLeft":"0","isPWA":"false","isWeb":"true","isDebug":"false",
                "platform":"linux","platformBrightness":"dark","media":"{}","sessionId":""}})
            assert w.receive_json()["action"]=="registerWebClient"
            initial=w.receive_json()
            w.receive_json()  # board refresh
            def menu_id(message,tooltip):
                if message.get("action")!="pageControlsBatch":return None
                for action in message.get("payload",[]):
                    for control in action.get("payload",{}).get("controls",[]):
                        if control.get("tooltip")==json.dumps(tooltip):return control["i"]
                    for prop in action.get("payload",{}).get("props",[]):
                        if prop.get("tooltip")==json.dumps(tooltip):return prop["i"]
            ident=menu_id(initial,"Show menus")
            assert ident
            w.send_json({"action":"pageEventFromWeb","payload":{"eventTarget":ident,"eventName":"click","eventData":""}})
            changes=[]
            for _ in range(6):
                message=w.receive_json();changes.append(message)
                if "New game" in json.dumps(message):break
            assert any("New game" in json.dumps(m) for m in changes)
            ident=next((menu_id(m,"Hide menus") for m in changes if menu_id(m,"Hide menus")),None)
            assert ident
            w.send_json({"action":"pageEventFromWeb","payload":{"eventTarget":ident,"eventName":"click","eventData":""}})
            for _ in range(6):
                message=w.receive_json()
                if menu_id(message,"Show menus"):break
            else:assert False,"Focus mode was not restored"
