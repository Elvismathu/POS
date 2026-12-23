from const import *
from piece import *
from move import Move
from square import Square

class Board:

    def __init__(self):
        self.squares = []
        self._create()
        self._add_pieces('white')
        self._add_pieces('black')
        self.last_move = None

    def __str__(self):
        s = '\n'
        for row in range(ROWS):
            s += '[ '
            for col in range(COLS):
                sqr = self.squares[row][col]
                s += '[ ]' if sqr.isempty() else str(sqr.piece)
                s += ' '
            s += ']\n'
        return s

    # ------------
    # MOVE METHODS
    # ------------

    def move(self, piece, move):
        initial = move.initial
        final = move.final
        # console squares update
        self.squares[initial.row][initial.col].piece = None
        self.squares[final.row][final.col].piece = piece

        # castling ?
        if piece.name == 'king':
            row = 0 if piece.color == 'black' else 7 
            diff = initial.col - final.col
            if diff == 2:
                lRook = self.squares[row][0].piece
                if isinstance(lRook, Rook):
                    # erase king prev moves
                    piece.moved = True
                    piece.moves = []
                    # move left rook
                    piece2 = self.squares[row][0].piece
                    initial = Square(row, 0)
                    final = Square(row, 3)
                    move2 = Move(initial, final)
                    self.move(piece2, move2)
            elif diff == -2:
                # erase king prev moves
                piece.moved = True
                piece.moves = []
                # move right rook
                piece2 = self.squares[row][7].piece
                initial = Square(row, 7)
                final = Square(row, 5)
                move2 = Move(initial, final)
                self.move(piece2, move2)

        # promoting ?
        if piece.name == 'pawn':
            self.check_promotion(piece, final)

        piece.moved = True
        piece.moves = []

        self.last_move = move

    def check_promotion(self, piece, final):
        promote_row = 0 if piece.color == 'white' else 7

        if final.row == promote_row:
            # promote
            self.squares[final.row][final.col].piece = Queen(piece.color)

    def valid_move(self, piece, move):
        """Check if a move is valid (in moves list and doesn't violate chess rules)"""
        if move not in piece.moves:
            return False
        
        # Additional validation: cannot capture opponent's king
        final_square = self.squares[move.final.row][move.final.col]
        if final_square.has_piece() and final_square.piece.name == 'king':
            return False
        
        # Cannot leave own king in check
        if self.in_check(piece, move):
            return False
        
        return True

    def in_check(self, piece, move):
        """Check if a move would leave the player's king in check (optimized)"""
        # Save current board state
        initial_piece = self.squares[move.initial.row][move.initial.col].piece
        final_piece = self.squares[move.final.row][move.final.col].piece
        
        # Temporarily make the move
        self.squares[move.initial.row][move.initial.col].piece = None
        self.squares[move.final.row][move.final.col].piece = piece
        
        # Find the player's king
        king_row, king_col = None, None
        for row in range(ROWS):
            for col in range(COLS):
                square = self.squares[row][col]
                if square.has_piece() and square.piece.name == 'king' and square.piece.color == piece.color:
                    king_row, king_col = row, col
                    break
            if king_row is not None:
                break
        
        in_check_result = False
        if king_row is not None:
            # Check if any enemy piece can attack the king
            for r in range(ROWS):
                for c in range(COLS):
                    square = self.squares[r][c]
                    if square.has_rival_piece(piece.color):
                        enemy = square.piece
                        
                        # For sliding pieces, use fast line-of-sight check
                        if enemy.name in ['rook', 'bishop', 'queen']:
                            if self._can_attack(r, c, king_row, king_col, enemy.name):
                                in_check_result = True
                                break
                        
                        # For other pieces, calculate moves (without recursive validation)
                        elif enemy.name in ['pawn', 'knight', 'king']:
                            old_moves = enemy.moves[:]
                            enemy.moves = []
                            self.calc_moves(enemy, r, c, testing=True)
                            for m in enemy.moves:
                                if m.final.row == king_row and m.final.col == king_col:
                                    in_check_result = True
                                    enemy.moves = old_moves  # Restore before breaking
                                    break
                            if not in_check_result:
                                enemy.moves = old_moves
                        
                        if in_check_result:
                            break
                if in_check_result:
                    break
        
        # Restore board state
        self.squares[move.initial.row][move.initial.col].piece = initial_piece
        self.squares[move.final.row][move.final.col].piece = final_piece
        
        return in_check_result
    
    def _can_attack(self, from_row, from_col, to_row, to_col, piece_type):
        """Check if a sliding piece can attack a position"""
        row_diff = to_row - from_row
        col_diff = to_col - from_col
        
        # Check if movement is valid for piece type
        if piece_type == 'rook':
            if row_diff != 0 and col_diff != 0:
                return False  # Rook moves only straight
        elif piece_type == 'bishop':
            if abs(row_diff) != abs(col_diff):
                return False  # Bishop moves only diagonal
        elif piece_type == 'queen':
            if row_diff != 0 and col_diff != 0 and abs(row_diff) != abs(col_diff):
                return False  # Queen moves straight or diagonal
        
        # Check if path is clear
        if row_diff == 0 and col_diff == 0:
            return False
        
        # Calculate direction
        row_step = 0 if row_diff == 0 else (1 if row_diff > 0 else -1)
        col_step = 0 if col_diff == 0 else (1 if col_diff > 0 else -1)
        
        # Check path
        current_row = from_row + row_step
        current_col = from_col + col_step
        
        while current_row != to_row or current_col != to_col:
            if self.squares[current_row][current_col].has_piece():
                return False  # Path blocked
            current_row += row_step
            current_col += col_step
        
        return True

    def calc_moves(self, piece, row, col, testing=False, quick=False):

        def pawn():
            piece = self.squares[row][col].piece
            if piece.color == 'black':
                if row != 1: piece.moved = True
            if piece.color == 'white':
                if row != 6: piece.moved = True
            # steps
            steps = 1 if piece.moved else 2

            # vertical move
            start = row + piece.dir
            end = row + piece.dir * (1 + steps)
            for move_row in range(start, end, piece.dir):
                if Square.in_range(move_row):
                    if self.squares[move_row][col].isempty():
                        # new move
                        initial = Square(row, col)
                        final = Square(move_row, col, self.squares[move_row][col].piece)
                        move = Move(initial, final)
                        piece.add_move(move)
                    else: break
                else: break
            
            # diagonal
            move_cols = [col - 1, col + 1]
            move_row = row + piece.dir
            for move_col in move_cols:
                if Square.in_range(move_col):
                    if self.squares[move_row][move_col].has_rival_piece(piece.color):
                        # new move
                        initial = Square(row, col)
                        final = Square(move_row, move_col, self.squares[move_row][move_col].piece)
                        move = Move(initial, final)
                        piece.add_move(move)
        
        def knight():
            # possible moves
            possible_moves = [
            (row - 2, col + 1),
            (row - 1, col + 2),
            (row + 1, col + 2),
            (row + 2, col + 1),
            (row + 2, col - 1),
            (row + 1, col - 2),
            (row - 1, col - 2),
            (row - 2, col - 1),
            ]

            for possible_move in possible_moves:
                move_row, move_col = possible_move
                if Square.in_range(move_row, move_col):
                    if self.squares[move_row][move_col].isempty_or_rival(piece.color):
                        # new move
                        initial = Square(row, col)
                        final = Square(move_row, move_col, self.squares[move_row][move_col].piece)
                        move = Move(initial, final)
                        piece.add_move(move)

        def straightline(incrs):
            for incr in incrs:
                row_inc, col_inc = incr
                move_row = row + row_inc
                move_col = col + col_inc
                while True:
                    if Square.in_range(move_row, move_col):
                        # move
                        initial = Square(row, col)
                        final = Square(move_row, move_col, self.squares[move_row][move_col].piece)
                        move = Move(initial, final)
                        # empty
                        if self.squares[move_row][move_col].isempty():
                            # new move
                            piece.add_move(move)
                        # piece
                        else: 
                            if self.squares[move_row][move_col].has_rival_piece(piece.color):
                                # new move and stop
                                piece.add_move(move)
                            break
                    else: # not in range
                        break
                
                    # incr
                    move_row, move_col = move_row + row_inc, move_col + col_inc

        def king():
            adjs = [
                (row - 1, col + 0),
                (row - 1, col + 1),
                (row + 0, col + 1),
                (row + 1, col + 1),
                (row + 1, col + 0),
                (row + 1, col - 1),
                (row + 0, col - 1),
                (row - 1, col - 1),
            ]

            # normal moves
            for adj in adjs:
                move_row, move_col = adj
                
                if Square.in_range(move_row, move_col):
                    if self.squares[move_row][move_col].isempty_or_rival(piece.color):
                        # new move
                        initial = Square(row, col)
                        final = Square(move_row, move_col, self.squares[move_row][move_col].piece)
                        move = Move(initial, final)
                        piece.add_move(move)
                
            # castling
            if not piece.moved:
                # queenside castling
                lRook = self.squares[row][0].piece
                if isinstance(lRook, Rook):
                    if not lRook.moved:
                        for c in range(1, 4):
                            if self.squares[row][c].has_piece(): break
                            if c == 3:
                                # new move
                                initial = Square(row, col)
                                final = Square(row, 2)
                                move = Move(initial, final)
                                piece.add_move(move)

                # kingside castling
                rRook = self.squares[row][7].piece
                if isinstance(rRook, Rook):
                    if not rRook.moved:
                        for c in range(5, 7):
                            if self.squares[row][c].has_piece(): break
                            if c == 6:
                                # new move
                                initial = Square(row, col)
                                final = Square(row, 6)
                                move = Move(initial, final)
                                piece.add_move(move)

        if piece.name == 'pawn': 
            pawn()

        elif piece.name == 'knight': 
            knight()

        elif piece.name == 'bishop': 
            straightline([(-1, 1), (-1, -1), (1, -1), (1, 1)])

        elif piece.name == 'rook': 
            straightline([(-1, 0), (0, 1), (1, 0), (0, -1)])

        elif piece.name == 'queen': 
            straightline([(-1, 0), (0, 1), (1, 0), (0, -1), (-1, 1), (-1, -1), (1, -1), (1, 1)])

        elif piece.name == 'king': 
            king()
        
        # Filter out illegal moves (moves that leave king in check or capture opponent's king)
        # Skip validation for quick mode (showing highlights)
        if not testing and not quick:
            legal_moves = []
            for move in piece.moves:
                # Don't allow capturing the opponent's king
                final_square = self.squares[move.final.row][move.final.col]
                if final_square.has_piece() and final_square.piece.name == 'king':
                    continue
                
                # Don't allow moves that leave your own king in check
                if not self.in_check(piece, move):
                    legal_moves.append(move)
            
            piece.moves = legal_moves
                        
    # ------------
    # INIT METHODS
    # ------------

    def _create(self):
        self.squares = [[0, 0, 0, 0, 0, 0, 0, 0] for col in range(COLS)]
        
        for row in range(ROWS):
            for col in range(COLS):
                self.squares[row][col] = Square(row, col)

    def _add_pieces(self, color):
        row_pawn, row_other = (6, 7) if color == 'white' else (1, 0)

        for col in range(COLS):
            self.squares[row_pawn][col] = Square(row_pawn, col, Pawn(color))

        # KNIGHTS
        self.squares[row_other][1] = Square(row_other, 1, Knight(color))
        self.squares[row_other][6] = Square(row_other, 6, Knight(color))

        # BISHOPS
        self.squares[row_other][2] = Square(row_other, 2, Bishop(color))
        self.squares[row_other][5] = Square(row_other, 5, Bishop(color))

        # ROOKS
        self.squares[row_other][0] = Square(row_other, 0, Rook(color))
        self.squares[row_other][7] = Square(row_other, 7, Rook(color))

        # QUEEN
        self.squares[row_other][3] = Square(row_other, 3, Queen(color))
        
        # KING
        self.squares[row_other][4] = Square(row_other, 4, King(color))