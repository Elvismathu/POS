"""Original practice positions. Any legal mate-in-one solves an exercise."""
import chess
PUZZLES = [
    ("Back-rank attack", "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1"),
    ("Queen and king", "7k/5Q2/6K1/8/8/8/8/8 w - - 0 1"),
    ("Black's back rank", "4r1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1"),
    ("Rook and king", "7k/5K2/8/8/8/8/8/R7 w - - 0 1"),
]
def solves(board, move):
    if move not in board.legal_moves: return False
    b=board.copy(stack=False)
    b.push(move)
    return b.is_checkmate()
