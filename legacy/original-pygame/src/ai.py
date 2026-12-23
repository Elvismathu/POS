import copy, math, random

from const import *
from piece import *
from book import Book

class AI:

    def __init__(self, engine='book', depth=3, difficulty='medium'):
        self.engine = engine
        self.depth = depth
        self.difficulty = difficulty
        self.book = Book()
        self.color = 'black'
        self.game_moves = []
        self.explored = 0
        self._tt = {}   # transposition table: hash -> (depth, eval)
        self._update_depth_from_difficulty()
    
    def _update_depth_from_difficulty(self):
        """Map difficulty to search depth"""
        difficulty_map = {
            'easy': 2,
            'medium': 3,
            'hard': 4,
            'expert': 5
        }
        self.depth = difficulty_map.get(self.difficulty, 3)
    
    def set_difficulty(self, difficulty):
        """Set AI difficulty level"""
        self.difficulty = difficulty
        self._update_depth_from_difficulty()
        print(f"AI difficulty: {difficulty.upper()} (depth {self.depth})")

    # ----
    # BOOK
    # ----

    def book_move(self):
        move = self.book.next_move(self.game_moves, weighted=True)
        return move

    # -------
    # HELPERS
    # -------

    def count_material(self, board):
        total = 0
        for row in range(ROWS):
            for col in range(COLS):
                sq = board.squares[row][col]
                if sq.has_piece() and sq.piece.name != 'king':
                    total += abs(sq.piece.value)
        return total

    def is_endgame(self, board):
        return self.count_material(board) < 15.0

    def is_capture(self, board, move):
        return board.squares[move.final.row][move.final.col].has_piece()

    def move_score(self, board, move):
        score = 0
        attacker = board.squares[move.initial.row][move.initial.col].piece
        target_sq = board.squares[move.final.row][move.final.col]
        if target_sq.has_piece():
            victim = target_sq.piece
            score += 10 * abs(victim.value) - abs(attacker.value)
        if attacker and attacker.name == 'pawn':
            if move.final.row in (0, 7):
                score += 9.0
        return score

    def order_moves(self, board, moves):
        return sorted(moves, key=lambda m: self.move_score(board, m), reverse=True)

    def board_hash(self, board):
        """Fast, lightweight board fingerprint for transposition table."""
        h = 0
        for row in range(ROWS):
            for col in range(COLS):
                sq = board.squares[row][col]
                if sq.has_piece():
                    p = sq.piece
                    h ^= hash((row, col, p.name, p.color))
        return h

    # -------
    # HEATMAP
    # -------

    def heatmap(self, piece, row, col, endgame=False):
        hmp = None

        if piece.name == 'pawn':
            if piece.color == 'black':
                hmp = [
                    [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                    [0.02, 0.01, 0.00, 0.00, 0.00, 0.00, 0.01, 0.02],
                    [0.01, 0.01, 0.03, 0.06, 0.06, 0.03, 0.01, 0.01],
                    [0.02, 0.02, 0.04, 0.07, 0.07, 0.04, 0.02, 0.02],
                    [0.03, 0.03, 0.05, 0.08, 0.08, 0.05, 0.03, 0.03],
                    [0.07, 0.07, 0.08, 0.09, 0.09, 0.08, 0.07, 0.07],
                    [0.10, 0.10, 0.10, 0.10, 0.10, 0.10, 0.10, 0.10],
                    [9.00, 9.00, 9.00, 9.00, 9.00, 9.00, 9.00, 9.00],
                ]
            else:
                hmp = [
                    [9.00, 9.00, 9.00, 9.00, 9.00, 9.00, 9.00, 9.00],
                    [0.10, 0.10, 0.10, 0.10, 0.10, 0.10, 0.10, 0.10],
                    [0.07, 0.07, 0.08, 0.09, 0.09, 0.08, 0.07, 0.07],
                    [0.03, 0.03, 0.05, 0.08, 0.08, 0.05, 0.03, 0.03],
                    [0.02, 0.02, 0.04, 0.07, 0.07, 0.04, 0.02, 0.02],
                    [0.01, 0.01, 0.03, 0.06, 0.06, 0.03, 0.01, 0.01],
                    [0.02, 0.01, 0.00, 0.00, 0.00, 0.00, 0.01, 0.02],
                    [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                ]

        elif piece.name == 'knight':
            hmp = [
                [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                [0.00, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.00],
                [0.00, 0.02, 0.06, 0.05, 0.05, 0.06, 0.02, 0.00],
                [0.00, 0.03, 0.05, 0.10, 0.10, 0.05, 0.03, 0.00],
                [0.00, 0.03, 0.05, 0.10, 0.10, 0.05, 0.03, 0.00],
                [0.00, 0.02, 0.06, 0.05, 0.05, 0.06, 0.02, 0.00],
                [0.00, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.00],
                [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
            ]

        elif piece.name == 'bishop':
            hmp = [
                [0.02, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.02],
                [0.01, 0.05, 0.03, 0.03, 0.03, 0.03, 0.05, 0.01],
                [0.01, 0.03, 0.07, 0.05, 0.05, 0.07, 0.03, 0.01],
                [0.01, 0.03, 0.05, 0.10, 0.10, 0.05, 0.03, 0.01],
                [0.01, 0.03, 0.05, 0.10, 0.10, 0.05, 0.03, 0.01],
                [0.01, 0.03, 0.07, 0.05, 0.05, 0.07, 0.03, 0.01],
                [0.01, 0.05, 0.03, 0.03, 0.03, 0.03, 0.05, 0.01],
                [0.02, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.02],
            ]

        elif piece.name == 'rook':
            base = [
                [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                [0.05, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.05],
                [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                [0.05, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.05],
                [0.00, 0.00, 0.00, 0.05, 0.05, 0.00, 0.00, 0.00],
            ]
            hmp = list(reversed(base)) if piece.color == 'black' else base

        elif piece.name == 'queen':
            hmp = [
                [0.02, 0.02, 0.02, 0.03, 0.03, 0.02, 0.02, 0.02],
                [0.02, 0.04, 0.04, 0.04, 0.04, 0.04, 0.04, 0.02],
                [0.02, 0.04, 0.05, 0.05, 0.05, 0.05, 0.04, 0.02],
                [0.03, 0.04, 0.05, 0.06, 0.06, 0.05, 0.04, 0.03],
                [0.04, 0.04, 0.05, 0.06, 0.06, 0.05, 0.04, 0.04],
                [0.02, 0.04, 0.05, 0.05, 0.05, 0.05, 0.04, 0.02],
                [0.02, 0.04, 0.04, 0.04, 0.04, 0.04, 0.04, 0.02],
                [0.02, 0.02, 0.02, 0.03, 0.03, 0.02, 0.02, 0.02],
            ]

        elif piece.name == 'king':
            if endgame:
                hmp = [
                    [0.00, 0.02, 0.04, 0.05, 0.05, 0.04, 0.02, 0.00],
                    [0.02, 0.04, 0.06, 0.08, 0.08, 0.06, 0.04, 0.02],
                    [0.04, 0.06, 0.09, 0.10, 0.10, 0.09, 0.06, 0.04],
                    [0.05, 0.08, 0.10, 0.12, 0.12, 0.10, 0.08, 0.05],
                    [0.05, 0.08, 0.10, 0.12, 0.12, 0.10, 0.08, 0.05],
                    [0.04, 0.06, 0.09, 0.10, 0.10, 0.09, 0.06, 0.04],
                    [0.02, 0.04, 0.06, 0.08, 0.08, 0.06, 0.04, 0.02],
                    [0.00, 0.02, 0.04, 0.05, 0.05, 0.04, 0.02, 0.00],
                ]
            else:
                if piece.color == 'black':
                    hmp = [
                        [0.05, 0.50, 0.10, 0.00, 0.00, 0.00, 0.10, 0.05],
                        [0.02, 0.02, 0.00, 0.00, 0.00, 0.00, 0.02, 0.02],
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                    ]
                else:
                    hmp = [
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
                        [0.02, 0.02, 0.00, 0.00, 0.00, 0.00, 0.02, 0.02],
                        [0.05, 0.50, 0.10, 0.00, 0.00, 0.00, 0.10, 0.05],
                    ]

        if hmp is None:
            return 0

        bonus = hmp[row][col]
        return -bonus if piece.color == 'black' else bonus

    def threats(self, board, piece):
        eval = 0
        for move in piece.moves:
            attacked = board.squares[move.final.row][move.final.col]
            if attacked.has_piece():
                if attacked.piece.color != piece.color:
                    if attacked.piece.name == 'king':
                        eval += attacked.piece.value / 10500
                    else:
                        eval += attacked.piece.value / 45
        return eval

    def static_eval(self, board, endgame=None):
        if endgame is None:
            endgame = self.is_endgame(board)
        eval = 0
        for row in range(ROWS):
            for col in range(COLS):
                if board.squares[row][col].has_piece():
                    piece = board.squares[row][col].piece
                    eval += piece.value
                    eval += self.heatmap(piece, row, col, endgame)
                    if piece.name != 'queen':
                        eval += 0.01 * len(piece.moves)
                    else:
                        eval += 0.005 * len(piece.moves)
                    eval += self.threats(board, piece)
        return round(eval, 5)

    def get_moves(self, board, color):
        moves = []
        for row in range(ROWS):
            for col in range(COLS):
                square = board.squares[row][col]
                if square.has_team_piece(color):
                    board.calc_moves(square.piece, square.row, square.col)
                    moves += square.piece.moves
        return moves

    # -----------------
    # QUIESCENCE SEARCH
    # (depth capped at 1 for speed)
    # -----------------

    def quiescence(self, board, alpha, beta, maximizing, depth=1):
        stand_pat = self.static_eval(board)

        if maximizing:
            if stand_pat >= beta:
                return beta
            alpha = max(alpha, stand_pat)
            if depth == 0:
                return stand_pat
            # Use AI's color for maximizing
            moves = self.get_moves(board, self.color)
            capture_moves = self.order_moves(board, [m for m in moves if self.is_capture(board, m)])
            for move in capture_moves:
                self.explored += 1
                temp_board = copy.deepcopy(board)
                piece = temp_board.squares[move.initial.row][move.initial.col].piece
                temp_board.move(piece, move)
                score = self.quiescence(temp_board, alpha, beta, False, depth - 1)
                alpha = max(alpha, score)
                if beta <= alpha:
                    break
            return alpha

        else:
            if stand_pat <= alpha:
                return alpha
            beta = min(beta, stand_pat)
            if depth == 0:
                return stand_pat
            # Use opponent's color for minimizing
            opponent_color = 'black' if self.color == 'white' else 'white'
            moves = self.get_moves(board, opponent_color)
            capture_moves = self.order_moves(board, [m for m in moves if self.is_capture(board, m)])
            for move in capture_moves:
                self.explored += 1
                temp_board = copy.deepcopy(board)
                piece = temp_board.squares[move.initial.row][move.initial.col].piece
                temp_board.move(piece, move)
                score = self.quiescence(temp_board, alpha, beta, True, depth - 1)
                beta = min(beta, score)
                if beta <= alpha:
                    break
            return beta

    # -------
    # MINIMAX  (with transposition table)
    # -------

    def minimax(self, board, depth, maximizing, alpha, beta):
        # --- Transposition table lookup ---
        key = (self.board_hash(board), depth, maximizing)
        if key in self._tt:
            cached_eval = self._tt[key]
            return cached_eval, None

        if depth == 0:
            eval = self.quiescence(board, alpha, beta, maximizing)
            self._tt[key] = eval
            return eval, None

        best_move = None

        if maximizing:
            max_eval = -math.inf
            # Get moves for the AI (maximizing player)
            moves = self.order_moves(board, self.get_moves(board, self.color))
            for move in moves:
                self.explored += 1
                temp_board = copy.deepcopy(board)
                piece = temp_board.squares[move.initial.row][move.initial.col].piece
                temp_board.move(piece, move)
                eval = self.minimax(temp_board, depth - 1, False, alpha, beta)[0]
                if eval > max_eval:
                    max_eval = eval
                    best_move = move
                alpha = max(alpha, max_eval)
                if beta <= alpha:
                    break
            if best_move is None and moves:
                best_move = moves[0]
            self._tt[key] = max_eval
            return max_eval, best_move

        else:
            min_eval = math.inf
            # Get moves for the minimizing player (opponent's color)
            opponent_color = 'black' if self.color == 'white' else 'white'
            moves = self.order_moves(board, self.get_moves(board, opponent_color))
            for move in moves:
                self.explored += 1
                temp_board = copy.deepcopy(board)
                piece = temp_board.squares[move.initial.row][move.initial.col].piece
                temp_board.move(piece, move)
                eval = self.minimax(temp_board, depth - 1, True, alpha, beta)[0]
                if eval < min_eval:
                    min_eval = eval
                    best_move = move
                beta = min(beta, min_eval)
                if beta <= alpha:
                    break
            if best_move is None and moves:
                best_move = moves[random.randrange(len(moves))]
            self._tt[key] = min_eval
            return min_eval, best_move

    # --------------------
    # ITERATIVE DEEPENING
    # --------------------

    def iterative_deepening(self, board, max_depth):
        best_move = None
        best_eval = -math.inf
        # Determine if AI is maximizing (white) or minimizing (black)
        maximizing = (self.color == 'white')
        for d in range(1, max_depth + 1):
            print(f'  Searching depth {d}...')
            eval, move = self.minimax(board, d, maximizing, -math.inf, math.inf)
            if move is not None:
                best_move = move
                best_eval = eval
        return best_eval, best_move

    # ---------
    # MAIN EVAL
    # ---------

    def eval(self, main_board):
        self.explored = 0
        # Clear transposition table each move to avoid stale data
        self._tt = {}

        last_move = main_board.last_move
        # Only append if there was actually a last move (not None at game start)
        if last_move is not None:
            self.game_moves.append(last_move)

        if self.engine == 'book':
            move = self.book_move()
            if move is None:
                self.engine = 'minimax'

        if self.engine == 'minimax':
            print('\nFinding best move...')
            endgame = self.is_endgame(main_board)
            print(f'  Phase: {"Endgame" if endgame else "Middlegame"}')

            eval, move = self.iterative_deepening(main_board, self.depth)

            print(f'\n- Initial eval: {self.static_eval(main_board)}')
            print(f'- Final eval: {eval}')
            print(f'- Boards explored: {self.explored}')
            if eval >= 5000:
                print('* White MATE!')
            if eval <= -5000:
                print('* Black MATE!')

        self.game_moves.append(move)
        return move
