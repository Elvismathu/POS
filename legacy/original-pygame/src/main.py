import sys, pygame

import const
from game import Game
from move import Move
from square import Square

class Main:

    def __init__(self):
        pygame.init()
        
        # Get actual monitor resolution BEFORE creating any windows
        info = pygame.display.Info()
        self.monitor_width = info.current_w
        self.monitor_height = info.current_h
        print(f"Detected monitor: {self.monitor_width}x{self.monitor_height}")
        
        # Ask player for display mode
        fullscreen = self.ask_display_mode()
        
        # Setup screen
        if fullscreen:
            self.setup_fullscreen()
        else:
            self.setup_windowed()
        
        pygame.display.set_caption('PyChess♔')
        self.game = Game()
        self.glow_time = 0  # For glowing animation
        self.clock = pygame.time.Clock()  # For smooth FPS control
        self.fps = 30  # Target FPS - reduced for better performance

    def ask_display_mode(self):
        """Ask player for fullscreen or windowed mode"""
        temp_screen = pygame.display.set_mode((610, 400))
        pygame.display.set_caption('PyChess♔')
        
        font_title = pygame.font.SysFont('arial', 56, bold=True)
        font_text = pygame.font.SysFont('arial', 20)
        
        fullscreen = None
        clock = pygame.time.Clock()
        
        while fullscreen is None:
            temp_screen.fill((40, 40, 50))
            
            # Title
            title = font_title.render("PyChess: Display Mode", True, (255, 255, 255))
            temp_screen.blit(title, (300 - title.get_width()//2, 40))
            
            # Instructions
            text1 = font_text.render("Press 'F' for FULLSCREEN", True, (220, 220, 220))
            text2 = font_text.render("Press 'W' for WINDOWED", True, (220, 220, 220))
            text3 = font_text.render("Press 'a' to Switch to PVP mode", True, (220, 220, 220))
            text4 = font_text.render("Press 'Esc'/'F11' when in FULLSCREEN for WINDOWED", True, (220, 220, 220))
           

            temp_screen.blit(text1, (300 - text1.get_width()//2, 140))
            temp_screen.blit(text2, (300 - text2.get_width()//2, 200))
            temp_screen.blit(text3, (300 - text3.get_width()//2, 260))
            temp_screen.blit(text4, (220 - text3.get_width()//2, 320))
            
            pygame.display.flip()
            clock.tick(60)
            
            for event in pygame.event.get():

                if event.type == pygame.KEYDOWN:

                    # ALT + 1 → AI plays white
                    if event.key == pygame.K_1 and pygame.key.get_mods() & pygame.KMOD_ALT:
                        ai.color = 'white'
                        print("AI switched to White")

                    # ALT + 2 → AI plays black
                    if event.key == pygame.K_2 and pygame.key.get_mods() & pygame.KMOD_ALT:
                        ai.color = 'black'
                        print("AI switched to Black")

                if event.type == pygame.QUIT:
                    pygame.quit()
                    sys.exit()
                
                if event.type == pygame.KEYDOWN:
                    if event.key == pygame.K_f:
                        fullscreen = True
                        print("✓ Fullscreen mode selected")
                    elif event.key == pygame.K_w:
                        fullscreen = False
                        print("✓ Windowed mode selected")
        
        return fullscreen

    def setup_fullscreen(self):
        """Setup fullscreen mode - works on any monitor size"""
        # Use the monitor resolution captured at startup
        screen_width = self.monitor_width
        screen_height = self.monitor_height
        
        print(f"Using monitor resolution: {screen_width}x{screen_height}")
        
        # Use 74.7% of the smaller dimension for bigger board
        available_size = int(min(screen_width, screen_height) * 0.747)
        
        # Make it divisible by 8 for perfect square alignment
        board_size = (available_size // 8) * 8
        
        print(f"Board size: {board_size}x{board_size}")
        print(f"Square size: {board_size // 8}")
        
        # Update constants
        const.SCREEN_WIDTH = screen_width
        const.SCREEN_HEIGHT = screen_height
        const.WIDTH = board_size
        const.HEIGHT = board_size
        const.SQSIZE = board_size // 8
        
        # Create fullscreen window
        self.screen = pygame.display.set_mode((screen_width, screen_height), pygame.FULLSCREEN)
        
        # Create board surface (always square)
        self.board_surface = pygame.Surface((board_size, board_size))
        
        # Calculate centering offsets
        self.offset_x = (screen_width - board_size) // 2
        self.offset_y = (screen_height - board_size) // 2
        
        self.is_fullscreen = True
        
    def setup_windowed(self):
        """Setup standard windowed mode"""
        const.SCREEN_WIDTH = 800
        const.SCREEN_HEIGHT = 800
        const.WIDTH = 800
        const.HEIGHT = 800
        const.SQSIZE = 100
        
        self.screen = pygame.display.set_mode((800, 800))
        self.board_surface = self.screen  # No separate surface needed
        self.offset_x = 0
        self.offset_y = 0
        self.is_fullscreen = False

    def get_board_pos(self, screen_pos):
        """Convert screen position to board position"""
        if self.is_fullscreen:
            board_x = screen_pos[0] - self.offset_x
            board_y = screen_pos[1] - self.offset_y
            
            # Check if position is within board
            if 0 <= board_x < const.WIDTH and 0 <= board_y < const.HEIGHT:
                return (board_x, board_y)
            return None
        else:
            return screen_pos

    def draw_glowing_border(self, surface, time_offset=0):
        """Draw an animated glowing border around the board that blends with the current theme"""
        import math
        
        # Calculate pulsing effect using sine wave
        pulse = (math.sin(self.glow_time * 2.5) + 1) / 2  # Oscillates between 0 and 1
        
        # Get theme-based colors
        theme = self.game.config.theme
        
        # Extract colors from theme (convert from hex or tuple)
        def parse_color(color):
            if isinstance(color, str):
                # Parse hex color
                color = color.lstrip('#')
                return tuple(int(color[i:i+2], 16) for i in (0, 2, 4))
            return color
        
        # Use trace colors (highlight colors) as they're designed to stand out
        light_trace = parse_color(theme.trace.light)
        dark_trace = parse_color(theme.trace.dark)
        
        # Blend the two trace colors for a harmonious glow
        blend_r = int((light_trace[0] + dark_trace[0]) / 2)
        blend_g = int((light_trace[1] + dark_trace[1]) / 2)
        blend_b = int((light_trace[2] + dark_trace[2]) / 2)
        
        # Enhance brightness for glow effect
        def enhance_brightness(color, factor=1.3):
            return tuple(min(255, int(c * factor)) for c in color)
        
        # Create bright and dark versions
        glow_bright = enhance_brightness((blend_r, blend_g, blend_b), 1.4)
        glow_dark = (blend_r, blend_g, blend_b)
        
        # Add some saturation boost for vibrancy
        def boost_saturation(color):
            r, g, b = color
            # Find the max and min
            max_val = max(r, g, b)
            min_val = min(r, g, b)
            
            if max_val == min_val:
                return color  # Gray, no saturation to boost
            
            # Increase the difference between max and other components
            boost = 1.2
            if r == max_val:
                return (min(255, int(r)), int(g / boost), int(b / boost))
            elif g == max_val:
                return (int(r / boost), min(255, int(g)), int(b / boost))
            else:
                return (int(r / boost), int(g / boost), min(255, int(b)))
        
        glow_bright = boost_saturation(glow_bright)
        
        # Interpolate between bright and dark based on pulse
        r = int(glow_dark[0] + (glow_bright[0] - glow_dark[0]) * pulse)
        g = int(glow_dark[1] + (glow_bright[1] - glow_dark[1]) * pulse)
        b = int(glow_dark[2] + (glow_bright[2] - glow_dark[2]) * pulse)
        glow_color = (r, g, b)
        
        # Calculate board position and size
        if self.is_fullscreen:
            board_x = self.offset_x
            board_y = self.offset_y
            board_w = const.WIDTH
            board_h = const.HEIGHT
        else:
            board_x = 0
            board_y = 0
            board_w = const.WIDTH
            board_h = const.HEIGHT
        
        # Draw multiple glowing layers for blur effect (reduced for performance)
        max_glow_width = int(const.SQSIZE * 0.12)  # Slightly smaller for performance
        num_layers = 5  # Reduced from 8 for better performance
        
        for i in range(num_layers, 0, -1):
            # Calculate width and alpha for this layer
            width = int((i / num_layers) * max_glow_width * (0.7 + pulse * 0.3))
            alpha = int(30 + (pulse * 40)) * (i / num_layers)
            
            # Create semi-transparent surface for this layer
            glow_surface = pygame.Surface((board_w + width * 2, board_h + width * 2), pygame.SRCALPHA)
            
            # Draw rectangle with rounded corners
            border_thickness = max(2, int(width * 0.3))
            pygame.draw.rect(
                glow_surface,
                (*glow_color, alpha),
                (0, 0, board_w + width * 2, board_h + width * 2),
                border_thickness,
                border_radius=int(width * 0.5)
            )
            
            # Blit the glow layer
            surface.blit(glow_surface, (board_x - width, board_y - width))
        
        # Draw bright inner border for definition
        inner_alpha = int(100 + pulse * 100)
        pygame.draw.rect(
            surface,
            (*glow_color, inner_alpha),
            (board_x - 2, board_y - 2, board_w + 4, board_h + 4),
            3,
            border_radius=5
        )

    def check_game_over(self, game, board):
        """Check if game is over (checkmate or stalemate)"""
        # Get all legal moves for current player
        legal_moves = []
        for row in range(8):
            for col in range(8):
                if board.squares[row][col].has_team_piece(game.next_player):
                    piece = board.squares[row][col].piece
                    board.calc_moves(piece, row, col)
                    legal_moves.extend(piece.moves)
        
        # No legal moves = game over
        if len(legal_moves) == 0:
            # Check if king is in check
            king_in_check = self.is_king_in_check(board, game.next_player)
            
            if king_in_check:
                # Checkmate
                winner = 'White' if game.next_player == 'black' else 'Black'
                print(f"\n{'='*50}")
                print(f"  CHECKMATE! {winner} wins!")
                print(f"{'='*50}\n")
                
                # Play win sound
                if winner == 'White':
                    game.white_win_sound()
                else:
                    game.black_win_sound()
                    
                return True
            else:
                # Stalemate
                print(f"\n{'='*50}")
                print(f"  STALEMATE! It's a draw!")
                print(f"{'='*50}\n")
                game.stalemate_sound()
                return True
        
        return False

    def is_king_in_check(self, board, color):
        """Check if the king of given color is in check"""
        # Find the king
        king_pos = None
        for row in range(8):
            for col in range(8):
                piece = board.squares[row][col].piece
                if piece and piece.name == 'king' and piece.color == color:
                    king_pos = (row, col)
                    break
            if king_pos:
                break
        
        if not king_pos:
            return False
        
        # Check if any enemy piece can attack the king
        enemy_color = 'white' if color == 'black' else 'black'
        for row in range(8):
            for col in range(8):
                if board.squares[row][col].has_team_piece(enemy_color):
                    piece = board.squares[row][col].piece
                    board.calc_moves(piece, row, col, testing=True)
                    for move in piece.moves:
                        if (move.final.row, move.final.col) == king_pos:
                            return True
        
        return False

    def _make_ai_move(self, game, board, ai):
        """Helper method to execute an AI move"""
        # Show AI thinking message
        game.show_bg(self.board_surface)
        game.show_pieces(self.board_surface)
        
        if self.is_fullscreen:
            self.screen.fill((25, 25, 35))
            self.screen.blit(self.board_surface, (self.offset_x, self.offset_y))
            self.draw_glowing_border(self.screen)
        else:
            self.draw_glowing_border(self.screen)
        
        # AI thinking overlay
        board_center_x = self.offset_x + const.WIDTH // 2 if self.is_fullscreen else const.WIDTH // 2
        board_center_y = self.offset_y + const.HEIGHT // 2 if self.is_fullscreen else const.HEIGHT // 2
        font_size = max(24, const.SQSIZE // 3)
        think_font = pygame.font.SysFont('arial', font_size, bold=True)
        label = think_font.render('AI is thinking...', True, (220, 30, 30))
        pad_x, pad_y = 28, 14
        box_w = label.get_width() + pad_x * 2
        box_h = label.get_height() + pad_y * 2
        box_x = board_center_x - box_w // 2
        box_y = board_center_y - box_h // 2
        overlay = pygame.Surface((box_w, box_h), pygame.SRCALPHA)
        overlay.fill((20, 20, 20, 190))
        self.screen.blit(overlay, (box_x, box_y))
        pygame.draw.rect(self.screen, (220, 30, 30),
                         (box_x, box_y, box_w, box_h), 2, border_radius=6)
        self.screen.blit(label, (box_x + pad_x, box_y + pad_y))
        pygame.display.update()
        
        # Get AI move
        move = ai.eval(board)
        initial = move.initial
        final = move.final
        piece = board.squares[initial.row][initial.col].piece
        captured = board.squares[final.row][final.col].has_piece()
        
        # Execute move
        board.move(piece, move)
        game.sound_effect(captured)
        
        # Update display
        game.show_bg(self.board_surface)
        game.show_pieces(self.board_surface)
        
        # Next turn
        game.next_turn()
        
        # Check if opponent king is in check (play sound)
        if self.is_king_in_check(board, game.next_player):
            game.check_sound()
        
        # Check for game over
        self.check_game_over(game, board)

    def mainloop(self):
        game = self.game
        board = self.game.board
        ai = self.game.ai
        dragger = self.game.dragger
        
        # If AI plays white, make the first move
        if game.is_ai_turn():
            self._make_ai_move(game, board, ai)

        while True:
            
            # Update animation time (slower for performance)
            self.glow_time += 0.03  # Reduced from 0.05 for less frequent updates
            
            # Draw to board surface
            if not game.selected_piece:
                game.show_bg(self.board_surface)
                game.show_pieces(self.board_surface)

            game.show_hover(self.board_surface)

            if dragger.dragging:
                dragger.update_blit(self.board_surface)
            
            # Render board to screen
            if self.is_fullscreen:
                self.screen.fill((25, 25, 35))  # Dark background
                self.screen.blit(self.board_surface, (self.offset_x, self.offset_y))
                # Draw glowing magenta border
                self.draw_glowing_border(self.screen)
            else:
                # Also draw glow in windowed mode
                self.draw_glowing_border(self.screen)
            
            # Draw help overlay if enabled
            game.show_help_overlay(self.screen if not self.is_fullscreen else self.board_surface)
            if self.is_fullscreen and game.show_help:
                self.screen.blit(self.board_surface, (self.offset_x, self.offset_y))
            
            pygame.display.update()
            self.clock.tick(self.fps)  # Limit to target FPS for smooth gameplay

            for event in pygame.event.get():

                if event.type == pygame.KEYDOWN:

                    # ALT + 1 → AI plays white
                    if event.key == pygame.K_1 and pygame.key.get_mods() & pygame.KMOD_ALT:
                        ai.color = 'white'
                        print("AI switched to White")

                    # ALT + 2 → AI plays black
                    if event.key == pygame.K_2 and pygame.key.get_mods() & pygame.KMOD_ALT:
                        ai.color = 'black'
                        print("AI switched to Black")

                
                # mouse click
                if event.type == pygame.MOUSEBUTTONDOWN:
                    board_pos = self.get_board_pos(event.pos)
                    if board_pos is None:
                        continue
                    
                    dragger.update_mouse(board_pos)
                    clicked_row = dragger.mouseY // const.SQSIZE
                    clicked_col = dragger.mouseX // const.SQSIZE
                    
                    # Bounds check
                    if not (0 <= clicked_row < 8 and 0 <= clicked_col < 8):
                        continue

                    if board.squares[clicked_row][clicked_col].has_piece():
                        piece = board.squares[clicked_row][clicked_col].piece
                        # valid piece ?
                        if piece.color == game.next_player:
                            game.select_piece(piece)
                            board.calc_moves(piece, clicked_row, clicked_col, quick=True)  # Fast highlighting
                            dragger.drag_piece(piece)
                            dragger.save_initial(board_pos)
                            # show
                            game.show_bg(self.board_surface)
                            game.show_pieces(self.board_surface)

                # mouse release
                elif event.type == pygame.MOUSEBUTTONUP:
                    if dragger.dragging:
                        board_pos = self.get_board_pos(event.pos)
                        if board_pos is None:
                            game.unselect_piece()
                            dragger.undrag_piece()
                            continue
                        
                        dragger.update_mouse(board_pos)
                        released_row = dragger.mouseY // const.SQSIZE
                        released_col = dragger.mouseX // const.SQSIZE
                        
                        # Bounds check
                        if not (0 <= released_row < 8 and 0 <= released_col < 8):
                            game.unselect_piece()
                            dragger.undrag_piece()
                            continue

                        # new move object
                        initial = Square(dragger.initial_row, dragger.initial_col)
                        final = Square(released_row, released_col)
                        move = Move(initial, final)
                        
                        # valid move -> move ?
                        if board.valid_move(dragger.piece, move):
                            # capture
                            captured = board.squares[released_row][released_col].has_piece()
                            # move
                            board.move(dragger.piece, move)
                            game.sound_effect(captured)
                            # draw
                            game.show_bg(self.board_surface)
                            game.show_pieces(self.board_surface)
                            # next -> AI
                            game.next_turn()
                            
                            # Check if opponent king is in check (play sound)
                            if self.is_king_in_check(board, game.next_player):
                                game.check_sound()
                            
                            # Check for game over before AI moves
                            if self.check_game_over(game, board):
                                game.unselect_piece()
                                dragger.undrag_piece()
                                continue
                            
                            # --------------
                            # >>>>> AI >>>>>
                            # --------------

                            if game.is_ai_turn():
                                game.unselect_piece()
                                self._make_ai_move(game, board, ai)
                    
                    game.unselect_piece()
                    dragger.undrag_piece()

                # mouse motion
                elif event.type == pygame.MOUSEMOTION:
                    board_pos = self.get_board_pos(event.pos)
                    if board_pos is None:
                        continue
                    
                    motion_row = board_pos[1] // const.SQSIZE
                    motion_col = board_pos[0] // const.SQSIZE
                    
                    # Bounds check
                    if 0 <= motion_row < 8 and 0 <= motion_col < 8:
                        game.set_hover(motion_row, motion_col)

                    if dragger.dragging:
                        dragger.update_mouse(board_pos)
                        # show
                        game.show_bg(self.board_surface)
                        game.show_pieces(self.board_surface)
                        game.show_hover(self.board_surface)
                        dragger.update_blit(self.board_surface)

                # key press
                elif event.type == pygame.KEYDOWN:
                    
                    # gamemode (G key instead of A)
                    if event.key == pygame.K_g:
                        game.change_gamemode()
                        # If it's now AI's turn, make the AI move
                        if game.is_ai_turn():
                            self._make_ai_move(game, board, ai)
                    
                    # AI difficulty levels
                    if event.key == pygame.K_1:
                        ai.set_difficulty('easy')
                    
                    if event.key == pygame.K_2:
                        ai.set_difficulty('medium')

                    if event.key == pygame.K_3:
                        ai.set_difficulty('hard')

                    if event.key == pygame.K_4:
                        ai.set_difficulty('expert')
                    
                    # toggle help overlay
                    if event.key == pygame.K_h:
                        game.toggle_help()
                        print(f"Help overlay: {'ON' if game.show_help else 'OFF'}")

                    # theme
                    if event.key == pygame.K_t:
                        game.change_theme()
                        print("Theme changed")
                    
                    # reset
                    if event.key == pygame.K_r:
                        game.reset_sound()  # Play reset sound
                        game.reset()
                        game = self.game
                        board = self.game.board
                        ai = self.game.ai
                        dragger = self.game.dragger
                        print("Game reset")
                        # If it's AI's turn after reset, make the AI move
                        if game.is_ai_turn():
                            self._make_ai_move(game, board, ai)
                    
                    # Toggle fullscreen
                    if event.key == pygame.K_F11 or event.key == pygame.K_f:
                        if self.is_fullscreen:
                            print("Switching to windowed mode...")
                            self.setup_windowed()
                            self.game = Game()
                            game = self.game
                            board = self.game.board
                            ai = self.game.ai
                            dragger = self.game.dragger
                            # Check if AI should move
                            if game.is_ai_turn():
                                self._make_ai_move(game, board, ai)
                            
                        else:
                            print("Switching to fullscreen mode...")
                            self.setup_fullscreen()
                            self.game = Game()
                            game = self.game
                            board = self.game.board
                            ai = self.game.ai
                            dragger = self.game.dragger
                            # Check if AI should move
                            if game.is_ai_turn():
                                self._make_ai_move(game, board, ai)
                    
                    # Windowed mode
                    if event.key == pygame.K_w and self.is_fullscreen:
                        print("Switching to windowed mode...")
                        self.setup_windowed()
                        self.game = Game()
                        game = self.game
                        board = self.game.board
                        ai = self.game.ai
                        dragger = self.game.dragger
                        # Check if AI should move
                        if game.is_ai_turn():
                            self._make_ai_move(game, board, ai)
                    
                    # Exit fullscreen with ESC
                    if event.key == pygame.K_ESCAPE:
                        if self.is_fullscreen:
                            print("Exiting fullscreen...")
                            self.setup_windowed()
                            self.game = Game()
                            game = self.game
                            board = self.game.board
                            ai = self.game.ai
                            dragger = self.game.dragger
                            # Check if AI should move
                            if game.is_ai_turn():
                                self._make_ai_move(game, board, ai)
                        elif game.show_help:
                            # Close help if open
                            game.toggle_help()

                elif event.type == pygame.QUIT:
                    pygame.quit()
                    sys.exit()
    
if __name__ == '__main__':
    m = Main()
    m.mainloop()