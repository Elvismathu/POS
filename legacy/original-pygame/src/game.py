import pygame

from ai import AI
from const import *
from board import Board
from config import Config
from square import Square
from dragger import Dragger

class Game:

    def __init__(self):
        self.board = Board()
        self.ai = AI()
        self.config = Config()
        self.dragger = Dragger()
        self.next_player = 'white'
        self.gamemode = 'ai_black'  # 'pvp', 'ai_white', or 'ai_black'
        self.selected_piece = None
        self.hovered_square = None
        self.show_help = False  # Toggle for help overlay

    # ------------
    # DRAW METHODS
    # ------------

    def show_bg(self, surface):
        theme = self.config.theme

        for row in range(ROWS):
            for col in range(COLS):
                # tiles
                # color
                color = theme.bg.light if (row + col) % 2 == 0 else theme.bg.dark
                # rect
                rect = (col * SQSIZE, row * SQSIZE, SQSIZE, SQSIZE)
                # draw
                pygame.draw.rect(surface, color, rect)

                # row coordinates
                if col == 0:
                    # color
                    color = theme.bg.dark if row % 2 == 0 else theme.bg.light
                    # coordinates
                    lbl = self.config.font.render(str(ROWS-row), 1, color)
                    surface.blit(lbl, (5, 5 + row * SQSIZE))
                
                # col coordinates
                if row == 7:
                    # coordinates
                    # color
                    color = theme.bg.dark if (row + col) % 2 == 0 else theme.bg.light
                    # coordinates
                    lbl = self.config.font.render(Square.get_alphacol(col), 1, color)
                    surface.blit(lbl, (col * SQSIZE + SQSIZE - 20, HEIGHT - 20))
        
        if self.board.last_move:
            self.show_last_move(surface)

        if self.selected_piece:
            self.show_moves(surface)

    def show_pieces(self, surface):
        for row in range(ROWS):
            for col in range(COLS):
                # piece ?
                if self.board.squares[row][col].has_piece():
                    piece = self.board.squares[row][col].piece
                    # for dragger
                    if piece is not self.selected_piece:
                        # Select appropriate texture size
                        size = 80
                        if SQSIZE >= 120:
                            size = 128
                        
                        piece.set_texture(size=size)
                        texture = piece.texture
                        img = pygame.image.load(texture)
                        
                        # Scale image to fit the square
                        target_size = int(SQSIZE * 0.8)
                        img = pygame.transform.smoothscale(img, (target_size, target_size))
                        
                        img_center = col * SQSIZE + SQSIZE // 2, row * SQSIZE + SQSIZE // 2
                        piece.texture_rect = img.get_rect(center=img_center)
                        surface.blit(img, piece.texture_rect)
    
    def show_moves(self, surface):
        if self.selected_piece:
            theme = self.config.theme

            for move in self.selected_piece.moves:
                # color
                color = theme.moves.light if (move.final.row + move.final.col) % 2 == 0 else theme.moves.dark
                # rect
                rect = (move.final.col * SQSIZE, move.final.row * SQSIZE, SQSIZE, SQSIZE)
                # draw
                pygame.draw.rect(surface, color, rect)

    def show_last_move(self, surface):
        if self.board.last_move:
            theme = self.config.theme

            initial = self.board.last_move.initial
            final = self.board.last_move.final

            # color
            for pos in [initial, final]:
                # color
                color = theme.trace.light if (pos.col + pos.row) % 2 == 0 else theme.trace.dark
                # rect
                rect = (pos.col * SQSIZE, pos.row * SQSIZE, SQSIZE, SQSIZE)
                # draw
                pygame.draw.rect(surface, color, rect)

    def show_hover(self, surface):
        if self.hovered_square:
            # color
            color = (180, 180, 180)
            # rect
            rect = (self.hovered_square.col * SQSIZE, self.hovered_square.row * SQSIZE, SQSIZE, SQSIZE)
            # draw
            pygame.draw.rect(surface, color, rect, 3)
    
    def show_help_overlay(self, surface):
        """Display help overlay with controls"""
        if not self.show_help:
            return
        
        # Create semi-transparent overlay
        overlay = pygame.Surface((WIDTH, HEIGHT), pygame.SRCALPHA)
        overlay.fill((0, 0, 0, 200))
        surface.blit(overlay, (0, 0))
        
        # Title
        title_font = pygame.font.SysFont('arial', int(SQSIZE * 0.6), bold=True)
        title = title_font.render('CONTROLS', True, (255, 215, 0))
        surface.blit(title, (WIDTH // 2 - title.get_width() // 2, int(SQSIZE * 0.5)))
        
        # Controls list
        controls_font = pygame.font.SysFont('arial', int(SQSIZE * 0.28), bold=False)
        controls = [
            "",
            "GAME MODES:",
            "  G - Cycle: PvP → AI(White) → AI(Black)",
            "",
            "AI DIFFICULTY:",
            "  1 - Easy    (depth 2)",
            "  2 - Medium  (depth 3)",
            "  3 - Hard    (depth 4)",
            "  4 - Expert  (depth 5)",
            "",
            "THEMES & DISPLAY:",
            "  T - Change theme",
            "  F - Fullscreen mode",
            "  W - Windowed mode",
            "",
            "GAME CONTROLS:",
            "  R - Reset game",
            "  H - Toggle this help",
            "  ESC - Exit fullscreen",
            "",
            f"Current Mode: {self._get_gamemode_text()}",
            f"AI Difficulty: {self.ai.difficulty.upper()} (depth {self.ai.depth})",
        ]
        
        y_offset = int(SQSIZE * 1.3)
        for line in controls:
            if line.startswith("  "):
                color = (200, 200, 200)
            elif line == "":
                y_offset += int(SQSIZE * 0.15)
                continue
            else:
                color = (255, 215, 0)
            
            text = controls_font.render(line, True, color)
            surface.blit(text, (WIDTH // 2 - text.get_width() // 2, y_offset))
            y_offset += int(SQSIZE * 0.35)
        
        # Footer
        footer_font = pygame.font.SysFont('arial', int(SQSIZE * 0.25), italic=True)
        footer = footer_font.render('Press H to close help', True, (150, 150, 150))
        surface.blit(footer, (WIDTH // 2 - footer.get_width() // 2, HEIGHT - int(SQSIZE * 0.6)))
    
    def _get_gamemode_text(self):
        """Get human-readable game mode text"""
        if self.gamemode == 'pvp':
            return "Player vs Player"
        elif self.gamemode == 'ai_white':
            return "AI plays WHITE"
        elif self.gamemode == 'ai_black':
            return "AI plays BLACK"
        return "Unknown"

    # -------------
    # OTHER METHODS
    # -------------

    def change_theme(self):
        self.config.change_theme()

    def sound_effect(self, captured):
        if captured: self.config.capture_sound.play()
        else: self.config.move_sound.play()
    
    def white_win_sound(self):
        self.config.whitewin_sound.play()
    
    def check_sound(self):
        self.config.check_sound.play()
    
    def black_win_sound(self):
        self.config.blackwin_sound.play()
    
    def stalemate_sound(self):
        self.config.stalemate_sound.play()
    
    def reset_sound(self):
        self.config.reset_sound.play()

    def next_turn(self):
        self.next_player = 'black' if self.next_player == 'white' else 'white'

    def change_gamemode(self):
        """Cycle through game modes: PvP -> AI (White) -> AI (Black) -> PvP"""
        if self.gamemode == 'pvp':
            self.gamemode = 'ai_white'
            self.ai.color = 'white'
            print("Game mode: AI plays WHITE")
        elif self.gamemode == 'ai_white':
            self.gamemode = 'ai_black'
            self.ai.color = 'black'
            print("Game mode: AI plays BLACK")
        else:  # ai_black
            self.gamemode = 'pvp'
            print("Game mode: PLAYER vs PLAYER")
    
    def is_ai_turn(self):
        """Check if it's AI's turn to move"""
        if self.gamemode == 'pvp':
            return False
        if self.gamemode == 'ai_white':
            return self.next_player == 'white'
        if self.gamemode == 'ai_black':
            return self.next_player == 'black'
        return False
    
    def toggle_help(self):
        """Toggle help overlay"""
        self.show_help = not self.show_help

    def set_hover(self, row, col):
        self.hovered_square = self.board.squares[row][col]

    def select_piece(self, piece):
        self.selected_piece = piece
    
    def unselect_piece(self):
        self.selected_piece = None

    def reset(self):
        self.__init__()