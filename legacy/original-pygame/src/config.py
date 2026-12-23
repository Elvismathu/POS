import os, pygame

from sound import Sound
from theme import Theme

class Config:

    def __init__(self):
        self._add_themes()
        self.idx = 0
        self.theme = self.themes[self.idx]
        # Dynamic font size based on SQSIZE
        from const import SQSIZE
        font_size = max(14, int(SQSIZE * 0.22))
        self.font = pygame.font.SysFont('monospace', font_size, bold=True)
        self.move_sound = Sound(os.path.join('assets/sounds/move.wav'))
        self.capture_sound = Sound(os.path.join('assets/sounds/capture.wav'))
        self.check_sound = Sound(os.path.join('assets/sounds/check.wav'))
        self.whitewin_sound = Sound(os.path.join('assets/sounds/whitewin.wav'))
        self.blackwin_sound = Sound(os.path.join('assets/sounds/blackwin.wav'))
        self.stalemate_sound = Sound(os.path.join('assets/sounds/stalemate.wav'))
        self.reset_sound = Sound(os.path.join('assets/sounds/reset.wav'))


    def change_theme(self):
        self.idx += 1
        self.idx %= len(self.themes)
        self.theme = self.themes[self.idx]

    # ------------
    # INIT METHODS
    # ------------
    
    def _add_themes(self):

        green = Theme((234, 235, 200), (119, 154, 88), (244, 247, 116), (172, 195, 51), '#C86464', '#C84646')
        brown = Theme((235, 209, 166), (165, 117, 80), (245, 234, 100), (209, 185, 59), '#C86464', '#C84646')
        blue = Theme((229, 228, 200), (60, 95, 135), (123, 187, 227), (43, 119, 191), '#C86464', '#C84646')
        gray = Theme((120, 119, 118), (86, 85, 84), (99, 126, 143), (82, 108, 128), '#C86464', '#C84646')
        
        # New color palettes
        pinkrose = Theme((244, 194, 194), (159, 145, 31), (61, 12, 2), (45, 9, 1), '#C86464', '#C84646')
        moss = Theme((138, 154, 91), (255, 219, 88), (240, 234, 214), (220, 214, 194), '#C86464', '#C84646')
        orange = Theme((255, 165, 0), (52, 52, 52), (58, 168, 193), (38, 138, 163), '#C86464', '#C84646')
        persian = Theme((217, 144, 88), (229, 228, 226), (74, 93, 35), (54, 73, 25), '#C86464', '#C84646')
        royal = Theme((65, 105, 225), (176, 224, 230), (227, 218, 201), (207, 198, 181), '#C86464', '#C84646')
        lake = Theme((70, 130, 180), (226, 88, 34), (244, 196, 48), (224, 176, 28), '#C86464', '#C84646')
        olive = Theme((128, 128, 0), (194, 178, 128), (247, 231, 206), (227, 211, 186), '#C86464', '#C84646')
        blackolive = Theme((59, 60, 54), (234, 224, 200), (200, 162, 200), (180, 142, 180), '#C86464', '#C84646')
        mint = Theme((62, 180, 137), (245, 245, 245), (127, 23, 52), (107, 13, 42), '#C86464', '#C84646')

        self.themes = [
            green,
            brown,
            blue,
            gray,
            pinkrose,
            moss,
            orange,
            persian,
            royal,
            lake,
            olive,
            blackolive,
            mint,
        ]