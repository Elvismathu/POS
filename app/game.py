"""Single source of truth for local and online rules."""
from __future__ import annotations
import io
from dataclasses import dataclass, field
import chess
import chess.pgn

@dataclass
class ChessGame:
    board: chess.Board = field(default_factory=chess.Board)
    history: list[str] = field(default_factory=list)
    adjudication: str | None = None
    reason: str = ""

    @classmethod
    def replay(cls, moves, fen=chess.STARTING_FEN):
        game = cls(chess.Board(fen))
        if not game.board.is_valid():
            raise ValueError("Invalid position")
        for move in moves:
            game.push_uci(move)
        return game

    def legal_moves(self):
        return [self.board.san(m) for m in self.board.legal_moves]

    def push_uci(self, uci):
        if self.result():
            raise ValueError("Game has ended")
        move = chess.Move.from_uci(uci)
        if move not in self.board.legal_moves:
            raise ValueError("Illegal move")
        san = self.board.san(move)
        self.board.push(move)
        self.history.append(san)
        return san

    def undo(self):
        if not self.board.move_stack:
            return False
        self.board.pop()
        self.history.pop()
        self.adjudication = None
        self.reason = ""
        return True

    def reset(self):
        self.board.reset()
        self.history.clear()
        self.adjudication = None
        self.reason = ""

    def resign(self, color):
        if self.result():
            raise ValueError("Game has ended")
        self.adjudication = "0-1" if color == chess.WHITE else "1-0"
        self.reason = "Resignation"

    def claim_draw(self):
        if self.result() or not self.board.can_claim_draw():
            raise ValueError("No draw claim available")
        self.adjudication, self.reason = "1/2-1/2", "Draw claimed"

    def status(self):
        if self.adjudication:
            return f"{self.reason} · {self.adjudication}"
        outcome = self.board.outcome(claim_draw=False)
        if outcome:
            return outcome.termination.name.replace("_", " ").title() + " · " + outcome.result()
        name = "White" if self.board.turn else "Black"
        return name + (" in check" if self.board.is_check() else " to move")

    def result(self):
        outcome = self.board.outcome(claim_draw=False)
        return self.adjudication or (outcome.result() if outcome else None)

    def pgn(self):
        game = chess.pgn.Game.from_board(self.board)
        game.headers["Result"] = self.result() or "*"
        return str(game)

    @classmethod
    def from_pgn(cls, text):
        pgn = chess.pgn.read_game(io.StringIO(text))
        if pgn is None or pgn.errors:
            raise ValueError("Invalid PGN")
        return cls.replay((m.uci() for m in pgn.mainline_moves()), pgn.board().fen())
