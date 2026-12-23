import chess
from app.game import ChessGame

def test_initial_position_has_20_legal_moves():
    game = ChessGame()
    assert len(list(game.board.legal_moves)) == 20

def test_push_and_undo():
    game = ChessGame()
    game.push_uci("e2e4")
    assert game.board.piece_at(chess.E4).piece_type == chess.PAWN
    assert game.undo()
    assert game.board.fen() == chess.STARTING_FEN

def test_fools_mate_checkmate():
    game = ChessGame()
    for move in ["f2f3", "e7e5", "g2g4", "d8h4"]:
        game.push_uci(move)
    assert game.board.is_checkmate()
    assert game.result() == "0-1"

def test_castling_ep_promotion():
    g=ChessGame.replay(["e2e4","e7e5","g1f3","b8c6","f1c4","g8f6","e1g1"])
    assert g.board.piece_at(chess.F1).piece_type==chess.ROOK
    g=ChessGame.replay(["e2e4","a7a6","e4e5","d7d5","e5d6"])
    assert g.board.piece_at(chess.D5) is None
    g=ChessGame.replay(["a7a8n"],"7k/P7/8/8/8/8/8/7K w - - 0 1")
    assert g.board.piece_at(chess.A8).piece_type==chess.KNIGHT

def test_draw_claim_not_automatic():
    g=ChessGame.replay(["g1f3","g8f6","f3g1","f6g8"]*2)
    assert g.result() is None and g.board.can_claim_draw()
    g.claim_draw(); assert g.result()=="1/2-1/2"

def test_pgn_roundtrip():
    g=ChessGame.replay(["e2e4","e7e5","g1f3"])
    restored=ChessGame.from_pgn(g.pgn())
    assert g.board.fen()==restored.board.fen()

def test_ai_and_puzzles():
    from app.ai import analyze
    from app.puzzles import PUZZLES,solves
    for _,fen in PUZZLES:
        b=chess.Board(fen);assert b.is_valid()
        assert any(solves(b,m) for m in b.legal_moves),fen
    b=chess.Board(PUZZLES[0][1]); a=analyze(b,"Beginner",False)
    assert a.move in b.legal_moves and solves(b,a.move)
