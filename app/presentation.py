"""Presentation-only helpers; chess.Board remains the rule authority."""
import chess

def layout_metrics(page_width, page_height):
    """Return board interior, panel width and whether layout is side-by-side."""
    available=max(220,int(page_width or 1050)-32)
    wide=available>=800
    panel=320 if wide else 0
    room=available-panel-20-16 if wide else available-16
    if wide and page_height:
        room=min(room,max(288,int(page_height)-260))
    size=max(192,(min(640,room)//8)*8)
    return size,panel if wide else size+16,wide

def focus_layout_metrics(page_width, page_height):
    """Board interior, information rail width, and landscape focus flag.

    Keep a whole board visible whenever practical. Short landscape windows
    place the essential player/status controls beside it, not above/below it.
    Very small windows remain scrollable rather than clipping the board.
    """
    width=max(208,int(page_width or 1050)-32)
    height=max(0,int(page_height or 820)-32)
    side=width>=540 and width>=height+80
    rail=224 if side else 0
    room=width-16-(rail+16 if side else 0)
    height_room=height-16 if side else height-250
    size=max(192,(min(room,max(192,height_room),1024)//8)*8)
    return size,rail,side


def capture_counts(board):
    """Derive captured piece types from legal move history, including en passant."""
    counts={chess.WHITE:[],chess.BLACK:[]}
    replay=board.root()
    for move in board.move_stack:
        if replay.is_en_passant(move):
            victim=chess.PAWN
        else:
            victim=replay.piece_type_at(move.to_square)
        if victim is not None:
            counts[replay.turn].append(victim)
        replay.push(move)
    return counts

def piece_path(piece,style):
    folder="pieces_studio" if style=="Studio 3D" else "pieces"
    return f"{folder}/{'white' if piece.color else 'black'}_{chess.piece_name(piece.piece_type)}.png"

def history_rows(board, san_history):
    """Respect the initial FEN fullmove number and which side moves first."""
    root=board.root()
    number=root.fullmove_number
    white=root.turn
    rows=[]
    current=[number,"—","—"]
    for san in san_history:
        current[1 if white else 2]=san
        if not white:
            rows.append(tuple(current))
            number+=1
            current=[number,"—","—"]
        white=not white
    if current[1]!="—" or current[2]!="—":
        rows.append(tuple(current))
    return rows
