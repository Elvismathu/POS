"""Time-limited iterative deepening, alpha-beta and optional UCI Stockfish."""
from __future__ import annotations
from dataclasses import dataclass
import time, os, shutil
import chess
import chess.engine

LEVELS = {"Beginner":.15,"Easy":.35,"Medium":.8,"Hard":1.5,"Expert":2.5}
VALUE = {1:100,2:320,3:330,4:500,5:900,6:0}
MATE = 100000

@dataclass(frozen=True)
class Analysis:
    move: chess.Move | None
    score: int
    depth: int
    nodes: int
    engine: str

def evaluate(board):
    """Centipawns from side-to-move perspective."""
    s = 0
    for sq,p in board.piece_map().items():
        rank,file = chess.square_rank(sq),chess.square_file(sq)
        central = 7-abs(3.5-rank)-abs(3.5-file)
        advance = rank if p.color else 7-rank
        bonus = advance*7 if p.piece_type == chess.PAWN else int(central*9) if p.piece_type in (chess.KNIGHT,chess.BISHOP) else 0
        s += (1 if p.color else -1)*(VALUE[p.piece_type]+bonus)
    return s if board.turn else -s

def analyze(board, difficulty="Medium", use_stockfish=True):
    b=board.copy(stack=True)
    budget=LEVELS.get(difficulty,.8)
    if b.is_game_over(): return Analysis(None,0,0,0,"Python")
    path=(os.environ.get("STOCKFISH_PATH") or shutil.which("stockfish")) if use_stockfish else None
    if path:
        try:
            with chess.engine.SimpleEngine.popen_uci(path, timeout=5) as engine:
                if "Threads" in engine.options: engine.configure({"Threads":1})
                info=engine.analyse(b,chess.engine.Limit(time=budget))
                return Analysis(info["pv"][0],info["score"].pov(b.turn).score(mate_score=MATE) or 0,info.get("depth",0),info.get("nodes",0),"Stockfish")
        except (OSError, chess.engine.EngineError, TimeoutError, KeyError, IndexError):
            pass
    deadline=time.monotonic()+budget
    nodes=0
    class Expired(Exception): pass
    def order(moves, preferred=None):
        def priority(m):
            victim=b.piece_type_at(m.to_square) or (chess.PAWN if b.is_en_passant(m) else 0)
            attacker=b.piece_type_at(m.from_square)
            return (100000 if m==preferred else 0) + (10*VALUE.get(victim,0)-VALUE.get(attacker,0) if victim else 0)+VALUE.get(m.promotion,0)
        return sorted(moves,key=priority,reverse=True)
    def search(d,a,z,ply):
        nonlocal nodes
        nodes+=1
        if time.monotonic()>=deadline: raise Expired
        if b.is_checkmate(): return -MATE+ply
        if b.is_stalemate() or b.is_insufficient_material() or b.is_seventyfive_moves() or b.is_fivefold_repetition(): return 0
        if not d: return evaluate(b)
        v=-MATE
        for m in order(b.legal_moves):
            b.push(m)
            try: v=max(v,-search(d-1,-z,-a,ply+1))
            finally: b.pop()
            a=max(a,v)
            if a>=z: break
        return v
    best=next(iter(b.legal_moves)); score=evaluate(b); depth=0
    for d in range(1,10):
        try:
            candidate=best; value=-MATE
            for m in order(b.legal_moves,best):
                b.push(m)
                try: s=-search(d-1,-MATE,-value,1)
                finally: b.pop()
                if s>value: candidate,value=m,s
            best,score,depth=candidate,value,d
            if abs(score)>MATE-100: break
        except Expired: break
    return Analysis(best,score,depth,nodes,"Python")

def choose_move(board,difficulty="Medium"):
    return analyze(board,difficulty).move
