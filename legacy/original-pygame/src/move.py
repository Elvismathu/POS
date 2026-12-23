from const import *

class Move:
    '''
        Stores a game move data
    '''

    def __init__(self, initial, final):
        self.initial = initial # Square
        self.final = final # Square

    def __str__(self):
        return str(self.initial) + ', ' + str(self.final)

    def __eq__(self, other):
        if other is None or not isinstance(other, Move):
            return False
        return self.initial == other.initial and self.final == other.final