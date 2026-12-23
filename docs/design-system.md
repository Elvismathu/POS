# PyChess Studio — Studio 3D direction

The board is the primary object: chess needs recognizable silhouettes, exact square boundaries, immediate selection feedback and no decorative occlusion. The 5.1 visual direction is an editorial tabletop studio, with warm ivory, cool lacquer, muted sage stone and restrained brass. The existing Python/Flet client and FastAPI service are retained.

## Representation and craft
- Board: orthographic, precise 8 × 8 grid; the square mapping and all move state come from python-chess. The frame uses a raised edge, subtle gradient and shadow.
- Piece assets: original lathed forms and sculpted knight profile. Queen crown, king cross, rook merlons, bishop mitre and pawn ball provide silhouette differentiation. Each side shares the same geometry and uses separate material finishes.
- Camera: fixed orthographic projection with a slight elevated view. A warm key, neutral/cool fill and rim light reveal form without relying on a background. Blender Cycles renders RGBA sprites at 256 × 256. All 12 are included; original flat icons are preserved.
- The piece style is user-selectable and saved alongside board theme, coordinates and motion. The app does not load mesh geometry, shaders, Blender, or a live renderer; the PNG sprites are used in the same Flet square controls. Their combined size is under 1 MB.
- Status, capture count, legal target and selected states update from the authoritative board. Separate capture rings and quiet move dots make follow-up actions clear. Reduced motion disables square transitions. There is no decorative camera motion or continuous render loop.
- Layout switches to stacked play and match controls on narrow displays. Board width is an exact multiple of eight; the history region grows as moves are made, with a sensible upper bound. On narrow devices, additional controls remain accessible via scrolling.

## Skill and asset provenance
Guidance was read from [3DViz Pro Max's SKILL.md](https://github.com/viettranx/3dviz-pro-max/blob/main/skills/3dviz-pro-max/SKILL.md) and its object craft, lighting direction, subject clarity and motion, design synthesis, and visual review references. Relevant principles were adapted to this existing Flet project: recognizable forms, deliberate material contrast, meaningful state-linked feedback, and observation before claims. No third-party recipe meshes, catalog records, templates or artwork were copied. The custom Python Blender authoring script is `tools/render_studio_pieces.py`; all geometry/lighting choices are project-specific. The existing original project assets and license are preserved.

Rebake if desired (Blender 4.3 or compatible):
```sh
blender -b -t 4 -P tools/render_studio_pieces.py
blender -b -t 4 -P tools/render_studio_pieces.py -- --gallery /path/to/review.png
```
