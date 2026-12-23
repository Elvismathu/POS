"""Flet 0.28 UI shared by Android, desktop and server-hosted web."""
from __future__ import annotations
import asyncio, json
import chess
import flet as ft
from .settings import *
from .game import ChessGame
from .ai import analyze, LEVELS
from .online import RoomClient
from .puzzles import PUZZLES, solves
from .presentation import layout_metrics, focus_layout_metrics, capture_counts, piece_path, history_rows

def txt(value,size=14,color=TEXT,bold=False,**kwargs):
    return ft.Text(value,size=size,color=color,weight=ft.FontWeight.W_600 if bold else None,**kwargs)

def btn(label, handler, primary=False, **kwargs):
    return ft.ElevatedButton(
        label,on_click=handler,bgcolor=GREEN if primary else PANEL_ALT,
        color=BG if primary else TEXT,
        style=ft.ButtonStyle(shape=ft.RoundedRectangleBorder(radius=10),
            padding=ft.padding.symmetric(horizontal=12,vertical=10),
            elevation=0),**kwargs)

def card(content, **kwargs):
    return ft.Container(content=content,bgcolor=PANEL,border_radius=14,
                        border=ft.border.all(1,BORDER),padding=14,**kwargs)

class Studio:
    def __init__(self,page,fixed_api=None):
        self.page=page; self.fixed_api=fixed_api
        self.game=ChessGame(); self.mode="Computer"; self.human=chess.WHITE
        self.theme="Studio"; self.piece_style="Studio 3D"
        self.difficulty="Medium"; self.coords=True; self.motion=True
        self.flip=False; self.selection=None; self.hint=None; self.epoch=0
        self.busy=False; self.room=None; self.room_data=None; self.room_busy=False
        self.poll_task=None; self.puzzle=None; self.puzzle_done=False
        self.profile={"name":"Guest","solved":[]}; self.note=""
        self.api_url=fixed_api or API_URL
        self.cells=[]; self.rows=[]
        # No native window calls on browser or mobile clients.
        self.desktop=not getattr(page,"web",False) and getattr(page,"platform",None) in (
            ft.PagePlatform.WINDOWS,ft.PagePlatform.LINUX,ft.PagePlatform.MACOS)
        self.focus_mode=True
        self.fullscreen=False
        self.layout_key=None
        self._history_key=None
        self._capture_key=None
        self._capture_counts={True:[],False:[]}
        self.status=txt("",14,GREEN,True,expand=True,max_lines=2)
        self.top=txt("",15,TEXT,True,max_lines=1,overflow=ft.TextOverflow.ELLIPSIS)
        self.bottom=txt("",15,TEXT,True,max_lines=1,overflow=ft.TextOverflow.ELLIPSIS)
        self.top_detail=txt("",11,MUTED,max_lines=1,overflow=ft.TextOverflow.ELLIPSIS)
        self.bottom_detail=txt("",11,MUTED,max_lines=1,overflow=ft.TextOverflow.ELLIPSIS)
        self.details=txt("",12,MUTED,selectable=True)
        self.history=ft.Column([],spacing=5,scroll=ft.ScrollMode.AUTO,height=64,auto_scroll=True)
        self.progress=ft.ProgressRing(width=17,height=17,stroke_width=2,color=GREEN,visible=False)
        self.move_count=txt("0 plies",11,MUTED)
        self.mode_label=txt("",12,MUTED)
        self.top_avatar=ft.Image(src="pieces_studio/black_king.png",width=36,height=36,fit=ft.ImageFit.CONTAIN)
        self.bottom_avatar=ft.Image(src="pieces_studio/white_king.png",width=36,height=36,fit=ft.ImageFit.CONTAIN)
        self.top_turn=txt("",11,GREEN,True)
        self.bottom_turn=txt("",11,GREEN,True)
        self.top_player=self.player(self.top_avatar,self.top,self.top_detail,self.top_turn)
        self.bottom_player=self.player(self.bottom_avatar,self.bottom,self.bottom_detail,self.bottom_turn)
        for pos in range(64):
            img=ft.Image(src="pieces_studio/white_pawn.png",visible=False,fit=ft.ImageFit.CONTAIN,gapless_playback=True)
            mark=ft.Container(width=12,height=12,bgcolor="#66304439",border_radius=100,visible=False)
            coord=txt("",10,"#273C36",True)
            stack=ft.Stack([ft.Container(img,alignment=ft.alignment.center),
                            ft.Container(mark,alignment=ft.alignment.center),
                            ft.Container(coord,alignment=ft.alignment.bottom_left,padding=3)])
            cell=ft.Container(stack,data=pos,on_click=self.on_square,bgcolor="#D1C8B6",animate=140)
            self.cells.append((cell,img,mark,coord))
        for n in range(8):
            self.rows.append(ft.Row([self.cells[n*8+i][0] for i in range(8)],spacing=0))
        self.board_grid=ft.Container(ft.Column(self.rows,spacing=0),border_radius=6,
                clip_behavior=ft.ClipBehavior.HARD_EDGE)
        self.board=ft.Container(self.board_grid,border_radius=12,padding=7,
                border=ft.border.all(1,"#6C7C77"),
                gradient=ft.LinearGradient(begin=ft.alignment.top_left,end=ft.alignment.bottom_right,
                                           colors=["#52615D","#283638","#172326"]),
                shadow=ft.BoxShadow(blur_radius=24,color="#8010191A",offset=ft.Offset(0,9)))
        self.menu_button=ft.IconButton(icon=ft.Icons.MENU_ROUNDED,tooltip="Show menus",
            icon_color=TEXT,on_click=self.toggle_menus,icon_size=21,
            style=ft.ButtonStyle(padding=6))
        self.fullscreen_button=ft.IconButton(icon=ft.Icons.FULLSCREEN,tooltip="Enter fullscreen (F11)",
            icon_color=TEXT,on_click=self.toggle_fullscreen,icon_size=21,visible=self.desktop,
            style=ft.ButtonStyle(padding=6))
        self.focus_note=txt("",12,MUTED,max_lines=2,overflow=ft.TextOverflow.ELLIPSIS,visible=False)
        self.status_bar=ft.Container(ft.Row([self.status,self.progress,self.menu_button,self.fullscreen_button],spacing=4),
              bgcolor=PANEL,border=ft.border.all(1,BORDER),border_radius=10,padding=10)
        self.play=ft.Column([self.status_bar,self.top_player,self.board,self.bottom_player],spacing=8)
        self.undo_button=btn("Undo",self.undo,expand=True,icon=ft.Icons.UNDO)
        self.flip_button=btn("Flip",self.flip_board,expand=True,icon=ft.Icons.SWAP_VERT)
        self.claim_button=btn("Claim draw",self.claim,expand=True)
        self.resign_button=btn("Resign",self.resign,expand=True)
        self.hint_button=btn("Analyze / hint",self.analysis,icon=ft.Icons.TIPS_AND_UPDATES_OUTLINED)
        self.leave_button=btn("Leave room",self.leave,visible=False)
        self.controls=card(ft.Column([
            ft.Row([txt("Match",19,TEXT,True),ft.Container(expand=True),self.mode_label]),
            self.details,
            btn("New game",self.new_dialog,True,icon=ft.Icons.ADD_ROUNDED),
            ft.Row([self.undo_button,self.flip_button],spacing=8),
            self.hint_button,self.leave_button,
            ft.Divider(color=BORDER,height=12),
            ft.Row([txt("Move history",15,TEXT,True),ft.Container(expand=True),self.move_count]),
            ft.Row([txt("MOVE",10,MUTED,width=36),txt("WHITE",10,MUTED,expand=True),txt("BLACK",10,MUTED,expand=True)]),
            self.history,
            ft.Divider(color=BORDER,height=12),
            ft.Row([self.claim_button,self.resign_button],spacing=8),
            ft.Row([btn("Import PGN",self.import_dialog,expand=True),
                    btn("Export PGN",self.copy_pgn,expand=True)],spacing=8),
        ],spacing=10,horizontal_alignment=ft.CrossAxisAlignment.STRETCH))
        self.nav_buttons=[ft.TextButton(label,on_click=handler,style=ft.ButtonStyle(
              color=TEXT,bgcolor=PANEL_ALT,shape=ft.RoundedRectangleBorder(radius=9),
              padding=ft.padding.symmetric(horizontal=6,vertical=10)))
              for label,handler in [("Online",self.online_dialog),("Academy",self.academy),
              ("Profile",self.profile_dialog),("Settings",self.settings_dialog)]]
        self.nav=ft.Row(self.nav_buttons,spacing=6,alignment=ft.MainAxisAlignment.END)
        self.brand=ft.Row([ft.Container(ft.Image(src="icon.png",width=41,height=41,
                    fit=ft.ImageFit.CONTAIN),bgcolor=PANEL,border=ft.border.all(1,BORDER),border_radius=12,padding=2),
                   ft.Column([txt("PyChess Studio",23,TEXT,True),txt("Chess • Play & practice",11,MUTED)],spacing=0)],spacing=10)
        self.header=ft.Container()
        self.content=ft.Column([],spacing=14)
        self.wide_layout=None;self.header_wide=None
        self.header_divider=ft.Divider(color=BORDER,height=8)
        self.root=ft.Column([self.header,self.header_divider,self.content],spacing=12,
                            horizontal_alignment=ft.CrossAxisAlignment.CENTER)

    def player(self,avatar,name,detail,turn):
        return ft.Container(ft.Row([ft.Container(avatar,bgcolor=BG,border_radius=10,width=44,height=44,
                    alignment=ft.alignment.center),
                    ft.Column([name,detail],spacing=2,expand=True),turn],spacing=10,
                    vertical_alignment=ft.CrossAxisAlignment.CENTER),
                    padding=ft.padding.symmetric(horizontal=10,vertical=6),border_radius=10,
                    bgcolor=PANEL,border=ft.border.all(1,BORDER))

    def layout(self):
        size,panel_width,wide=(focus_layout_metrics(self.page.width,self.page.height)
                               if self.focus_mode else layout_metrics(self.page.width,self.page.height))
        frame_size=size+16
        self.board.width=self.board.height=frame_size
        self.board_grid.width=self.board_grid.height=size
        available=max(220,int(self.page.width or 1050)-32)
        self.root.width=available
        self.header.visible=self.header_divider.visible=not self.focus_mode
        self.root.spacing=0 if self.focus_mode else 12
        self.root.alignment=ft.MainAxisAlignment.CENTER if self.focus_mode else ft.MainAxisAlignment.START
        # Vertically center the focused board on tall displays. Tiny viewports
        # keep natural height/scrolling instead of forcing overflowing content.
        viewport_height=max(0,int(self.page.height or 820)-32)
        required_height=max(frame_size,300) if wide else frame_size+234
        self.root.height=viewport_height if self.focus_mode and viewport_height>=required_height else None
        self.controls.width=panel_width if not self.focus_mode else None
        self.play.width=frame_size+(panel_width+16 if self.focus_mode and wide else 0)
        self.header.width=min(available,frame_size+panel_width+20) if wide else frame_size
        for cell,img,mark,coord in self.cells:
            cell.width=cell.height=size/8
            img.width=img.height=size/8*.95
            coord.size=10 if size>=480 else 8
        # The active outline and status already communicate turn in landscape;
        # hide the redundant turn text so narrow rail player details fit.
        self.top_turn.visible=self.bottom_turn.visible=not (self.focus_mode and wide)
        self.menu_button.icon=ft.Icons.MENU_ROUNDED if self.focus_mode else ft.Icons.MENU_OPEN_ROUNDED
        self.menu_button.tooltip="Show menus" if self.focus_mode else "Hide menus"
        self.fullscreen_button.icon=ft.Icons.FULLSCREEN_EXIT if self.fullscreen else ft.Icons.FULLSCREEN
        self.fullscreen_button.tooltip="Exit fullscreen (F11)" if self.fullscreen else "Enter fullscreen (F11)"
        if not self.focus_mode and self.header_wide!=wide:
            for button in self.nav_buttons:button.expand=not wide
            self.header.content=ft.Row([self.brand,self.nav],alignment=ft.MainAxisAlignment.SPACE_BETWEEN,
                 vertical_alignment=ft.CrossAxisAlignment.CENTER) if wide else ft.Column([self.brand,self.nav],spacing=10)
            self.header_wide=wide
        key=(self.focus_mode,wide)
        if self.layout_key!=key:
            if self.focus_mode and wide:
                # A narrow rail leaves almost the entire screen height for the board.
                self.focus_rail=ft.Column([self.status_bar,self.top_player,self.bottom_player,self.focus_note],
                    width=panel_width,spacing=8,alignment=ft.MainAxisAlignment.CENTER)
                self.play.controls=[ft.Row([self.board,self.focus_rail],spacing=16,
                    alignment=ft.MainAxisAlignment.CENTER,vertical_alignment=ft.CrossAxisAlignment.CENTER)]
            else:
                self.play.controls=[self.status_bar,self.top_player,self.board,self.bottom_player]
                if self.focus_mode:self.play.controls.append(self.focus_note)
            if self.focus_mode:
                self.content.controls=[self.play]
            else:
                self.content.controls=[ft.Row([self.play,self.controls],spacing=20,
                    vertical_alignment=ft.CrossAxisAlignment.START,alignment=ft.MainAxisAlignment.CENTER)
                    if wide else ft.Column([self.play,self.controls],spacing=12,
                        horizontal_alignment=ft.CrossAxisAlignment.CENTER)]
            self.layout_key=key
            self.wide_layout=wide
        self.content.horizontal_alignment=ft.CrossAxisAlignment.CENTER

    def set_fullscreen(self,enabled):
        if self.desktop:
            self.fullscreen=bool(enabled)
            self.page.window.full_screen=self.fullscreen

    async def toggle_menus(self,e):
        self.focus_mode=not self.focus_mode
        self.layout();self.refresh()

    async def toggle_fullscreen(self,e):
        if not self.desktop:return
        self.set_fullscreen(not self.fullscreen)
        self.layout();self.refresh()

    async def keyboard(self,e):
        if any(getattr(e,k,False) for k in ("ctrl","alt","shift","meta")):return
        # Do not hijack Escape or function keys from an active game dialog.
        if any(isinstance(c,ft.AlertDialog) and c.open for c in getattr(self.page,"overlay",[])):return
        if e.key=="F11" and self.desktop:
            await self.toggle_fullscreen(e)
        elif e.key=="Escape" and (self.focus_mode or self.fullscreen):
            self.focus_mode=False
            self.set_fullscreen(False)
            self.layout();self.refresh()

    async def window_event(self,e):
        if e.type in (ft.WindowEventType.ENTER_FULL_SCREEN,ft.WindowEventType.LEAVE_FULL_SCREEN):
            self.fullscreen=e.type==ft.WindowEventType.ENTER_FULL_SCREEN
            self.layout();self.refresh()

    def refresh(self):
        b=self.game.board; light,dark=THEMES[self.theme]
        result=self.game.result()
        moves=list(b.legal_moves) if not result else []
        targets={m.to_square for m in moves if m.from_square==self.selection}
        last=b.peek() if b.move_stack else None
        checked=b.king(b.turn) if b.is_check() else None
        for pos,(cell,img,mark,coord) in enumerate(self.cells):
            sq=chess.square(pos%8,7-pos//8) if not self.flip else chess.square(7-pos%8,pos//8)
            p=b.piece_at(sq); islight=(chess.square_rank(sq)+chess.square_file(sq))%2==1
            bg=light if islight else dark
            if last and sq in (last.from_square,last.to_square): bg="#B3BE86"
            if self.hint and sq in (self.hint.from_square,self.hint.to_square): bg="#8CC1C9"
            if sq==checked: bg="#DB756C"
            if sq==self.selection: bg="#E6C54F"
            cell.bgcolor=bg; cell.animate=140 if self.motion else 0
            cell.tooltip=chess.square_name(sq)+(f" · {'White' if p.color else 'Black'} {chess.piece_name(p.piece_type)}" if p else "")
            img.visible=bool(p)
            if p: img.src=piece_path(p,self.piece_style)
            mark.visible=sq in targets
            sz=cell.width or 40
            # Captures use a surrounding ring; quiet moves use a center dot.
            mark.width=mark.height=sz*.83 if p else max(8,sz*.19)
            mark.bgcolor=None if p else "#7840503D"
            mark.border=ft.border.all(max(2,sz*.045),"#B33A5142") if p else None
            file_label=chess.FILE_NAMES[chess.square_file(sq)]
            rank_label=chess.RANK_NAMES[chess.square_rank(sq)]
            coord.value=((file_label+rank_label if pos==56 else rank_label if pos%8==0 else file_label)
                         if self.coords and (pos%8==0 or pos>=56) else "")
            coord.color="#4D463A" if islight or bg in ("#E6C54F","#B3BE86","#8CC1C9","#DB756C") else "#F7F4EC"
        names={"w":"White","b":"Black"}
        if self.mode=="Computer": names={"w":self.profile["name"] if self.human else "Computer","b":"Computer" if self.human else self.profile["name"]}
        if self.room_data: names=self.room_data["names"]
        if self.puzzle: names={"w":"White · practice","b":"Black · practice"}
        bottom="b" if self.flip else "w"; top="w" if self.flip else "b"
        history_key=(b.root().fen(),tuple(b.move_stack))
        if history_key!=self._capture_key:
            self._capture_counts=capture_counts(b);self._capture_key=history_key
        for side,name,detail,turn,avatar,player in [
            (top,self.top,self.top_detail,self.top_turn,self.top_avatar,self.top_player),
            (bottom,self.bottom,self.bottom_detail,self.bottom_turn,self.bottom_avatar,self.bottom_player)]:
            white=side=="w"; active=b.turn==white and not result
            name.value=names[side]
            n=len(self._capture_counts[white])
            detail.value=("White" if white else "Black")+f" · {n} captured"
            turn.value="TO MOVE" if active else ""
            avatar.src=piece_path(chess.Piece(chess.KING,white),self.piece_style)
            player.border=ft.border.all(1,GREEN if active else BORDER)
        self.status.value="Computer thinking…" if self.busy else self.game.status()
        if self.puzzle: self.status.value=("Puzzle solved!" if self.puzzle_done else self.puzzle[0]+" · Mate in one")
        if self.room_data and not self.room_data["ready"]: self.status.value="Waiting for opponent"
        self.status.color=DANGER if checked is not None and not result else CYAN if result or self.puzzle_done else GREEN
        self.progress.visible=self.busy or self.room_busy
        self.mode_label.value={"Computer":"vs AI","Local two-player":"Local","Practice":"Practice","Online":"Online"}.get(self.mode,self.mode)
        self.details.value=(f"Room {self.room.code} · You are {'White' if self.room_data['side']=='w' else 'Black'}" if self.room and self.room_data else
                            (self.difficulty+" difficulty" if self.mode=="Computer" else "Two players, one device" if not self.puzzle else "Mate in one"))
        if self.note: self.details.value+="\n"+self.note
        # Room codes and connection/puzzle feedback stay visible with menus hidden.
        self.focus_note.value=" · ".join(filter(None,[
            (f"Room {self.room.code}" if self.room else ""),self.note]))
        self.focus_note.visible=self.focus_mode and bool(self.focus_note.value)
        self.undo_button.disabled=bool(self.room or self.puzzle or not b.move_stack)
        self.claim_button.disabled=bool(self.puzzle or result or self.busy or self.room_busy or not b.can_claim_draw() or
                                        (self.room_data and self.room_data["side"]!=("w" if b.turn else "b")))
        self.resign_button.disabled=bool(self.puzzle or result or self.room_busy or (self.room_data and not self.room_data["ready"]))
        self.hint_button.disabled=bool(self.room or self.busy or result or self.puzzle)
        self.leave_button.visible=bool(self.room)
        self.move_count.value=f"{len(self.game.history)} plies"
        hkey=(b.root().fen(),tuple(self.game.history))
        if hkey!=self._history_key:
            self._history_key=hkey
            entries=history_rows(b,self.game.history)
            self.history.height=min(180,max(62,32*len(entries)))
            self.history.controls=[ft.Container(ft.Row([
                txt(f"{number}.",12,MUTED,width=36),
                txt(white,14,TEXT,True,expand=True),
                txt(black,14,TEXT,expand=True)],
                spacing=4),bgcolor=PANEL_ALT if i%2==0 else PANEL,
                padding=ft.padding.symmetric(horizontal=6,vertical=5),border_radius=6)
                for i,(number,white,black) in enumerate(entries)]
            if not entries:self.history.controls=[txt("Moves will appear here.",12,MUTED)]
        self.page.update()
    def invalidate(self):
        self.epoch+=1; self.busy=False; self.selection=None; self.hint=None
    async def persist(self):
        try:
            await self.page.client_storage.set_async("pychess.v5.prefs",json.dumps(
                {"theme":self.theme,"piece_style":self.piece_style,"difficulty":self.difficulty,"coords":self.coords,"motion":self.motion,
                 "profile":self.profile,"api_url":self.api_url if not self.fixed_api else ""}))
        except Exception: pass
    async def load(self):
        try:
            raw=await self.page.client_storage.get_async("pychess.v5.prefs")
            if raw:
                d=json.loads(raw); self.theme=d.get("theme") if d.get("theme") in THEMES else "Studio"
                self.piece_style=d.get("piece_style") if d.get("piece_style") in ("Studio 3D","Classic") else "Studio 3D"
                self.difficulty=d.get("difficulty") if d.get("difficulty") in LEVELS else "Medium"
                self.coords=bool(d.get("coords",True)); self.motion=bool(d.get("motion",True))
                if isinstance(d.get("profile"),dict): self.profile.update(d["profile"])
                if not self.fixed_api and d.get("api_url"): self.api_url=d["api_url"]
                self.refresh()
        except Exception: pass
    def dialog(self,title,controls,actions=None):
        d=ft.AlertDialog(modal=True,title=txt(title,21,TEXT,True),
             content=ft.Container(ft.Column(controls,spacing=12,tight=True,scroll=ft.ScrollMode.AUTO),width=min(340,max(200,(self.page.width or 400)-80))),
             bgcolor=PANEL,scrollable=True)
        async def close(e): self.page.close(d)
        d.actions=actions or [ft.TextButton("Close",on_click=close)]
        self.page.open(d); return d
    async def on_square(self,e):
        b=self.game.board
        if self.busy or self.room_busy or self.game.result() or self.puzzle_done: return
        if self.room_data and (not self.room_data["ready"] or self.room_data["side"]!=("w" if b.turn else "b")): return
        if self.mode=="Computer" and b.turn!=self.human: return
        pos=e.control.data
        sq=chess.square(pos%8,7-pos//8) if not self.flip else chess.square(7-pos%8,pos//8)
        options=[m for m in b.legal_moves if m.from_square==self.selection and m.to_square==sq]
        if len(options)>1:
            stamp=self.epoch
            d=self.dialog("Promote pawn",[txt("Choose the new piece")])
            async def promote(ev):
                self.page.close(d)
                if stamp==self.epoch: await self.commit(ev.control.data)
            d.content.content.controls.extend([btn(chess.piece_name(m.promotion).title(),promote,data=m) for m in options])
            self.page.update();return
        if options: await self.commit(options[0]); return
        p=b.piece_at(sq)
        self.selection=sq if p and p.color==b.turn and sq!=self.selection else None
        self.hint=None;self.refresh()
    async def commit(self,m):
        if m not in self.game.board.legal_moves or self.game.result(): return
        self.selection=None;self.hint=None
        if self.room:
            await self.room_action("move",m.uci()); return
        if self.puzzle:
            if not solves(self.game.board,m):
                self.note="Not mate yet. Try another move."; self.refresh();return
            self.game.push_uci(m.uci());self.puzzle_done=True
            if self.puzzle[0] not in self.profile["solved"]: self.profile["solved"].append(self.puzzle[0])
            self.note="Great move!"; self.refresh();await self.persist();return
        self.game.push_uci(m.uci());self.note="";self.refresh();self.schedule_ai()
    def schedule_ai(self):
        if self.mode=="Computer" and self.game.board.turn!=self.human and not self.game.result() and not self.busy:
            self.busy=True; self.refresh()
            self.page.run_task(self.ai_turn,self.epoch,self.game.board.copy(stack=True))
    async def ai_turn(self,stamp,snapshot):
        try: result=await asyncio.to_thread(analyze,snapshot,self.difficulty)
        except Exception:
            if stamp==self.epoch: self.busy=False;self.note="AI unavailable. Undo or start a new game.";self.refresh()
            return
        if stamp!=self.epoch:return
        self.busy=False
        if result.move and result.move in self.game.board.legal_moves and not self.game.result():
            self.game.push_uci(result.move.uci())
            self.note=f"{result.engine} · depth {result.depth} · {result.nodes:,} nodes"
        self.refresh()
    async def new_dialog(self,e):
        mode=ft.Dropdown(label="Opponent",value="Computer",options=[ft.dropdown.Option(x) for x in ("Computer","Local two-player")])
        color=ft.Dropdown(label="Play as (vs computer)",value="White",options=[ft.dropdown.Option(x) for x in ("White","Black")])
        level=ft.Dropdown(label="Difficulty",value=self.difficulty,options=[ft.dropdown.Option(x) for x in LEVELS])
        d=self.dialog("New game",[mode,color,level,txt("Starting a new game replaces the current board.",12,MUTED)])
        async def start(ev):
            self.page.close(d);self.detach_room();self.invalidate()
            self.game=ChessGame();self.mode=mode.value;self.human=color.value=="White"
            self.flip=self.mode=="Computer" and not self.human;self.difficulty=level.value
            self.puzzle=None;self.puzzle_done=False;self.note="";self.refresh();self.schedule_ai()
        d.actions.append(btn("Start game",start,True));self.page.update()
    async def undo(self,e):
        if self.room or self.puzzle:return
        self.invalidate()
        if self.game.undo() and self.mode=="Computer":
            if self.game.board.turn!=self.human and self.game.board.move_stack:self.game.undo()
        self.note="";self.refresh();self.schedule_ai()
    async def flip_board(self,e): self.flip=not self.flip;self.refresh()
    async def claim(self,e):
        if self.room: await self.room_action("claim");return
        try: self.game.claim_draw();self.invalidate();self.refresh()
        except ValueError as err: self.note=str(err);self.refresh()
    async def resign(self,e):
        d=self.dialog("Resign game?",[txt("This ends the current game.")])
        async def yes(ev):
            self.page.close(d)
            if self.room: await self.room_action("resign");return
            self.invalidate()
            try: self.game.resign(self.human if self.mode=="Computer" else self.game.board.turn)
            except ValueError: return
            self.refresh()
        d.actions.append(btn("Resign",yes));self.page.update()
    async def analysis(self,e):
        if self.room or self.puzzle or self.busy or self.game.result(): return
        stamp=self.epoch; snapshot=self.game.board.copy(stack=True);fen=snapshot.fen()
        message=txt("Analyzing…",15,CYAN);d=self.dialog("Position analysis",[message])
        try: a=await asyncio.to_thread(analyze,snapshot,"Hard")
        except Exception: message.value="Analysis unavailable.";self.page.update();return
        if a.move:
            white=a.score if snapshot.turn else -a.score
            score=f"Mate score ({'White' if white>0 else 'Black'} favored)" if abs(white)>99000 else f"{white/100:+.2f} pawns (White perspective)"
            message.value=f"Suggested move: {snapshot.san(a.move)}\nEvaluation: {score}\n{a.engine} · depth {a.depth} · {a.nodes:,} nodes"
            if stamp==self.epoch and self.game.board.fen()==fen and not self.room:self.hint=a.move
        else:message.value="No legal move."
        self.refresh()
    async def academy(self,e):
        d=self.dialog("Chess academy",[txt("Mate in one · Choose a position",13,MUTED)])
        async def choose(ev):
            self.page.close(d);self.detach_room();self.invalidate()
            self.puzzle=ev.control.data;self.puzzle_done=False
            self.game=ChessGame(chess.Board(self.puzzle[1]));self.mode="Practice";self.flip=not self.game.board.turn
            self.note="Deliver checkmate in one move.";self.refresh()
        for p in PUZZLES:
            d.content.content.controls.append(btn(p[0]+(" · solved" if p[0] in self.profile["solved"] else ""),choose,data=p))
        self.page.update()
    async def profile_dialog(self,e):
        name=ft.TextField(label="Display name",value=self.profile["name"],max_length=24)
        d=self.dialog("Your profile",[name,txt(f"{len(self.profile['solved'])} of {len(PUZZLES)} puzzles solved"),txt("Profile and progress are stored on this device / browser.",12,MUTED)])
        async def save(ev):
            self.profile["name"]=name.value.strip() or "Guest";self.page.close(d);self.refresh();await self.persist()
        d.actions.append(btn("Save",save,True));self.page.update()
    async def settings_dialog(self,e):
        theme=ft.Dropdown(label="Board theme",value=self.theme,options=[ft.dropdown.Option(x) for x in THEMES])
        coords=ft.Checkbox(label="Show coordinates",value=self.coords)
        motion=ft.Checkbox(label="Animate square highlights",value=self.motion)
        pieces=ft.Dropdown(label="Piece style",value=self.piece_style,options=[ft.dropdown.Option(x) for x in ("Studio 3D","Classic")])
        d=self.dialog("Appearance",[theme,pieces,coords,motion])
        async def save(ev):
            self.theme=theme.value;self.piece_style=pieces.value;self.coords=coords.value;self.motion=motion.value;self.page.close(d);self.refresh();await self.persist()
        d.actions.append(btn("Apply",save,True));self.page.update()
    async def copy_pgn(self,e):
        self.dialog("Game PGN",[ft.TextField(value=self.game.pgn(),multiline=True,read_only=True,min_lines=6,max_lines=12,label="Select and copy")])
    async def import_dialog(self,e):
        field=ft.TextField(label="Paste PGN",multiline=True,min_lines=5,max_lines=10)
        error=txt("",12,"#FF9797")
        d=self.dialog("Import a game",[field,error])
        async def load(ev):
            try: g=ChessGame.from_pgn(field.value[:100000])
            except (ValueError,IndexError): error.value="Unable to parse this PGN.";self.page.update();return
            self.page.close(d);self.detach_room();self.invalidate()
            self.game=g;self.mode="Local two-player";self.puzzle=None;self.puzzle_done=False;self.note="Imported game";self.refresh()
        d.actions.append(btn("Load game",load,True));self.page.update()
    def detach_room(self):
        if self.poll_task: self.poll_task.cancel();self.poll_task=None
        self.room=None;self.room_data=None;self.room_busy=False
    async def leave(self,e):
        self.detach_room();self.invalidate();self.game=ChessGame();self.mode="Local two-player";self.note="Left room";self.refresh()
    def sync_room(self,data,force=False):
        if not self.room or data["code"]!=self.room.code or (not force and data["version"]<self.room.version):return
        changed=force or not self.room_data or data["version"]!=self.room.version
        self.room.version=data["version"];self.room_data=data
        if changed:
            g=ChessGame.replay(data["moves"])
            if data["result"] and not g.result():g.adjudication=data["result"];g.reason=data["status"].split(" · ")[0]
            self.game=g;self.selection=None;self.hint=None
        if changed or self.note:
            self.note="";self.refresh()
    async def poll_room(self,room):
        while self.room is room:
            await asyncio.sleep(1)
            if self.room_busy: continue
            try:
                data=await room.state()
                if self.room is room:self.sync_room(data)
            except asyncio.CancelledError:raise
            except Exception:
                if self.room is room:self.note="Connection lost · retrying";self.refresh()
                await asyncio.sleep(3)
    async def room_action(self,action,uci=""):
        room=self.room
        if not room or self.room_busy:return
        self.room_busy=True;self.refresh()
        try:
            d=await room.action(action,uci)
            if self.room is room:self.sync_room(d)
        except Exception as err:
            if self.room is room:self.note=str(err)[:140]
        finally:
            if self.room is room:self.room_busy=False;self.refresh()
    async def online_dialog(self,e):
        name=ft.TextField(label="Display name",value=self.profile["name"],max_length=24)
        url=ft.TextField(label="Hosted API URL",value=self.api_url,visible=not bool(self.fixed_api))
        code=ft.TextField(label="Invitation code",max_length=8)
        msg=txt("Create a private room or find a casual opponent.",13,MUTED)
        d=self.dialog("Online play",[name,url,code,msg])
        async def connect(ev):
            action=ev.control.data
            if action=="join" and len(code.value.strip())!=8:msg.value="Enter an 8-character room code.";self.page.update();return
            for control in d.actions:control.disabled=True
            msg.value="Connecting…";self.page.update()
            try:
                room=RoomClient(self.fixed_api or url.value)
                data=await room.connect(name.value.strip() or "Guest",code.value.strip() if action=="join" else None,action=="match")
            except Exception as err:
                msg.value="Could not connect: "+str(err)[:180]
                for control in d.actions:control.disabled=False
                self.page.update();return
            self.detach_room();self.invalidate();self.puzzle=None;self.puzzle_done=False
            self.room=room;self.room_data=None;self.mode="Online";self.flip=data["side"]=="b"
            self.api_url=room.url;self.page.close(d);self.sync_room(data,True)
            self.poll_task=self.page.run_task(self.poll_room,room)
            await self.persist()
        d.actions.extend([btn("Create",connect,True,data="create"),btn("Join",connect,data="join"),btn("Find match",connect,data="match")])
        self.page.update()
    async def resize(self,e): self.layout();self.refresh()
    async def disconnect(self,e):
        # Cancel polling but preserve in-session credentials for Flet reconnect.
        if self.poll_task:self.poll_task.cancel();self.poll_task=None
    async def reconnect(self,e):
        if self.room and not self.poll_task:self.poll_task=self.page.run_task(self.poll_room,self.room)
    async def start(self):
        p=self.page;p.title=f"{APP_NAME} {VERSION}";p.theme_mode=ft.ThemeMode.DARK
        p.bgcolor=BG;p.padding=16;p.scroll=ft.ScrollMode.AUTO
        p.theme=ft.Theme(color_scheme_seed=GREEN,use_material3=True)
        p.on_resized=self.resize;p.on_disconnect=self.disconnect;p.on_connect=self.reconnect
        p.on_keyboard_event=self.keyboard
        p.horizontal_alignment=ft.CrossAxisAlignment.CENTER
        if self.desktop:
            p.window.on_event=self.window_event
            self.set_fullscreen(True)
        self.layout(); p.add(self.root);self.refresh()
        p.run_task(self.load)

async def main(page:ft.Page,fixed_api=None):
    await Studio(page,fixed_api).start()
